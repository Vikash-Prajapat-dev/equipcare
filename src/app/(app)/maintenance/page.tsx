/** What is overdue, what is coming, and a month calendar. */
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { findSchedules } from "@/lib/maintenance";
import { can } from "@/lib/permissions";
import { addDays, addMonths, toCalendarDate } from "@/lib/schedule";
import { requireUser } from "@/lib/session";

const DUE_SOON_DAYS = 30;
const LIST_LIMIT = 100;

type Item = Awaited<ReturnType<typeof findSchedules>>[number];

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; created?: string }>;
}) {
  const user = await requireUser("maintenance:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const query = await searchParams;
  const today = toCalendarDate(new Date());

  const wanted = /^(20\d\d)-(0[1-9]|1[0-2])$/.test(query.month ?? "") ? query.month! : null;
  const month = new Date(`${wanted ?? today.toISOString().slice(0, 7)}-01T00:00:00.000Z`);
  const nextMonth = addMonths(month, 1);

  const [overdue, soon, inMonth] = await Promise.all([
    findSchedules(user, { lt: today }),
    findSchedules(user, { gte: today, lte: addDays(today, DUE_SOON_DAYS) }),
    findSchedules(user, { gte: month, lt: nextMonth }),
  ]);

  const byDay = Map.groupBy(inMonth, (item) => item.nextDue.getUTCDate());
  const days = Math.round((nextMonth.getTime() - month.getTime()) / 86_400_000);
  const leading = (month.getUTCDay() + 6) % 7; // Monday first
  const monthName = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(month);
  const weekday = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short", timeZone: "UTC" });
  const monthLink = (date: Date) => `/maintenance?month=${date.toISOString().slice(0, 7)}#calendar`;
  const mayWork = can(user.role, "maintenance:work");

  const row = (item: Item) => (
    <li key={item.id} className="rounded-md border border-border p-2 text-sm">
      <Link href={`/assets/${item.asset.id}`} className="font-medium hover:text-primary">
        {item.asset.name} · {item.asset.tag}
      </Link>
      <span className="block text-muted-foreground">
        {t(`scheduleKind.${item.kind}`)} · {item.asset.department.name}
      </span>
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className={item.nextDue < today ? "text-destructive" : ""}>
          {t("assets.nextDue", { date: formatDate(item.nextDue, locale) })}
        </span>
        {mayWork && (
          <Link href={`/assets/${item.asset.id}/work?schedule=${item.id}`} className="py-2 text-primary underline">
            {t("work.record")}
          </Link>
        )}
      </span>
    </li>
  );

  const list = (title: string, items: Item[]) => (
    <Card>
      <CardHeader className="p-4">
        <CardTitle>
          {title} ({items.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {items.length === 0 && <p className="text-muted-foreground">{t("maintenance.nothing")}</p>}
        <ul className="flex flex-col gap-2">{items.slice(0, LIST_LIMIT).map(row)}</ul>
        {items.length > LIST_LIMIT && (
          <p className="mt-2 text-sm text-muted-foreground">{t("maintenance.more", { count: items.length - LIST_LIMIT })}</p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("nav.maintenance")}</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/maintenance/expiry">{t("expiry.title")}</Link>
          </Button>
          {mayWork && (
            <Button asChild size="sm">
              <Link href="/maintenance/category">{t("maintenance.forCategory")}</Link>
            </Button>
          )}
        </div>
      </div>
      {query.created !== undefined && (
        <p role="status" className="text-sm text-primary">
          {t("maintenance.created", { count: Number(query.created) || 0 })}
        </p>
      )}

      {list(t("maintenance.overdue"), overdue)}
      {list(t("maintenance.dueSoon", { days: DUE_SOON_DAYS }), soon)}

      <section id="calendar" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Link href={monthLink(addMonths(month, -1))} className="py-2" aria-label={t("assets.previous")}>
            ←
          </Link>
          <h2 className="text-lg font-semibold">{monthName}</h2>
          <Link href={monthLink(nextMonth)} className="py-2" aria-label={t("assets.next")}>
            →
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {Array.from({ length: 7 }, (_, i) => (
            // 5 January 2026 was a Monday.
            <span key={i} className="text-muted-foreground">
              {weekday.format(new Date(Date.UTC(2026, 0, 5 + i)))}
            </span>
          ))}
          {Array.from({ length: leading }, (_, i) => (
            <span key={`blank-${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const count = byDay.get(i + 1)?.length ?? 0;
            const late = addDays(month, i) < today;
            return count ? (
              <a key={i} href={`#day-${i + 1}`} className="min-h-12 rounded-md border border-primary p-1">
                {i + 1}
                <strong className={`block ${late ? "text-destructive" : "text-primary"}`}>{count}</strong>
              </a>
            ) : (
              <span key={i} className="min-h-12 rounded-md border border-border p-1 text-muted-foreground">
                {i + 1}
              </span>
            );
          })}
        </div>
        {[...byDay].map(([day, items]) => (
          <details key={day} id={`day-${day}`} className="rounded-md border border-border p-2 target:border-primary">
            <summary className="cursor-pointer py-1 font-medium">
              {formatDate(addDays(month, day - 1), locale)} ({items.length})
            </summary>
            <ul className="mt-2 flex flex-col gap-2">{items.map(row)}</ul>
          </details>
        ))}
      </section>
    </>
  );
}
