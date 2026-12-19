import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { TicketForm } from "./ticket-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { ticketScope } from "@/lib/ticket-service";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("tickets:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const ticket = await db.ticket.findFirst({
    where: { id: (await params).id, ...ticketScope(user) },
    include: {
      asset: { include: { department: true, location: true } },
      assignedTo: { select: { name: true } },
      events: { orderBy: { at: "asc" }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!ticket) notFound();

  const mayWork = can(user.role, "tickets:work");
  const engineers = mayWork
    ? await db.user.findMany({
        where: { active: true, role: { in: ["ENGINEER", "ADMIN"] } },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">
          #{ticket.number} · {t(`ticketStatus.${ticket.status}`)}
        </h1>
        <Link href={`/assets/${ticket.asset.id}`} className="font-medium text-primary underline">
          {ticket.asset.name} ({ticket.asset.tag})
        </Link>
        <p className="text-muted-foreground">
          {ticket.asset.department.name} · {ticket.asset.location.name} · {t(`assetStatus.${ticket.asset.status}`)}
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-2 p-4">
          <p className="whitespace-pre-wrap break-words">{ticket.problem}</p>
          <p className="text-sm text-muted-foreground">
            {t(`urgency.${ticket.urgency}`)} · {t("tickets.opened")} {formatDateTime(ticket.openedAt, locale)}
          </p>
          <p className="text-sm">
            {t("tickets.reportedBy")}:{" "}
            {[ticket.reporterName, ticket.reporterPhone].filter(Boolean).join(" · ") || t("tickets.anonymous")}
          </p>
          <p className="text-sm">
            {t("tickets.assignee")}: {ticket.assignedTo?.name ?? t("tickets.unassigned")}
          </p>
          {ticket.downStatus && <p className="text-sm text-destructive">{t("tickets.holdsDown")}</p>}
          {ticket.resolution && (
            <p className="break-words text-sm">
              {t("tickets.resolutionNote")}: {ticket.resolution}
            </p>
          )}
          {ticket.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- served only to signed-in users
            <img src={ticket.photoUrl} alt={t("assets.photo")} className="max-h-72 w-auto self-start rounded-md" />
          )}
        </CardContent>
      </Card>

      {can(user.role, "maintenance:work") && ticket.asset.status !== "DECOMMISSIONED" && (
        <Link href={`/assets/${ticket.assetId}/work?ticket=${ticket.id}`} className="py-1 text-primary underline">
          {t("work.logRepair")}
        </Link>
      )}

      {mayWork && ticket.status !== "CLOSED" && (
        <Card>
          <CardHeader className="p-4">
            <CardTitle>{t("tickets.update")}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <TicketForm
              id={ticket.id}
              status={ticket.status}
              assigneeId={ticket.assignedToId}
              downStatus={ticket.downStatus}
              resolvedBefore={ticket.events.some((event) => event.toStatus === "RESOLVED")}
              engineers={engineers}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="p-4">
          <CardTitle>{t("tickets.history")}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <ol className="flex flex-col gap-2 text-sm">
            {ticket.events.map((event) => (
              <li key={event.id} className="border-l-2 border-primary pl-3">
                <span className="font-medium">{t(`ticketStatus.${event.toStatus}`)}</span>
                <span className="block text-muted-foreground">
                  {formatDateTime(event.at, locale)} · {event.actor?.name ?? t("tickets.publicReport")}
                </span>
                {event.note && <span className="block break-words">{event.note}</span>}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </>
  );
}
