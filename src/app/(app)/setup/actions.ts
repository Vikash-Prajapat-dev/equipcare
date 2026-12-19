"use server";

import { z } from "zod";
import { RiskClass } from "@prisma/client";
import type { ActionState } from "@/components/action-form";
import { boolSchema, FormError, idSchema, nameSchema, runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";

type Entity = "department" | "location" | "vendor" | "category";

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();
const optionalId = (formData: FormData) => (text(formData, "id") ? idSchema.parse(text(formData, "id")) : null);

/** Names are unique whatever their capitals, because CSV import matches them that way. */
async function assertNameFree(entity: Entity, name: string, id: string | null, departmentId?: string) {
  const where = { name: { equals: name, mode: "insensitive" as const }, NOT: { id: id ?? "" } };
  const found =
    entity === "department"
      ? await db.department.findFirst({ where })
      : entity === "location"
        ? await db.location.findFirst({ where: { ...where, departmentId } })
        : entity === "vendor"
          ? await db.vendor.findFirst({ where })
          : await db.category.findFirst({ where });
  if (found) throw new FormError("duplicate");
}

const record = (userId: string, ip: string | null, action: string, entity: Entity, entityId: string) =>
  audit(db, { actorUserId: userId, action: `${entity}.${action}`, entity, entityId, ip });

export async function saveDepartment(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("setup:manage", async (user, ip) => {
    const id = optionalId(formData);
    const name = nameSchema.parse(formData.get("name"));
    await assertNameFree("department", name, id);
    const saved = id
      ? await db.department.update({ where: { id }, data: { name } })
      : await db.department.create({ data: { name } });
    await record(user.id, ip, id ? "update" : "create", "department", saved.id);
  });
}

export async function saveLocation(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("setup:manage", async (user, ip) => {
    const id = optionalId(formData);
    const name = nameSchema.parse(formData.get("name"));
    // A location never moves to another department once equipment may refer to it.
    const departmentId = id
      ? (await db.location.findUniqueOrThrow({ where: { id } })).departmentId
      : idSchema.parse(formData.get("departmentId"));
    await assertNameFree("location", name, id, departmentId);
    const saved = id
      ? await db.location.update({ where: { id }, data: { name } })
      : await db.location.create({ data: { name, departmentId } });
    await record(user.id, ip, id ? "update" : "create", "location", saved.id);
  });
}

const vendorSchema = z.object({
  name: nameSchema,
  phone: z.string().trim().max(30).regex(/^[0-9+\-() ]*$/),
  email: z.union([z.literal(""), z.email().max(120)]),
  notes: z.string().trim().max(500),
});

export async function saveVendor(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("setup:manage", async (user, ip) => {
    const id = optionalId(formData);
    const data = vendorSchema.parse({
      name: text(formData, "name"),
      phone: text(formData, "phone"),
      email: text(formData, "email"),
      notes: text(formData, "notes"),
    });
    await assertNameFree("vendor", data.name, id);
    const values = { ...data, email: data.email || null, notes: data.notes || null };
    const saved = id
      ? await db.vendor.update({ where: { id }, data: values })
      : await db.vendor.create({ data: values });
    await record(user.id, ip, id ? "update" : "create", "vendor", saved.id);
  });
}

const days = z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1).max(3650)]);
const categorySchema = z.object({
  name: nameSchema,
  riskClass: z.enum(RiskClass),
  defaultPmDays: days,
  defaultCalDays: days,
});

export async function saveCategory(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("setup:manage", async (user, ip) => {
    const id = optionalId(formData);
    const data = categorySchema.parse({
      name: text(formData, "name"),
      riskClass: text(formData, "riskClass"),
      defaultPmDays: text(formData, "defaultPmDays"),
      defaultCalDays: text(formData, "defaultCalDays"),
    });
    await assertNameFree("category", data.name, id);
    const saved = id ? await db.category.update({ where: { id }, data }) : await db.category.create({ data });
    await record(user.id, ip, id ? "update" : "create", "category", saved.id);
  });
}

/** Archiving hides a record from new entries. Nothing is deleted. */
export async function setArchived(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("setup:manage", async (user, ip) => {
    const entity = z.enum(["department", "location", "vendor", "category"]).parse(formData.get("entity"));
    const id = idSchema.parse(formData.get("id"));
    const args = { where: { id }, data: { active: boolSchema.parse(formData.get("active")) } };
    if (entity === "department") await db.department.update(args);
    else if (entity === "location") await db.location.update(args);
    else if (entity === "vendor") await db.vendor.update(args);
    else await db.category.update(args);
    await record(user.id, ip, args.data.active ? "restore" : "archive", entity, id);
  });
}
