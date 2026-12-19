/** The audit log: who changed what, and when. Read only. */
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/lib/session";

const PER_PAGE = 50;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(value)))
  .optional()
  .catch(undefined);

const querySchema = z.object({
  action: z.string().max(60).optional().catch(undefined),
  from: day,
  to: day,
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

/** A day in India, as instants. */
const start = (value: string) => new Date(`${value}T00:00:00+05:30`);
const end = (value: string) => new Date(`${value}T23:59:59.999+05:30`);

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser("audit:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const query = querySchema.parse(await searchParams);

  const where = {
    action: query.action || undefined,
    at: { gte: query.from ? start(query.from) : undefined, lte: query.to ? end(query.to) : undefined },
  };
  const [total, entries, actions] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: [{ at: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { actor: { select: { name: true } } },
    }),
    db.auditLog.findMany({ distinct: ["action"], orderBy: { action: "asc" }, select: { action: true } }),
  ]);

  // Show tags and ticket numbers rather than ids.
  const ids = (entity: string) => entries.filter((e) => e.entity === entity).map((e) => e.entityId);
  const [assets, tickets] = await Promise.all([
    db.asset.findMany({ where: { id: { in: ids("asset") } }, select: { id: true, tag: true } }),
    db.ticket.findMany({ where: { id: { in: ids("ticket") } }, select: { id: true, number: true } }),
  ]);
  const links = new Map<string, { href: string; label: string }>([
    ...assets.map((a) => [a.id, { href: `/assets/${a.id}`, label: a.tag }] as const),
    ...tickets.map((x) => [x.id, { href: `/tickets/${x.id}`, label: `#${x.number}` }] as const),
  ]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const pageLink = (page: number) => {
    const params = new URLSearchParams({ page: String(page) });
    for (const key of ["action", "from", "to"] as const) if (query[key]) params.set(key, query[key]);
    return `/audit?${params}`;
  };

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.audit")}</h1>
      <form action="/audit" className="grid gap-3 sm:grid-cols-4">
        <Field label={t("audit.action")}>
          <Select name="action" defaultValue={query.action ?? ""}>
            <option value="">{t("assets.all")}</option>
            {actions.map(({ action }) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("audit.from")}>
          <Input type="date" name="from" defaultValue={query.from} />
        </Field>
        <Field label={t("audit.to")}>
          <Input type="date" name="to" defaultValue={query.to} />
        </Field>
        <Button type="submit" variant="outline" className="self-end">
          {t("assets.filter")}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">{t("audit.count", { count: total })}</p>
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => {
          const link = links.get(entry.entityId);
          const meta = JSON.stringify(entry.meta);
          return (
            <li key={entry.id} className="rounded-md border border-border p-2 text-sm">
              <span className="font-medium">{entry.action}</span>{" "}
              {link ? (
                <Link href={link.href} className="text-primary underline">
                  {link.label}
                </Link>
              ) : (
                <span className="break-all text-muted-foreground">
                  {entry.entity} {entry.entityId}
                </span>
              )}
              <span className="block text-muted-foreground">
                {formatDateTime(entry.at, locale)} · {entry.actor?.name ?? t("audit.noLogin")}
                {entry.ip ? ` · ${entry.ip}` : ""}
              </span>
              {meta !== "{}" && <code className="block break-all text-xs">{meta}</code>}
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3 text-sm">
          {query.page > 1 ? <Link href={pageLink(query.page - 1)}>← {t("assets.previous")}</Link> : <span />}
          <span>{t("assets.page", { page: query.page, pages })}</span>
          {query.page < pages ? <Link href={pageLink(query.page + 1)}>{t("assets.next")} →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
