import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AssetStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { assetScope, assetWhere, filterSchema, PAGE_SIZE } from "@/lib/assets";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export default async function AssetsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser("assets:view");
  const t = await getTranslations();
  const raw = await searchParams;
  const parsed = filterSchema.safeParse(raw);
  const filter = parsed.success ? parsed.data : filterSchema.parse({});

  const where = assetWhere(user, filter);
  const inScope = user.role === "HOD" ? { assets: { some: assetScope(user) } } : {};
  const [total, assets, departments, categories] = await Promise.all([
    db.asset.count({ where }),
    db.asset.findMany({
      where,
      orderBy: { tag: "asc" },
      skip: (filter.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { department: true, location: true },
    }),
    db.department.findMany({ where: inScope, orderBy: { name: "asc" } }),
    db.category.findMany({ where: inScope, orderBy: { name: "asc" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const query = new URLSearchParams(
    Object.entries({
      q: filter.q,
      departmentId: filter.departmentId,
      categoryId: filter.categoryId,
      status: filter.status,
    }).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
  const pageLink = (page: number) => `/assets?${query}&page=${page}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("nav.assets")}</h1>
        <div className="flex gap-2">
          {can(user.role, "assets:edit") && (
            <Button asChild size="sm">
              <Link href="/assets/new">{t("assets.add")}</Link>
            </Button>
          )}
          {can(user.role, "labels:print") && total > 0 && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/labels?${query}`}>{t("assets.printLabels")}</Link>
            </Button>
          )}
          {can(user.role, "export:data") && (
            <Button asChild size="sm" variant="outline">
              <a href="/api/export/assets.csv" download>
                {t("assets.exportCsv")}
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* A plain GET form, so a filtered list can be bookmarked and printed. */}
      <form className="grid gap-3 sm:grid-cols-4" action="/assets">
        <Field label={t("assets.search")}>
          <Input type="search" name="q" defaultValue={filter.q} maxLength={120} />
        </Field>
        <Field label={t("assets.department")}>
          <Select name="departmentId" defaultValue={filter.departmentId ?? ""}>
            <option value="">{t("assets.all")}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("assets.category")}>
          <Select name="categoryId" defaultValue={filter.categoryId ?? ""}>
            <option value="">{t("assets.all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("assets.status")}>
          <Select name="status" defaultValue={filter.status ?? ""}>
            <option value="">{t("assets.all")}</option>
            {Object.values(AssetStatus).map((status) => (
              <option key={status} value={status}>
                {t(`assetStatus.${status}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="outline" className="self-end">
          {t("assets.filter")}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">{t("assets.count", { count: total })}</p>
      <ul className="flex flex-col gap-2">
        {assets.map((asset) => (
          <li key={asset.id}>
            <Link href={`/assets/${asset.id}`} className="block rounded-lg border border-border p-3 hover:bg-muted">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{asset.name}</span>
                <span className={asset.status === "IN_SERVICE" ? "text-sm text-primary" : "text-sm text-destructive"}>
                  {t(`assetStatus.${asset.status}`)}
                </span>
              </span>
              <span className="block text-sm text-muted-foreground">
                {asset.tag} · {asset.department.name} · {asset.location.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3 text-sm">
          {filter.page > 1 ? <Link href={pageLink(filter.page - 1)}>← {t("assets.previous")}</Link> : <span />}
          <span>{t("assets.page", { page: filter.page, pages })}</span>
          {filter.page < pages ? <Link href={pageLink(filter.page + 1)}>{t("assets.next")} →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
