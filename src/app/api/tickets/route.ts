import { NextResponse } from "next/server";
import { TicketStatus } from "@prisma/client";
import { z } from "zod";
import { withUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { ticketScope, updateTicket } from "@/lib/ticket-service";

const query = z.object({
  status: z.enum(TicketStatus).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export async function GET(request: Request) {
  return withUser(request, "tickets:view", async (user) => {
    const { status, page } = query.parse(Object.fromEntries(new URL(request.url).searchParams));
    const where = { AND: [ticketScope(user), { status }] };
    const [total, tickets] = await Promise.all([
      db.ticket.count({ where }),
      db.ticket.findMany({
        where,
        orderBy: { number: "desc" },
        skip: (page - 1) * 50,
        take: 50,
        include: { asset: { select: { tag: true, name: true } } },
      }),
    ]);
    return NextResponse.json({ total, page, tickets });
  });
}

export async function PATCH(request: Request) {
  return withUser(request, "tickets:work", async (user) => {
    await updateTicket(user, await request.json().catch(() => null), clientIp(request.headers));
    return NextResponse.json({ ok: true });
  });
}
