"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import type { ActionState } from "@/components/action-form";
import { boolSchema, FormError, idSchema, nameSchema, runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { refuseInDemo } from "@/lib/demo";
import { db } from "@/lib/db";
import { hashPassword, passwordSchema } from "@/lib/passwords";
import { normalizePhone } from "@/lib/phone";

function details(formData: FormData) {
  const name = nameSchema.parse(formData.get("name"));
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) throw new FormError("bad_phone");
  const role = z.enum(Role).parse(formData.get("role"));
  const departmentId = String(formData.get("departmentId") ?? "") || null;
  if (role === "HOD" && !departmentId) throw new FormError("department_required");
  return { name, phone, role, departmentId: role === "HOD" ? departmentId : null };
}

function newPassword(formData: FormData) {
  const parsed = passwordSchema.safeParse(formData.get("password"));
  if (!parsed.success) throw new FormError("password_rules");
  return hashPassword(parsed.data);
}

/** Refuses a change that would leave nobody able to administer the system. */
async function keepOneAdmin(tx: Prisma.TransactionClient, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(727002)`;
  const others = await tx.user.count({ where: { role: "ADMIN", active: true, NOT: { id: userId } } });
  if (others === 0) throw new FormError("last_admin");
}

export async function createUser(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("users:manage", async (admin, ip) => {
    refuseInDemo();
    const data = details(formData);
    const created = await db.user.create({ data: { ...data, passwordHash: await newPassword(formData) } });
    await audit(db, { actorUserId: admin.id, action: "user.create", entity: "user", entityId: created.id, ip });
  });
}

export async function updateUser(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("users:manage", async (admin, ip) => {
    refuseInDemo();
    const id = idSchema.parse(formData.get("id"));
    const data = details(formData);
    await db.$transaction(async (tx) => {
      if (data.role !== "ADMIN") await keepOneAdmin(tx, id);
      await tx.user.update({ where: { id }, data });
      await audit(tx, {
        actorUserId: admin.id,
        action: "user.update",
        entity: "user",
        entityId: id,
        ip,
        meta: { role: data.role },
      });
    });
  });
}

export async function setUserActive(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("users:manage", async (admin, ip) => {
    refuseInDemo();
    const id = idSchema.parse(formData.get("id"));
    const active = boolSchema.parse(formData.get("active"));
    if (id === admin.id) throw new FormError("self");
    await db.$transaction(async (tx) => {
      if (!active) await keepOneAdmin(tx, id);
      await tx.user.update({ where: { id }, data: { active, sessionVersion: { increment: 1 } } });
      await audit(tx, {
        actorUserId: admin.id,
        action: active ? "user.activate" : "user.deactivate",
        entity: "user",
        entityId: id,
        ip,
      });
    });
  });
}

export async function resetPassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("users:manage", async (admin, ip) => {
    refuseInDemo();
    const id = idSchema.parse(formData.get("id"));
    // Your own password is changed on the account page, which asks for the old one.
    if (id === admin.id) throw new FormError("self");
    await db.user.update({
      where: { id },
      data: { passwordHash: await newPassword(formData), sessionVersion: { increment: 1 } },
    });
    await audit(db, { actorUserId: admin.id, action: "user.reset_password", entity: "user", entityId: id, ip });
  });
}

/**
 * Answers a request to delete personal data. The record stays, because history
 * refers to it, but the name and phone are erased and the login is closed.
 */
export async function erasePersonalData(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("users:manage", async (admin, ip) => {
    refuseInDemo();
    const id = idSchema.parse(formData.get("id"));
    if (id === admin.id) throw new FormError("self");
    if (formData.get("confirm") !== "on") throw new FormError("confirm_required");
    const passwordHash = await hashPassword(randomBytes(32).toString("base64url"));
    await db.$transaction(async (tx) => {
      await keepOneAdmin(tx, id);
      await tx.user.update({
        where: { id },
        data: {
          name: "Removed user",
          phone: `removed-${id}`,
          passwordHash,
          active: false,
          sessionVersion: { increment: 1 },
        },
      });
      await audit(tx, { actorUserId: admin.id, action: "user.erase", entity: "user", entityId: id, ip });
    });
  });
}
