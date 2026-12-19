import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import type { ActionState } from "@/components/action-form";
import { FormError } from "@/lib/errors";
import type { Permission } from "@/lib/permissions";
import { clientIp } from "@/lib/request";
import { requireUser, type CurrentUser } from "@/lib/session";

export { FormError };

export const nameSchema = z.string().trim().min(1).max(120);
export const idSchema = z.string().min(1).max(40);
export const boolSchema = z.enum(["true", "false"]).transform((v) => v === "true");

/**
 * The body of every server action that changes data. Server actions are public
 * endpoints, so the role is checked here, on the server, before anything runs.
 */
export async function runAction(
  permission: Permission,
  work: (user: CurrentUser, ip: string | null) => Promise<void>,
): Promise<ActionState> {
  const user = await requireUser(permission);
  try {
    await work(user, clientIp(await headers()));
  } catch (error) {
    if (error instanceof FormError) return { error: error.code };
    if (error instanceof z.ZodError) return { error: "invalid" };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "duplicate" };
    }
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
