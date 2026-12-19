/** Login, role and error handling shared by the private API routes. */
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { apiError, type ErrorStatus } from "@/lib/api";
import { FormError } from "@/lib/errors";
import { can, type Permission } from "@/lib/permissions";
import { isSameOrigin } from "@/lib/request";
import { getCurrentUser, type CurrentUser } from "@/lib/session";

const statuses: Record<string, ErrorStatus> = {
  forbidden: 403,
  not_found: 404,
  stale: 409,
  bad_move: 409,
  open_tickets: 409,
  duplicate_device: 409,
  decommissioned: 409,
  schedule_exists: 409,
  checklist_changed: 409,
  rate_limited: 429,
};

/** Turns a refusal into the API error shape. Anything unexpected is rethrown. */
export function errorResponse(error: unknown) {
  if (error instanceof FormError) {
    return apiError(statuses[error.code] ?? 400, error.code.toUpperCase(), "The request was refused");
  }
  if (error instanceof z.ZodError) {
    const where = error.issues.map((i) => i.path.join(".")).filter(Boolean).join(", ");
    return apiError(400, "BAD_REQUEST", where ? `Check: ${where}` : "Invalid request");
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return apiError(409, "CONFLICT", "That value is already in use");
  }
  throw error;
}

export async function withUser(
  request: Request,
  permission: Permission,
  handler: (user: CurrentUser) => Promise<Response>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (!can(user.role, permission)) return apiError(403, "FORBIDDEN", "Your role cannot do this");
  if (request.method !== "GET" && !isSameOrigin(request.headers)) {
    return apiError(403, "BAD_ORIGIN", "Cross-site request refused");
  }
  try {
    return await handler(user);
  } catch (error) {
    return errorResponse(error);
  }
}
