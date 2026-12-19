/**
 * Public fault report (SPEC.md section 4): no login, rate limited, and it
 * returns nothing but the new ticket's number.
 */
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { errorResponse } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { takeFaultSlot } from "@/lib/fault-limits";
import { clientIp, isSameOrigin } from "@/lib/request";
import { reportFault, reportSchema } from "@/lib/ticket-service";
import { isPhoto, MAX_PHOTO_BODY, savePhoto } from "@/lib/uploads";

export async function POST(request: Request, { params }: { params: Promise<{ tag: string }> }) {
  if (!isSameOrigin(request.headers)) return apiError(403, "BAD_ORIGIN", "Cross-site request refused");
  const length = Number(request.headers.get("content-length"));
  if (!length || length > MAX_PHOTO_BODY) return apiError(400, "PHOTO_TOO_LARGE", "The photo must be 8 MB or smaller");

  const json = request.headers.get("content-type")?.includes("application/json");
  const form = json ? null : await request.formData().catch(() => null);
  const input = json ? await request.json().catch(() => null) : form && Object.fromEntries(form);
  const report = reportSchema.safeParse(input);
  if (!report.success) return apiError(400, "BAD_REQUEST", "Describe the problem in a few words");
  const photo = form?.get("photo") ?? null;

  const { tag } = await params;
  const ip = clientIp(request.headers);
  try {
    // Look the device up first: a made-up tag must not use up the limit or fill the disk.
    const asset = await db.asset.findUnique({ where: { tag }, select: { status: true } });
    if (!asset) return apiError(404, "NOT_FOUND", "No such equipment");
    if (asset.status === "DECOMMISSIONED") return apiError(409, "DECOMMISSIONED", "This equipment is decommissioned");
    if (!takeFaultSlot(ip, tag)) return apiError(429, "REPORT_LIMIT", "Too many reports. Try again in an hour.");
    const photoUrl = isPhoto(photo) ? await savePhoto(photo) : null;
    const ticket = await reportFault(tag, report.data, photoUrl, ip);
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
