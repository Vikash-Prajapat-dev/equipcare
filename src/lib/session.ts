import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can, type Permission } from "@/lib/permissions";

/**
 * The signed-in user as the database sees them now, so deactivating someone or
 * changing their password or role takes effect at once.
 */
export const getCurrentUser = cache(async () => {
  const session = (await auth()) as { user?: { id?: string }; sv?: number } | null;
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, departmentId: true, active: true, sessionVersion: true },
  });
  return user?.active && user.sessionVersion === session.sv ? user : null;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For pages and server actions. Every one must call it: layouts do not protect. */
export async function requireUser(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!can(user.role, permission)) redirect("/dashboard");
  return user;
}
