import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { assetScope } from "@/lib/assets";
import { db } from "@/lib/db";
import { ticketScope } from "@/lib/ticket-service";
import { readPhoto } from "@/lib/uploads";

/** Photos need a login, and a department head sees only their department's. */
export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  return withUser(request, "assets:view", async (user) => {
    const { name } = await params;
    const photoUrl = `/api/uploads/${name}`;
    const allowed =
      (await db.asset.findFirst({ where: { photoUrl, ...assetScope(user) }, select: { id: true } })) ??
      (await db.ticket.findFirst({ where: { photoUrl, ...ticketScope(user) }, select: { id: true } })) ??
      (await db.workOrder.findFirst({ where: { reportUrl: photoUrl, asset: assetScope(user) }, select: { id: true } }));
    const photo = allowed ? await readPhoto(name) : null;
    if (!photo) return apiError(404, "NOT_FOUND", "No such photo");
    return new Response(new Uint8Array(photo.bytes), {
      headers: {
        "Content-Type": photo.type,
        "Cache-Control": "private, max-age=86400",
        // A PDF is downloaded rather than run inside this site.
        ...(photo.type === "application/pdf" ? { "Content-Disposition": `attachment; filename="${name}"` } : {}),
      },
    });
  });
}
