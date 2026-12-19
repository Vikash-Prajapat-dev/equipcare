/** Schedules, work orders and what is falling due (SPEC.md sections 3 and 4). */
import { ScheduleKind, WorkKind, IntervalUnit, type Prisma } from "@prisma/client";
import { z } from "zod";
import { lockAsset } from "@/lib/asset-status";
import { assetScope, type Viewer } from "@/lib/assets";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { FormError } from "@/lib/errors";
import { parseCostPaise, parseDate } from "@/lib/import/parse";
import {
  addDays,
  completeSchedule,
  coverageAlerts,
  EXPIRY_DAYS,
  startingDue,
  toCalendarDate,
} from "@/lib/schedule";

const id = z.string().min(1).max(40);

const date = z
  .string()
  .trim()
  .max(20)
  .transform((v, ctx) => {
    if (!v) return null;
    const parsed = parseDate(v);
    if (parsed) return parsed;
    ctx.addIssue({ code: "custom", message: "Not a date" });
    return z.NEVER;
  });

const money = z
  .string()
  .trim()
  .max(30)
  .transform((v, ctx) => {
    const parsed = v ? parseCostPaise(v) : 0n;
    if (parsed !== null) return parsed;
    ctx.addIssue({ code: "custom", message: "Not an amount" });
    return z.NEVER;
  });

/** One step per line in the form; a list from the API. */
const checklist = z
  .union([z.string().max(8000), z.array(z.string())])
  .transform((v) => (typeof v === "string" ? v.split("\n") : v).map((line) => line.trim()).filter(Boolean))
  .pipe(z.array(z.string().max(200)).max(30));

const interval = {
  intervalValue: z.coerce.number().int().min(1).max(3650),
  intervalUnit: z.enum(IntervalUnit),
  checklist,
};

export const scheduleSchema = z.object({
  assetId: id,
  kind: z.enum(ScheduleKind),
  ...interval,
  lastDone: date.default(null),
  firstDue: date.default(null),
});

export const categoryScheduleSchema = z.object({
  categoryId: id,
  kind: z.enum(ScheduleKind),
  ...interval,
  firstDue: date.default(null),
});

export const scheduleEditSchema = z.object({
  id,
  ...interval,
  nextDue: date,
});

export const partSchema = z.object({
  name: z.string().trim().min(1).max(120),
  qty: z.coerce.number().int().min(1).max(10_000),
  cost: money,
});

export const workSchema = z.object({
  assetId: id,
  kind: z.enum(WorkKind).optional(),
  scheduleId: id.optional(),
  ticketId: id.optional(),
  doneDate: date,
  /** One answer per checklist step, in the schedule's order. */
  results: z.array(z.boolean()).max(30).default([]),
  notes: z.string().trim().max(2000).default(""),
  serviceCost: money.default(0n),
  parts: z.array(partSchema).max(20).default([]),
  /** The sign-off: the person logged in states the record is true. */
  confirmed: z.literal(true),
});

const today = () => toCalendarDate(new Date());

const asList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.map(String) : []);
export { asList as checklistItems };

async function usableAsset(tx: Prisma.TransactionClient, assetId: string) {
  await lockAsset(tx, assetId);
  const asset = await tx.asset.findUnique({ where: { id: assetId }, select: { id: true, status: true } });
  if (!asset) throw new FormError("not_found");
  if (asset.status === "DECOMMISSIONED") throw new FormError("decommissioned");
  return asset;
}

export async function createSchedule(user: Viewer, input: unknown, ip: string | null): Promise<{ id: string }> {
  const data = scheduleSchema.parse(input);
  if (data.lastDone && data.lastDone > today()) throw new FormError("future_date");

  return db.$transaction(async (tx) => {
    await usableAsset(tx, data.assetId);
    const same = await tx.schedule.findFirst({ where: { assetId: data.assetId, kind: data.kind, active: true } });
    if (same) throw new FormError("schedule_exists");
    const { firstDue, ...values } = data;
    const schedule = await tx.schedule.create({
      data: {
        ...values,
        nextDue: startingDue({
          firstDue,
          lastDone: data.lastDone,
          interval: { value: data.intervalValue, unit: data.intervalUnit },
          today: today(),
        }),
      },
      select: { id: true },
    });
    await audit(tx, { actorUserId: user.id, action: "schedule.create", entity: "schedule", entityId: schedule.id, ip });
    return schedule;
  });
}

/** Adds the same schedule to every asset of a category that has none of this kind. */
export async function createCategorySchedules(user: Viewer, input: unknown, ip: string | null): Promise<number> {
  const { categoryId, firstDue, ...values } = categoryScheduleSchema.parse(input);
  const nextDue = startingDue({
    firstDue,
    lastDone: null,
    interval: { value: values.intervalValue, unit: values.intervalUnit },
    today: today(),
  });

  return db.$transaction(async (tx) => {
    // One bulk run at a time, so two cannot both fill the same gap.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727004)`;
    const assets = await tx.asset.findMany({
      where: {
        categoryId,
        status: { not: "DECOMMISSIONED" },
        schedules: { none: { kind: values.kind, active: true } },
      },
      select: { id: true },
    });
    await tx.schedule.createMany({ data: assets.map((asset) => ({ ...values, assetId: asset.id, nextDue })) });
    await audit(tx, {
      actorUserId: user.id,
      action: "schedule.create_category",
      entity: "category",
      entityId: categoryId,
      ip,
      meta: { schedules: assets.length, kind: values.kind },
    });
    return assets.length;
  });
}

