/** Fault reports and the moves a ticket makes. */
import { AssetStatus, Urgency, type Prisma } from "@prisma/client";
import { z } from "zod";
import { lastPeriodEnd, lockAsset, setAssetStatus } from "@/lib/asset-status";
import type { Viewer } from "@/lib/assets";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { FormError } from "@/lib/errors";
import {
  assetStatusAfter,
  canMove,
  canUpdate,
  downSince,
  isUnresolved,
  TICKET_STATUSES,
} from "@/lib/tickets";

export function ticketScope(user: Viewer): Prisma.TicketWhereInput {
  return user.role === "HOD" ? { asset: { departmentId: user.departmentId ?? "none" } } : {};
}

export const reportSchema = z.object({
  problem: z.string().trim().min(3).max(1000),
  urgency: z.enum(Urgency).default("NORMAL"),
  reporterName: z.string().trim().max(80).optional().transform((v) => v || null),
  reporterPhone: z
    .union([z.literal(""), z.string().trim().regex(/^[0-9+\- ]{7,20}$/)])
    .optional()
    .transform((v) => v || null),
});

/** Anyone may report, so this never changes the equipment's status. */
export async function reportFault(
  tag: string,
  report: z.infer<typeof reportSchema>,
  photoUrl: string | null,
  ip: string | null,
): Promise<{ number: number }> {
  return db.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { tag }, select: { id: true, status: true } });
    if (!asset) throw new FormError("not_found");
    if (asset.status === "DECOMMISSIONED") throw new FormError("decommissioned");
    const ticket = await tx.ticket.create({
      data: {
        ...report,
        photoUrl,
        assetId: asset.id,
        events: { create: { toStatus: "OPEN" } },
      },
      select: { id: true, number: true },
    });
    await audit(tx, { actorUserId: null, action: "ticket.report", entity: "ticket", entityId: ticket.id, ip });
    return { number: ticket.number };
  });
}

const condition = z.enum(["IN_SERVICE", "UNDER_REPAIR", "OUT_OF_SERVICE"]);
/** An unchosen form field arrives as "". */
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

export const ticketUpdateSchema = z.object({
  id: z.string().min(1).max(40),
  /** The status the user was looking at, so a stale page cannot act. */
  from: z.enum(TICKET_STATUSES),
  to: z.enum(TICKET_STATUSES),
  assigneeId: blank(z.string().max(40)),
  /** How usable the equipment is now. */
  condition: blank(condition),
  /** Asked when resolving a ticket that never marked its equipment as down. */
  wasDown: blank(z.enum(["yes", "no"])),
  note: z.string().trim().max(1000).optional().transform((v) => v || null),
});

export async function updateTicket(user: Viewer, input: unknown, ip: string | null): Promise<void> {
  const change = ticketUpdateSchema.parse(input);

  await db.$transaction(async (tx) => {
    const found = await tx.ticket.findUnique({ where: { id: change.id }, select: { assetId: true } });
    if (!found) throw new FormError("not_found");
    await lockAsset(tx, found.assetId);
    const ticket = await tx.ticket.findUniqueOrThrow({
      where: { id: change.id },
      include: { asset: true, events: { where: { toStatus: "RESOLVED" }, select: { id: true } } },
    });

    const { from, to, note } = change;
    if (ticket.status !== from) throw new FormError("stale");
    const moving = to !== from;
    if (moving ? !canMove(from, to) : !canUpdate(from)) throw new FormError("bad_move");

    const resolving = moving && to === "RESOLVED";
    const resolvedBefore = ticket.events.length > 0;
    if (resolving && !note) throw new FormError("resolution_required");
    // Working on a fault means saying whether the device can be used meanwhile.
    if (moving && (to === "IN_PROGRESS" || to === "WAITING_PARTS") && !change.condition) {
      throw new FormError("condition_required");
    }
    const askWasDown = resolving && !ticket.downStatus && !resolvedBefore;
    if (askWasDown && !change.wasDown) throw new FormError("was_down_required");

    if (change.assigneeId) {
      const assignee = await tx.user.findFirst({
        where: { id: change.assigneeId, active: true, role: { in: ["ENGINEER", "ADMIN"] } },
        select: { id: true },
      });
      if (!assignee) throw new FormError("assignee_required");
    }
    let assignedToId = change.assigneeId ?? ticket.assignedToId;
    if (to === "ASSIGNED" && !assignedToId) throw new FormError("assignee_required");
    if (to === "IN_PROGRESS" || to === "WAITING_PARTS" || resolving) assignedToId ??= user.id;

    // Closing changes nothing about the equipment.
    const chosen = to === "CLOSED" ? undefined : resolving ? (change.condition ?? "IN_SERVICE") : change.condition;
    let downStatus: AssetStatus | null = resolving ? null : ticket.downStatus;

    if (chosen && ticket.asset.status !== "DECOMMISSIONED") {
      if (!resolving) downStatus = chosen === "IN_SERVICE" ? null : chosen;
      const others = await tx.ticket.findMany({
        where: { assetId: ticket.assetId, id: { not: ticket.id }, status: { in: TICKET_STATUSES.filter(isUnresolved) } },
        select: { downStatus: true },
      });
      const next = assetStatusAfter(ticket.asset.status, chosen, others.map((o) => o.downStatus));
      const now = new Date();
      const startedAt = downSince({
        openedAt: ticket.openedAt,
        now,
        resolvedBefore,
        lastPeriodEnd: await lastPeriodEnd(tx, ticket.assetId),
      });

      // It was broken until this fix but nobody had marked it: record that outage.
      if (askWasDown && change.wasDown === "yes" && ticket.asset.status === "IN_SERVICE" && next === "IN_SERVICE") {
        await tx.statusPeriod.create({
          data: { assetId: ticket.assetId, status: "UNDER_REPAIR", fromAt: startedAt < now ? startedAt : now, toAt: now },
        });
      }
      await setAssetStatus(tx, ticket.asset, next, ticket.asset.status === "IN_SERVICE" ? startedAt : undefined);
    }

    const now = new Date();
    await tx.ticket.update({
      where: { id: ticket.id },
      data: {
        status: to,
        assignedToId,
        downStatus,
        ...(resolving ? { resolvedAt: now, resolution: note } : {}),
        ...(moving && to === "CLOSED" ? { closedAt: now } : {}),
        // Reopened: the earlier answer stays in the event log.
        ...(moving && from === "RESOLVED" && to === "IN_PROGRESS" ? { resolvedAt: null, resolution: null } : {}),
      },
    });
    await tx.ticketEvent.create({
      data: { ticketId: ticket.id, fromStatus: from, toStatus: to, actorUserId: user.id, note },
    });
    await audit(tx, {
      actorUserId: user.id,
      action: "ticket.update",
      entity: "ticket",
      entityId: ticket.id,
      ip,
      meta: { from, to },
    });
  });
}
