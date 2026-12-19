/** Everything held about one staff member, for a request under the DPDP Act (SPEC.md section 8). */
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/request";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withUser(request, "export:data", async (admin) => {
    const { id } = await params;
    const person = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        active: true,
        createdAt: true,
        department: { select: { name: true } },
        assignedTickets: { select: { number: true, problem: true, status: true, openedAt: true } },
        ticketEvents: { select: { at: true, toStatus: true, note: true, ticket: { select: { number: true } } } },
        workOrders: { select: { doneAt: true, kind: true, notes: true, asset: { select: { tag: true } } } },
        auditLogs: { select: { at: true, action: true, entity: true, entityId: true, ip: true } },
      },
    });
    if (!person) return apiError(404, "NOT_FOUND", "No such person");
    await audit(db, {
      actorUserId: admin.id,
      action: "export.user",
      entity: "user",
      entityId: id,
      ip: clientIp(request.headers),
    });
    return new Response(JSON.stringify(person, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="equipcare-user-${person.id}.json"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
