import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { setAssetPhoto } from "@/lib/assets";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { isPhoto, MAX_PHOTO_BODY, savePhoto } from "@/lib/uploads";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(request, "assets:edit", async (user) => {
    const { id } = await params;
    // Refuse an oversized or unsized body before reading it into memory.
    const length = Number(request.headers.get("content-length"));
    if (!length || length > MAX_PHOTO_BODY) return apiError(400, "PHOTO_TOO_LARGE", "The photo must be 8 MB or smaller");
    const photo = (await request.formData().catch(() => null))?.get("photo") ?? null;
    if (!isPhoto(photo)) return apiError(400, "BAD_PHOTO", "Choose a JPEG, PNG or WebP photo");
    if (!(await db.asset.findUnique({ where: { id }, select: { id: true } }))) {
      return apiError(404, "NOT_FOUND", "No such equipment");
    }
    const photoUrl = await savePhoto(photo);
    await setAssetPhoto(user, id, photoUrl, clientIp(request.headers));
    return NextResponse.json({ photoUrl });
  });
}
