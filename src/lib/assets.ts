/** The asset register: who sees what, and the rules for adding and editing. */
import { AssetStatus, RiskClass, type Prisma, type Role } from "@prisma/client";
import { z } from "zod";
import { lockAsset, setAssetStatus } from "@/lib/asset-status";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { FormError } from "@/lib/errors";
import { parseCostPaise, parseDate } from "@/lib/import/parse";
import { tagGenerator } from "@/lib/import/plan";
import { can } from "@/lib/permissions";
import { isUnresolved, TICKET_STATUSES } from "@/lib/tickets";

export interface Viewer {
  id: string;
  role: Role;
  departmentId: string | null;
}

/** A department head sees only their own department. */
export function assetScope(user: Viewer): Prisma.AssetWhereInput {
  return user.role === "HOD" ? { departmentId: user.departmentId ?? "none" } : {};
}

export const PAGE_SIZE = 50;

const optional = z.string().trim().max(120).optional().transform((v) => v || undefined);

export const filterSchema = z.object({
  q: optional,
  departmentId: optional,
  categoryId: optional,
  status: z.enum(AssetStatus).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type AssetFilter = z.infer<typeof filterSchema>;

export function assetWhere(user: Viewer, filter: AssetFilter): Prisma.AssetWhereInput {
  const contains = (q: string) => ({ contains: q, mode: "insensitive" as const });
  return {
    AND: [
      assetScope(user),
      { departmentId: filter.departmentId, categoryId: filter.categoryId, status: filter.status },
      filter.q
        ? { OR: (["tag", "name", "make", "model", "serial"] as const).map((field) => ({ [field]: contains(filter.q!) })) }
        : {},
    ],
  };
}

const text = z.string().trim().max(120);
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
const cost = z
  .string()
  .trim()
  .max(30)
  .transform((v, ctx) => {
    if (!v) return null;
    const parsed = parseCostPaise(v);
    if (parsed !== null) return parsed;
    ctx.addIssue({ code: "custom", message: "Not an amount" });
    return z.NEVER;
  });

const fields = {
  name: text.min(1),
  make: text,
  model: text,
  serial: text,
  categoryId: id,
  locationId: id,
  vendorId: z.union([id, z.literal("")]).transform((v) => v || null),
  purchaseDate: date,
  cost,
  warrantyEnd: date,
  amcEnd: date,
  riskClass: z.enum(RiskClass),
  status: z.enum(AssetStatus),
};

export const createSchema = z.object({
  tag: z
    .union([z.literal(""), z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/)])
    .optional()
    .transform((v) => v?.toUpperCase() || undefined),
  name: fields.name,
  make: fields.make.default(""),
  model: fields.model.default(""),
  serial: fields.serial.default(""),
  categoryId: fields.categoryId,
  locationId: fields.locationId,
  vendorId: fields.vendorId.optional(),
  purchaseDate: fields.purchaseDate.optional(),
  cost: fields.cost.optional(),
  warrantyEnd: fields.warrantyEnd.optional(),
  amcEnd: fields.amcEnd.optional(),
  // Empty means "use the category's".
  riskClass: z
    .union([z.literal(""), fields.riskClass])
    .optional()
    .transform((v) => v || undefined),
  status: fields.status.default("IN_SERVICE"),
});

/** A tag is printed on the device, so it never changes. */
export const updateSchema = z.object(fields).partial().extend({ id });

/** The department follows the location. Archived records cannot be newly chosen. */
async function assertChoices(
  tx: Prisma.TransactionClient,
  chosen: { categoryId?: string; locationId?: string; vendorId?: string | null },
) {
  const location = chosen.locationId
    ? await tx.location.findUnique({ where: { id: chosen.locationId }, include: { department: true } })
    : undefined;
  if (chosen.locationId && !(location?.active && location.department.active)) throw new FormError("archived_choice");
  const category = chosen.categoryId
    ? await tx.category.findUnique({ where: { id: chosen.categoryId } })
    : undefined;
  if (chosen.categoryId && !category?.active) throw new FormError("archived_choice");
  if (chosen.vendorId) {
    const vendor = await tx.vendor.findUnique({ where: { id: chosen.vendorId } });
    if (!vendor?.active) throw new FormError("archived_choice");
  }
  return { location, category };
}

async function assertNotListed(
  tx: Prisma.TransactionClient,
  asset: { make: string; model: string; serial: string },
  exceptId?: string,
) {
  if (!asset.serial) return;
  const same = (value: string) => ({ equals: value, mode: "insensitive" as const });
  const found = await tx.asset.findFirst({
    where: {
      make: same(asset.make),
      model: same(asset.model),
      serial: same(asset.serial),
      NOT: { id: exceptId ?? "" },
    },
    select: { id: true },
  });
  if (found) throw new FormError("duplicate_device");
}

export async function createAsset(user: Viewer, input: unknown, ip: string | null): Promise<{ id: string; tag: string }> {
  const data = createSchema.parse(input);
  if (data.status === "DECOMMISSIONED" && !can(user.role, "assets:decommission")) throw new FormError("forbidden");

  return db.$transaction(async (tx) => {
    // Shared with CSV import, so two writers cannot hand out the same tag.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727001)`;
    const { location, category } = await assertChoices(tx, data);
    await assertNotListed(tx, data);

    let tag = data.tag;
    if (!tag) {
      const taken = await tx.asset.findMany({ select: { tag: true } });
      tag = tagGenerator(taken.map((a) => a.tag))();
    }
    const { cost: costPaise, status, riskClass, ...rest } = data;
    const asset = await tx.asset.create({
      data: {
        ...rest,
        tag,
        costPaise,
        departmentId: location!.departmentId,
        riskClass: riskClass ?? category!.riskClass,
      },
    });
    await setAssetStatus(tx, { id: asset.id, status: "IN_SERVICE" }, status);
    await audit(tx, { actorUserId: user.id, action: "asset.create", entity: "asset", entityId: asset.id, ip });
    return { id: asset.id, tag };
  });
}

export async function updateAsset(user: Viewer, input: unknown, ip: string | null): Promise<void> {
  const { id: assetId, cost: costPaise, status, ...changes } = updateSchema.parse(input);

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(727001)`;
    await lockAsset(tx, assetId);
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new FormError("not_found");

    // Keeping an archived choice is fine; choosing one is not.
    const changed = <T>(value: T | undefined, current: T) => (value === current ? undefined : value);
    const { location } = await assertChoices(tx, {
      categoryId: changed(changes.categoryId, asset.categoryId),
      locationId: changed(changes.locationId, asset.locationId),
      vendorId: changed(changes.vendorId, asset.vendorId),
    });
    await assertNotListed(
      tx,
      { make: changes.make ?? asset.make, model: changes.model ?? asset.model, serial: changes.serial ?? asset.serial },
      assetId,
    );

    if (status && status !== asset.status) {
      if ((status === "DECOMMISSIONED" || asset.status === "DECOMMISSIONED") && !can(user.role, "assets:decommission")) {
        throw new FormError("forbidden");
      }
      const unresolved = TICKET_STATUSES.filter(isUnresolved);
      const tickets = await tx.ticket.findMany({
        where: { assetId, status: { in: unresolved } },
        select: { downStatus: true },
      });
      // Open faults must be dealt with on their tickets first.
      if (status === "DECOMMISSIONED" && tickets.length > 0) throw new FormError("open_tickets");
      if (status === "IN_SERVICE" && tickets.some((t) => t.downStatus)) throw new FormError("open_tickets");
      await setAssetStatus(tx, asset, status);
    }

    await tx.asset.update({
      where: { id: assetId },
      data: { ...changes, costPaise, departmentId: location?.departmentId },
    });
    await audit(tx, {
      actorUserId: user.id,
      action: "asset.update",
      entity: "asset",
      entityId: assetId,
      ip,
      meta: status && status !== asset.status ? { from: asset.status, to: status } : {},
    });
  });
}

export async function setAssetPhoto(user: Viewer, assetId: string, photoUrl: string, ip: string | null): Promise<void> {
  const { count } = await db.asset.updateMany({ where: { id: assetId }, data: { photoUrl } });
  if (count === 0) throw new FormError("not_found");
  await audit(db, { actorUserId: user.id, action: "asset.photo", entity: "asset", entityId: assetId, ip });
}
