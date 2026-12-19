/** Public fault form. It shows only the name and location (SPEC.md section 8). */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ReportForm } from "./report-form";
import { LanguageToggle } from "@/components/language-toggle";
import { isDemo } from "@/lib/demo";
import { db } from "@/lib/db";

export default async function ReportPage({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const asset = await db.asset.findUnique({
    where: { tag },
    select: {
      tag: true,
      name: true,
      status: true,
      department: { select: { name: true } },
      location: { select: { name: true } },
    },
  });
  if (!asset) notFound();
  if (asset.status === "DECOMMISSIONED") redirect(`/a/${asset.tag}`);
  const t = await getTranslations();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <Link href={`/a/${asset.tag}`} className="py-2 text-sm underline">
          ← {t("report.back")}
        </Link>
        <LanguageToggle />
      </header>
      <div>
        <h1 className="text-2xl font-bold">{t("assets.reportFault")}</h1>
        <p className="font-medium">{asset.name}</p>
        <p className="text-sm text-muted-foreground">
          {asset.tag} · {asset.department.name} · {asset.location.name}
        </p>
      </div>
      <ReportForm tag={asset.tag} demo={isDemo()} />
    </main>
  );
}
