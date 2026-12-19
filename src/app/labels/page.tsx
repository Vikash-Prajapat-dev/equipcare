/** Printable QR labels: an A4 sheet, or one 50 x 25 mm label per page. */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";
import { PrintButton } from "./print-button";
import { Button } from "@/components/ui/button";
import { assetWhere, filterSchema } from "@/lib/assets";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

const MAX_LABELS = 500;

export default async function LabelsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser("labels:print");
  const t = await getTranslations("labels");
  const raw = await searchParams;
  const parsed = filterSchema.safeParse(raw);
  const filter = parsed.success ? parsed.data : filterSchema.parse({});
  const small = raw.format === "small";
  const tag = typeof raw.tag === "string" ? raw.tag : undefined;

  const where = {
    AND: [
      assetWhere(user, filter),
      // A sheet of everything leaves out equipment that is gone.
      tag ? { tag } : filter.status ? {} : { status: { not: "DECOMMISSIONED" as const } },
    ],
  };
  const [total, assets] = await Promise.all([
    db.asset.count({ where }),
    db.asset.findMany({ where, orderBy: { tag: "asc" }, take: MAX_LABELS, include: { department: true } }),
  ]);

  const base = (process.env.APP_URL || "http://localhost:3007").replace(/\/+$/, "");
  const labels = await Promise.all(
    assets.map(async (asset) => ({
      ...asset,
      svg: await QRCode.toString(`${base}/a/${asset.tag}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
    })),
  );
  const unreachable = /\/\/(localhost|127\.|0\.0\.0\.0)/.test(base);

  const format = (value: "a4" | "small") => {
    const query = new URLSearchParams(Object.entries(raw).filter(([key]) => key !== "format"));
    query.set("format", value);
    return `/labels?${query}`;
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4 print:max-w-none print:gap-0 print:p-0">
      <style>{small ? "@page { size: 50mm 25mm; margin: 0 }" : "@page { size: A4; margin: 10mm }"}</style>
      <div className="flex flex-col gap-3 print:hidden">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex flex-wrap gap-2">
          <PrintButton label={t("print")} />
          <Button asChild variant={small ? "outline" : "default"}>
            <Link href={format("a4")}>{t("a4")}</Link>
          </Button>
          <Button asChild variant={small ? "default" : "outline"}>
            <Link href={format("small")}>{t("small")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/assets">{t("back")}</Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t("address", { url: base })}</p>
        {unreachable && (
          <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">
            {t("localhostWarning")}
          </p>
        )}
        {total > MAX_LABELS && <p className="text-sm text-destructive">{t("capped", { max: MAX_LABELS, total })}</p>}
        {total === 0 && <p>{t("none")}</p>}
      </div>

      <ul className={small ? "flex flex-wrap gap-2 print:block" : "grid grid-cols-[repeat(3,63mm)] gap-[2mm]"}>
        {labels.map((asset) => (
          <li
            key={asset.id}
            className={`flex items-center gap-[1.5mm] overflow-hidden bg-white p-[1.5mm] text-black ${
              small
                ? "h-[25mm] w-[50mm] border border-border print:border-0 print:break-after-page"
                : "h-[36mm] w-[63mm] break-inside-avoid border border-border"
            }`}
          >
            <span
              className={`shrink-0 [&>svg]:h-full [&>svg]:w-full ${small ? "size-[21mm]" : "size-[28mm]"}`}
              dangerouslySetInnerHTML={{ __html: asset.svg }}
            />
            <span className={`min-w-0 leading-tight ${small ? "text-[6.5pt]" : "text-[8pt]"}`}>
              <strong className="block text-[1.25em]">{asset.tag}</strong>
              <span className="line-clamp-2 block">{asset.name}</span>
              <span className="line-clamp-1 block">{asset.department.name}</span>
              <span className="mt-[1mm] line-clamp-2 block font-semibold">{t("scan")}</span>
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