export async function updateSchedule(user: Viewer, input: unknown, ip: string | null): Promise<void> {
  const { id: scheduleId, nextDue, ...values } = scheduleEditSchema.parse(input);
  const { count } = await db.schedule.updateMany({
    where: { id: scheduleId, active: true },
    data: { ...values, ...(nextDue ? { nextDue } : {}) },
  });
  if (count === 0) throw new FormError("not_found");
  await audit(db, { actorUserId: user.id, action: "schedule.update", entity: "schedule", entityId: scheduleId, ip });
}

/** A schedule is switched off, never deleted. */
export async function stopSchedule(user: Viewer, scheduleId: string, ip: string | null): Promise<void> {
  const { count } = await db.schedule.updateMany({ where: { id: scheduleId, active: true }, data: { active: false } });
  if (count === 0) throw new FormError("not_found");
  await audit(db, { actorUserId: user.id, action: "schedule.stop", entity: "schedule", entityId: scheduleId, ip });
}

/** Records work done. Work orders are permanent, and scheduled work moves the next due date. */
export async function logWork(
  user: Viewer,
  input: unknown,
  reportUrl: string | null,
  ip: string | null,
): Promise<{ id: string }> {
  const work = workSchema.parse(input);
  const done = work.doneDate;
  if (!done) throw new FormError("date_required");
  if (done > today()) throw new FormError("future_date");

  return db.$transaction(async (tx) => {
    await usableAsset(tx, work.assetId);

    const schedule = work.scheduleId
      ? await tx.schedule.findFirst({ where: { id: work.scheduleId, assetId: work.assetId, active: true } })
      : null;
    if (work.scheduleId && !schedule) throw new FormError("not_found");
    // Maintenance and calibration are logged against their schedule.
    const kind: WorkKind = schedule?.kind ?? "REPAIR";
    if (!schedule && work.kind && work.kind !== "REPAIR") throw new FormError("schedule_required");

    if (work.ticketId) {
      const ticket = await tx.ticket.findFirst({ where: { id: work.ticketId, assetId: work.assetId } });
      if (!ticket) throw new FormError("not_found");
    }

    const steps = schedule ? asList(schedule.checklist) : [];
    // The list may have been edited while the form was open.
    if (steps.length !== work.results.length) throw new FormError("checklist_changed");
    if (work.results.includes(false) && !work.notes) throw new FormError("notes_required");
    if (!schedule && !work.notes) throw new FormError("notes_required");

    const total = work.parts.reduce((sum, part) => sum + part.cost, work.serviceCost);
    const iso = done.toISOString().slice(0, 10);
    const order = await tx.workOrder.create({
      data: {
        assetId: work.assetId,
        scheduleId: schedule?.id,
        ticketId: work.ticketId,
        kind,
        doneById: user.id,
        // Today's work happened now; earlier work is filed at midday in India.
        doneAt: done.getTime() === today().getTime() ? new Date() : new Date(`${iso}T12:00:00+05:30`),
        checklistResult: steps.map((item, i) => ({ item, ok: work.results[i]! })),
        costPaise: total,
        notes: work.notes,
        reportUrl,
        parts: { create: work.parts.map(({ name, qty, cost }) => ({ name, qty, costPaise: cost })) },
      },
      select: { id: true },
    });

    if (schedule) {
      const next = completeSchedule(schedule.lastDone, done, {
        value: schedule.intervalValue,
        unit: schedule.intervalUnit,
      });
      if (next) await tx.schedule.update({ where: { id: schedule.id }, data: next });
    }
    await audit(tx, { actorUserId: user.id, action: "work.create", entity: "work_order", entityId: order.id, ip });
    return order;
  });
}

/** Schedules that are live: not stopped, on equipment still in use. */
export function scheduleScope(user: Viewer): Prisma.ScheduleWhereInput {
  return { active: true, asset: { ...assetScope(user), status: { not: "DECOMMISSIONED" } } };
}

/** Schedules due between two dates, soonest first. */
export function findSchedules(user: Viewer, range: { gte?: Date; lte?: Date; lt?: Date }) {
  return db.schedule.findMany({
    where: { ...scheduleScope(user), nextDue: range },
    orderBy: [{ nextDue: "asc" }, { asset: { tag: "asc" } }],
    include: {
      asset: { select: { id: true, tag: true, name: true, department: { select: { name: true } } } },
    },
  });
}

/** Warranty and AMC ending within 90 days, or ended in the last 90. */
export async function findCoverageAlerts(user: Viewer) {
  const now = today();
  const window = { gte: addDays(now, -EXPIRY_DAYS), lte: addDays(now, EXPIRY_DAYS) };
  const assets = await db.asset.findMany({
    where: {
      ...assetScope(user),
      status: { not: "DECOMMISSIONED" },
      OR: [{ warrantyEnd: window }, { amcEnd: window }],
    },
    select: {
      id: true,
      tag: true,
      name: true,
      warrantyEnd: true,
      amcEnd: true,
      department: { select: { name: true } },
      vendor: { select: { name: true, phone: true } },
    },
  });
  return assets
    .flatMap((asset) => coverageAlerts(asset, now).map((alert) => ({ ...alert, asset })))
    .sort((a, b) => a.end.getTime() - b.end.getTime() || a.asset.tag.localeCompare(b.asset.tag));
}
