import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/field";
import { assetScope } from "@/lib/assets";
import { db } from "@/lib/db";
import { formatDate, formatRupees } from "@/lib/format";
import { costReport, dueReport, periodSchema, repeatReport, uptimeReport } from "@/lib/report-service";
import { PERIODS } from "@/lib/reports";
import { requireUser } from "@/lib/session";

/** Rows shown on screen. The CSV holds them all. */
const SHOWN = 20;

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

async function Section({ title, csv, note, children }: {
  title: string;
  csv?: string;
  note?: string;
  children: React.ReactNode;
}) {
  const t = await getTranslations("reports");
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 p-4">
        <CardTitle>{title}</CardTitle>
        {csv && (
          <a href={csv} download className="py-1 text-sm text-primary underline print:hidden">
            {t("csv")}
          </a>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {note && <p className="mb-3 text-sm text-muted-foreground">{note}</p>}
        {children}
      </CardContent>
    </Card>
  );
}

/** A table that scrolls sideways on a phone instead of stretching the page. */
function Table({ head, rows }: { head: string[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border">
            {head.map((label) => (
              <th key={label} className="py-2 pr-3 font-medium">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-border align-top">
              {row.cells.map((cell, index) => (
                <td key={index} className="py-2 pr-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser("reports:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const period = periodSchema.parse((await searchParams).period);
  const [up, repeats, costs, due, departments] = await Promise.all([
    uptimeReport(user, period),
    repeatReport(user),
    costReport(user, period),
    dueReport(user),
    db.department.findMany({
      where: { assets: { some: assetScope(user) } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const csv = (name: string) => `/api/reports/${name}?period=${period}&format=csv`;
  const hours = (value: number | null) => (value === null ? "—" : t("reports.hours", { hours: value }));
  const asset = (row: { id: string; tag: string; name: string; department: string }) => (
    <Link href={`/assets/${row.id}`} className="block text-primary underline">
      {row.name}
      <span className="block text-muted-foreground no-underline">
        {row.tag} · {row.department}
      </span>
    </Link>
  );
  const rest = (total: number) =>
    total > SHOWN && <p className="mt-2 text-sm text-muted-foreground">{t("reports.more", { count: total - SHOWN })}</p>;
  const none = <p className="text-muted-foreground">{t("reports.none")}</p>;
  const down = up.assets.filter((a) => a.downHours > 0);

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.reports")}</h1>

      <form action="/reports" className="flex flex-wrap items-end gap-3 print:hidden">
        <Field label={t("reports.period")}>
          <Select name="period" defaultValue={period}>
            {PERIODS.map((value) => (
              <option key={value} value={value}>
                {t(`reports.periods.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="outline">
          {t("reports.show")}
        </Button>
      </form>

      <div className="grid grid-cols-2 gap-2">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">{t("reports.uptime")}</p>
            <p className="text-3xl font-bold">{percent(up.percent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">{t("reports.mttr")}</p>
            <p className="text-3xl font-bold">{hours(up.mttrHours)}</p>
            <p className="text-sm text-muted-foreground">{t("reports.fixed", { count: up.repaired })}</p>
          </CardContent>
        </Card>
      </div>

      <Section title={t("reports.byDepartment")}>
        <Table
          head={[t("assets.department"), t("reports.uptimeShort"), t("reports.mttr")]}
          rows={up.departments.map((d) => ({
            key: d.department,
            cells: [d.department, percent(d.percent), hours(d.mttrHours)],
          }))}
        />
      </Section>

      <Section title={t("reports.leastUptime")} csv={csv("uptime")}>
        {down.length === 0 ? (
          none
        ) : (
          <Table
            head={[t("reports.equipment"), t("reports.uptimeShort"), t("reports.downTime"), t("reports.mttr")]}
            rows={down.slice(0, SHOWN).map((a) => ({
              key: a.id,
              cells: [asset(a), percent(a.percent), hours(a.downHours), hours(a.mttrHours)],
            }))}
          />
        )}
        {rest(down.length)}
      </Section>

      <Section title={t("reports.repeat")} note={t("reports.repeatNote")} csv={csv("repeat-failures")}>
        {repeats.length === 0 ? (
          none
        ) : (
          <Table
            head={[t("reports.equipment"), t("reports.faults")]}
            rows={repeats.slice(0, SHOWN).map((a) => ({ key: a.id, cells: [asset(a), a.faults] }))}
          />
        )}
        {rest(repeats.length)}
      </Section>

      <Section title={t("reports.cost")} csv={csv("cost")}>
        {costs.length === 0 ? (
          none
        ) : (
          <Table
            head={[t("reports.equipment"), t("reports.inPeriod"), t("reports.allTime")]}
            rows={costs.slice(0, SHOWN).map((a) => ({
              key: a.id,
              cells: [asset(a), formatRupees(a.periodPaise, locale), formatRupees(a.totalPaise, locale)],
            }))}
          />
        )}
        {rest(costs.length)}
      </Section>

      <Section title={t("reports.overdue")} csv={csv("due")}>
        {due.overdue.length === 0 ? (
          none
        ) : (
          <Table
            head={[t("reports.equipment"), t("maintenance.kind"), t("maintenance.nextDueDate")]}
            rows={due.overdue.slice(0, SHOWN).map((s) => ({
              key: `${s.id}-${s.kind}`,
              cells: [asset(s), t(`scheduleKind.${s.kind}`), formatDate(s.due, locale)],
            }))}
          />
        )}
        {rest(due.overdue.length)}
      </Section>

      <Section title={t("reports.replacement")} note={t("reports.replacementNote")} csv={csv("due")}>
        {due.replacement.length === 0 ? (
          none
        ) : (
          <Table
            head={[t("reports.equipment"), t("assets.purchaseDate"), t("reports.why")]}
            rows={due.replacement.slice(0, SHOWN).map((a) => ({
              key: a.id,
              cells: [
                asset(a),
                a.purchaseDate ? formatDate(a.purchaseDate, locale) : "—",
                a.reasons.map((reason) => t(`reports.reason.${reason}`)).join(", "),
              ],
            }))}
          />
        )}
        {rest(due.replacement.length)}
      </Section>

      <Section title={t("auditPack.title")} note={t("auditPack.note")}>
        <div className="flex flex-wrap gap-2">
          {departments.map((d) => (
            <Button key={d.id} asChild size="sm" variant="outline">
              <Link href={`/audit-pack?department=${d.id}`}>{d.name}</Link>
            </Button>
          ))}
        </div>
      </Section>
    </>
  );
}
