/** Logs a repair, maintenance or calibration. Multipart carries a service report file. */
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { logWork, workSchema } from "@/lib/maintenance";
import { clientIp } from "@/lib/request";
import { isPhoto, MAX_PHOTO_BODY, saveReport } from "@/lib/uploads";

export async function POST(request: Request) {
  return withUser(request, "maintenance:work", async (user) => {
    const length = Number(request.headers.get("content-length"));
    if (!length || length > MAX_PHOTO_BODY) return apiError(400, "PHOTO_TOO_LARGE", "The file must be 8 MB or smaller");

    let input: unknown;
    let file: FormDataEntryValue | null = null;
    if (request.headers.get("content-type")?.includes("application/json")) {
      input = await request.json().catch(() => null);
    } else {
      const form = await request.formData().catch(() => null);
      try {
        input = JSON.parse(String(form?.get("data")));
      } catch {
        return apiError(400, "BAD_REQUEST", "Invalid request");
      }
      file = form?.get("report") ?? null;
    }

    // Check the fields before storing a file that would then belong to nothing.
    const work = workSchema.parse(input);
    let reportUrl: string | null = null;
    if (isPhoto(file)) {
      if (!(await db.asset.findUnique({ where: { id: work.assetId }, select: { id: true } }))) {
        return apiError(404, "NOT_FOUND", "No such equipment");
      }
      reportUrl = await saveReport(file);
    }
    const workOrder = await logWork(user, input, reportUrl, clientIp(request.headers));
    return NextResponse.json({ workOrder }, { status: 201 });
  });
}
