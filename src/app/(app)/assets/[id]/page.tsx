import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { endSchedule } from "@/app/(app)/maintenance/actions";
import { ActionForm } from "@/components/action-form";
import { PhotoUpload } from "@/components/photo-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { assetScope } from "@/lib/assets";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { formatDate, formatDateTime, formatRupees } from "@/lib/format";
import { can } from "@/lib/permissions";
import { isOverdue, toCalendarDate, addDays } from "@/lib/schedule";
import { requireUser } from "@/lib/session";
import { uptime } from "@/lib/uptime";

const UPTIME_DAYS = 30;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="p-4">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">{children}</CardContent>
    </Card>
  );
}

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("assets:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const asset = await db.asset.findFirst({
    // The scope makes another department's equipment look like it does not exist.
    where: { id: (await params).id, ...assetScope(user) },
    include: {
      category: true,
      department: true,
      location: true,
      vendor: true,
      tickets: { orderBy: { number: "desc" } },
      schedules: { where: { active: true }, orderBy: { nextDue: "asc" } },
      workOrders: { orderBy: { doneAt: "desc" }, include: { parts: true, doneBy: { select: { name: true } } } },
      statusPeriods: true,
    },
  });
  if (!asset) notFound();

  const now = new Date();
  const month = uptime(asset.statusPeriods, { from: addDays(now, -UPTIME_DAYS), to: now }, asset.createdAt);
  const today = toCalendarDate(now);
  const mayMaintain = can(user.role, "maintenance:work") && asset.status !== "DECOMMISSIONED";
  const totalCost = asset.workOrders.reduce((sum, order) => sum + order.costPaise, 0n);
  const date = (value: Date | null) => (value ? formatDate(value, locale) : "—");

  const details: [string, string][] = [
    [t("assets.category"), asset.category.name],
    [t("assets.department"), `${asset.department.name} · ${asset.location.name}`],
    [t("assets.make"), asset.make || "—"],
    [t("assets.model"), asset.model || "—"],
    [t("assets.serial"), asset.serial || "—"],
    [t("assets.risk"), t(`risk.${asset.riskClass}`)],
    [t("assets.vendor"), asset.vendor ? [asset.vendor.name, asset.vendor.phone].filter(Boolean).join(" · ") : "—"],
    [t("assets.purchaseDate"), date(asset.purchaseDate)],
    [t("assets.cost"), asset.costPaise === null ? "—" : formatRupees(asset.costPaise, locale)],
    [t("assets.warrantyEnd"), date(asset.warrantyEnd)],
    [t("assets.amcEnd"), date(asset.amcEnd)],
  ];

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">{asset.tag}</p>
        <h1 className="text-2xl font-bold">{asset.name}</h1>
        <p className={asset.status === "IN_SERVICE" ? "font-medium text-primary" : "font-medium text-destructive"}>
          {t(`assetStatus.${asset.status}`)}
        </p>
        <div className="flex flex-wrap gap-2">
          {asset.status !== "DECOMMISSIONED" && (
            <Button asChild>
              <Link href={`/a/${asset.tag}/report`}>{t("assets.reportFault")}</Link>
            </Button>
          )}
          {can(user.role, "assets:edit") && (
            <Button asChild variant="outline">
              <Link href={`/assets/${asset.id}/edit`}>{t("assets.edit")}</Link>
            </Button>
          )}
          {can(user.role, "reports:view") && (
            <Button asChild variant="outline">
              <Link href={`/audit-pack?asset=${asset.id}`}>{t("auditPack.title")}</Link>
            </Button>
          )}
          {can(user.role, "labels:print") && (
            <Button asChild variant="outline">
              <Link href={`/labels?tag=${asset.tag}&format=small`}>{t("assets.label")}</Link>
            </Button>
          )}
        </div>
      </div>

      {asset.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- served only to signed-in users
        <img src={asset.photoUrl} alt={asset.name} className="max-h-72 w-auto self-start rounded-lg" />
      )}

      <Section title={t("assets.uptime30")}>
        <p className="text-3xl font-bold">{month.percent === null ? "—" : `${month.percent}%`}</p>
        <p className="text-sm text-muted-foreground">
          {month.downMs > 0 && month.downMs < 3_600_000
            ? t("assets.downtimeShort")
            : t("assets.downtime", { hours: Math.round(month.downMs / 3_600_000) })}
        </p>
      </Section>

      <Section title={t("assets.details")}>
        <dl className="grid gap-3 sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {can(user.role, "assets:edit") && !isDemo() && (
          <div className="mt-4">
            <PhotoUpload assetId={asset.id} />
          </div>
        )}
      </Section>

      <Section title={t("nav.tickets")}>
        {asset.tickets.length === 0 && <p className="text-muted-foreground">{t("tickets.empty")}</p>}
        <ul className="flex flex-col gap-2">
          {asset.tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link href={`/tickets/${ticket.id}`} className="block rounded-md border border-border p-2 hover:bg-muted">
                <span className="font-medium">
                  #{ticket.number} · {t(`ticketStatus.${ticket.status}`)}
                </span>
                <span className="block break-words text-sm">{ticket.problem}</span>
                <span className="block text-sm text-muted-foreground">{formatDateTime(ticket.openedAt, locale)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("assets.schedules")}>
        {asset.schedules.length === 0 && <p className="text-muted-foreground">{t("assets.noSchedules")}</p>}
        <ul className="flex flex-col gap-2">
          {asset.schedules.map((schedule) => (
            <li key={schedule.id} className="rounded-md border border-border p-2">
              <span className="font-medium">{t(`scheduleKind.${schedule.kind}`)}</span>
              <span className="block text-sm text-muted-foreground">
                {t(`intervalUnit.${schedule.intervalUnit}`, { value: schedule.intervalValue })}
              </span>
              <span className={isOverdue(schedule.nextDue, today) ? "block text-sm text-destructive" : "block text-sm"}>
                {t("assets.nextDue", { date: date(schedule.nextDue) })}
                {isOverdue(schedule.nextDue, today) && ` · ${t("assets.overdue")}`}
              </span>
              {mayMaintain && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={`/assets/${asset.id}/work?schedule=${schedule.id}`}>{t("work.record")}</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/assets/${asset.id}/schedule?id=${schedule.id}`}>{t("maintenance.edit")}</Link>
                  </Button>
                  <ActionForm action={endSchedule}>
                    <input type="hidden" name="id" value={schedule.id} />
                    <Button type="submit" size="sm" variant="outline">
                      {t("maintenance.stop")}
                    </Button>
                  </ActionForm>
                </div>
              )}
            </li>
          ))}
        </ul>
        {mayMaintain && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/assets/${asset.id}/schedule`}>{t("maintenance.addSchedule")}</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/assets/${asset.id}/work`}>{t("work.logRepair")}</Link>
            </Button>
          </div>
        )}
      </Section>

      <Section title={t("assets.history")}>
        {asset.workOrders.length === 0 ? (
          <p className="text-muted-foreground">{t("assets.noWork")}</p>
        ) : (
          <>
            <p className="mb-3 text-sm">
              {t("assets.totalCost")}: <strong>{formatRupees(totalCost, locale)}</strong>
            </p>
            <ul className="flex flex-col gap-2">
              {asset.workOrders.map((order) => (
                <li key={order.id} className="rounded-md border border-border p-2 text-sm">
                  <span className="font-medium">
                    {t(`workKind.${order.kind}`)} · {formatDateTime(order.doneAt, locale)}
                  </span>
                  <span className="block text-muted-foreground">
                    {order.doneBy.name} · {formatRupees(order.costPaise, locale)}
                  </span>
                  {order.notes && <span className="block break-words">{order.notes}</span>}
                  {(order.checklistResult as { item: string; ok: boolean }[]).map((step, index) => (
                    <span key={index} className={step.ok ? "block" : "block text-destructive"}>
                      {step.ok ? "✓" : "✗"} {step.item}
                    </span>
                  ))}
                  {order.reportUrl && (
                    <a href={order.reportUrl} className="block py-1 text-primary underline">
                      {t("work.viewReport")}
                    </a>
                  )}
                  {order.parts.map((part) => (
                    <span key={part.id} className="block text-muted-foreground">
                      {part.name} × {part.qty} · {formatRupees(part.costPaise, locale)}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>
    </>
  );
}
