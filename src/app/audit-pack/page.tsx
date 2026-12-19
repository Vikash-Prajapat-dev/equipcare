/** A printable page per asset with its whole history, for NABH and inspection visits. */
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PrintButton } from "@/app/labels/print-button";
import { Button } from "@/components/ui/button";
import { assetScope } from "@/lib/assets";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, formatRupees } from "@/lib/format";
import { addDays } from "@/lib/schedule";
import { requireUser } from "@/lib/session";
import { uptime } from "@/lib/uptime";

const PER_PAGE = 50;

const querySchema = z.object({
  asset: z.string().max(40).optional().catch(undefined),
  department: z.string().max(40).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-3 border-b border-border font-bold">{children}</h2>;
}

export default async function AuditPackPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser("reports:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const query = querySchema.parse(await searchParams);

  const where = {
    AND: [
      assetScope(user),
      query.asset ? { id: query.asset } : query.department ? { departmentId: query.department } : { id: "" },
    ],
  };
  const [total, assets, hospital] = await Promise.all([
    db.asset.count({ where }),
    db.asset.findMany({
      where,
      orderBy: { tag: "asc" },
      skip: (query.page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        category: true,
        department: true,
        location: true,
        vendor: true,
        schedules: { where: { active: true }, orderBy: { kind: "asc" } },
        statusPeriods: { orderBy: { fromAt: "asc" } },
        tickets: {
          orderBy: { number: "asc" },
          include: { events: { orderBy: { at: "asc" }, include: { actor: { select: { name: true } } } } },
        },
        workOrders: { orderBy: { doneAt: "asc" }, include: { parts: true, doneBy: { select: { name: true } } } },
      },
    }),
    db.hospital.findFirst({ select: { name: true } }),
  ]);

  const now = new Date();
  const date = (value: Date | null) => (value ? formatDate(value, locale) : "—");
  const time = (value: Date) => formatDateTime(value, locale);
  const pageLink = (page: number) => `/audit-pack?department=${query.department}&page=${page}`;

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 p-4 print:max-w-none print:gap-0 print:p-0">
      <style>{"@page { size: A4; margin: 12mm }"}</style>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton label={t("auditPack.print")} />
        <Button asChild variant="outline">
          <Link href={query.asset ? `/assets/${query.asset}` : "/reports"}>{t("auditPack.back")}</Link>
        </Button>
        {query.department && query.page > 1 && <Link href={pageLink(query.page - 1)}>← {t("assets.previous")}</Link>}
        {query.department && query.page * PER_PAGE < total && (
          <Link href={pageLink(query.page + 1)}>{t("assets.next")} →</Link>
        )}
        <span className="text-sm text-muted-foreground">{t("assets.count", { count: total })}</span>
      </div>

      {assets.length === 0 && <p>{t("reports.none")}</p>}

      {assets.map((asset) => {
        const year = uptime(asset.statusPeriods, { from: addDays(now, -365), to: now }, asset.createdAt);
        const details: [string, string][] = [
          [t("assets.category"), asset.category.name],
          [t("assets.department"), `${asset.department.name} · ${asset.location.name}`],
          [t("assets.make"), asset.make || "—"],
          [t("assets.model"), asset.model || "—"],
          [t("assets.serial"), asset.serial || "—"],
          [t("assets.risk"), t(`risk.${asset.riskClass}`)],
          [t("assets.status"), t(`assetStatus.${asset.status}`)],
          [t("assets.vendor"), asset.vendor ? [asset.vendor.name, asset.vendor.phone].filter(Boolean).join(" · ") : "—"],
          [t("assets.purchaseDate"), date(asset.purchaseDate)],
          [t("assets.cost"), asset.costPaise === null ? "—" : formatRupees(asset.costPaise, locale)],
          [t("assets.warrantyEnd"), date(asset.warrantyEnd)],
          [t("assets.amcEnd"), date(asset.amcEnd)],
          [t("auditPack.uptimeYear"), year.percent === null ? "—" : `${year.percent}%`],
          [
            t("assets.totalCost"),
            formatRupees(
              asset.workOrders.reduce((sum, order) => sum + order.costPaise, 0n),
              locale,
            ),
          ],
        ];
        return (
          <article key={asset.id} className="flex flex-col gap-1 text-sm print:break-after-page">
            <p className="text-muted-foreground">
              {hospital?.name} · {t("auditPack.printed", { date: time(now), name: user.name })}
            </p>
            <h1 className="text-xl font-bold">
              {asset.name} · {asset.tag}
            </h1>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="inline text-muted-foreground">{label}: </dt>
                  <dd className="inline break-words">{value}</dd>
                </div>
              ))}
            </dl>

            <Heading>{t("assets.schedules")}</Heading>
            {asset.schedules.length === 0 && <p>{t("assets.noSchedules")}</p>}
            {asset.schedules.map((schedule) => (
              <p key={schedule.id}>
                {t(`scheduleKind.${schedule.kind}`)} ·{" "}
                {t(`intervalUnit.${schedule.intervalUnit}`, { value: schedule.intervalValue })} ·{" "}
                {t("assets.nextDue", { date: date(schedule.nextDue) })}
              </p>
            ))}

            <Heading>{t("assets.history")}</Heading>
            {asset.workOrders.length === 0 && <p>{t("assets.noWork")}</p>}
            {asset.workOrders.map((order) => (
              <div key={order.id} className="break-inside-avoid border-b border-border py-1">
                <p className="font-medium">
                  {t(`workKind.${order.kind}`)} · {time(order.doneAt)} · {order.doneBy.name} ·{" "}
                  {formatRupees(order.costPaise, locale)}
                </p>
                {order.notes && <p className="whitespace-pre-wrap break-words">{order.notes}</p>}
                {(order.checklistResult as { item: string; ok: boolean }[]).map((step, index) => (
                  <p key={index}>
                    {step.ok ? "✓" : "✗"} {step.item}
                  </p>
                ))}
                {order.parts.map((part) => (
                  <p key={part.id}>
                    {part.name} × {part.qty} · {formatRupees(part.costPaise, locale)}
                  </p>
                ))}
              </div>
            ))}

            <Heading>{t("nav.tickets")}</Heading>
            {asset.tickets.length === 0 && <p>{t("tickets.empty")}</p>}
            {asset.tickets.map((ticket) => (
              <div key={ticket.id} className="break-inside-avoid border-b border-border py-1">
                <p className="font-medium">
                  #{ticket.number} · {t(`urgency.${ticket.urgency}`)} · {t(`ticketStatus.${ticket.status}`)}
                </p>
                <p className="break-words">{ticket.problem}</p>
                {ticket.resolution && <p className="break-words">{ticket.resolution}</p>}
                {ticket.events.map((event) => (
                  <p key={event.id} className="break-words text-muted-foreground">
                    {time(event.at)} · {t(`ticketStatus.${event.toStatus}`)}
                    {event.actor ? ` · ${event.actor.name}` : ticket.reporterName ? ` · ${ticket.reporterName}` : ""}
                    {event.note ? ` · ${event.note}` : ""}
                  </p>
                ))}
              </div>
            ))}

            <Heading>{t("auditPack.outOfUse")}</Heading>
            {asset.statusPeriods.length === 0 && <p>{t("reports.none")}</p>}
            {asset.statusPeriods.map((period) => (
              <p key={period.id}>
                {t(`assetStatus.${period.status}`)} · {time(period.fromAt)} –{" "}
                {period.toAt ? time(period.toAt) : t("auditPack.ongoing")}
              </p>
            ))}

            <div className="mt-10 grid break-inside-avoid grid-cols-2 gap-8">
              <p className="border-t border-foreground pt-1">{t("auditPack.engineer")}</p>
              <p className="border-t border-foreground pt-1">{t("auditPack.inCharge")}</p>
            </div>
          </article>
        );
      })}
    </main>
  );
}
