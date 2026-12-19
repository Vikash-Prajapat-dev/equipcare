import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { importAssets, MAX_BYTES } from "@/lib/import/run";
import { can } from "@/lib/permissions";
import { clientIp, isSameOrigin } from "@/lib/request";
import { getCurrentUser } from "@/lib/session";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const fields = z.object({ commit: flag, createMissing: flag });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (!can(user.role, "assets:import")) return apiError(403, "FORBIDDEN", "Only an admin can import");
  if (!isSameOrigin(request.headers)) return apiError(403, "BAD_ORIGIN", "Cross-site request refused");

  // Refuse an oversized body before reading it into memory.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) {
    return apiError(400, "FILE_TOO_LARGE", "The file must be 2 MB or smaller");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) return apiError(400, "NO_FILE", "Choose a CSV file");
  if (file.size > MAX_BYTES) return apiError(400, "FILE_TOO_LARGE", "The file must be 2 MB or smaller");

  const options = fields.safeParse({
    commit: form.get("commit") ?? undefined,
    createMissing: form.get("createMissing") ?? undefined,
  });
  if (!options.success) return apiError(400, "BAD_REQUEST", "Invalid options");

  try {
    const report = await importAssets(new Uint8Array(await file.arrayBuffer()), {
      ...options.data,
      actorId: user.id,
      ip: clientIp(request.headers),
    });
    if (options.data.commit && !report.committed) {
      return NextResponse.json(
        { error: { code: "INVALID_CSV", message: "Nothing was imported" }, report },
        { status: 400 },
      );
    }
    return NextResponse.json({ report });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return apiError(409, "CONFLICT", "The register changed during the import. Check the file again.");
    }
    throw error;
  }
}
