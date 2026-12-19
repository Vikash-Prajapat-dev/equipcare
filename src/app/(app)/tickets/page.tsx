import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { ticketScope } from "@/lib/ticket-service";
import { TICKET_STATUSES } from "@/lib/tickets";

/** Finished columns show only the newest tickets. */
const limits: Partial<Record<(typeof TICKET_STATUSES)[number], number>> = { RESOLVED: 20, CLOSED: 10 };

export default async function TicketsPage() {
  const user = await requireUser("tickets:view");
  const t = await getTranslations();
  const locale = await getLocale();

  const columns = await Promise.all(
    TICKET_STATUSES.map(async (status) => {
      const where = { AND: [ticketScope(user), { status }] };
      const [total, tickets] = await Promise.all([
        db.ticket.count({ where }),
        db.ticket.findMany({
          where,
          orderBy: { number: "desc" },
          take: limits[status] ?? 100,
          include: {
            asset: { select: { name: true, tag: true, department: { select: { name: true } } } },
            assignedTo: { select: { name: true } },
          },
        }),
      ]);
      return { status, total, tickets };
    }),
  );

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.tickets")}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {columns.map(({ status, total, tickets }) => (
          <section key={status} className="flex min-w-0 flex-col gap-2 rounded-lg bg-muted p-3">
            <h2 className="font-semibold">
              {t(`ticketStatus.${status}`)} <span className="text-muted-foreground">({total})</span>
            </h2>
            {tickets.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/tickets/${ticket.id}`}
                className="block break-words rounded-md border border-border bg-background p-2 text-sm hover:border-primary"
              >
                <span className="flex justify-between gap-2">
                  <span className="font-semibold">#{ticket.number}</span>
                  <span className={ticket.urgency === "CRITICAL" || ticket.urgency === "HIGH" ? "text-destructive" : ""}>
                    {t(`urgency.${ticket.urgency}`)}
                  </span>
                </span>
                <span className="block font-medium">{ticket.asset.name}</span>
                <span className="block">{ticket.problem}</span>
                <span className="block text-muted-foreground">
                  {ticket.asset.department.name} · {formatDateTime(ticket.openedAt, locale)}
                </span>
                {ticket.assignedTo && <span className="block text-muted-foreground">{ticket.assignedTo.name}</span>}
              </Link>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
