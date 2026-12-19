/**
 * Where a QR label leads. Signed-in staff go to the full asset page; anyone else
 * sees only the name, the location and the report button (SPEC.md section 8).
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { assetScope } from "@/lib/assets";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

export default async function ScanPage({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const user = await getCurrentUser();
  if (user) {
    const own = await db.asset.findFirst({ where: { tag, ...assetScope(user) }, select: { id: true } });
    if (own) redirect(`/assets/${own.id}`);
  }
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
  const t = await getTranslations();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <span className="font-bold text-primary">{t("app.name")}</span>
        <LanguageToggle />
      </header>
      <div>
        <p className="text-sm text-muted-foreground">{asset.tag}</p>
        <h1 className="text-2xl font-bold">{asset.name}</h1>
        <p className="text-muted-foreground">
          {asset.department.name} · {asset.location.name}
        </p>
      </div>
      {asset.status === "DECOMMISSIONED" ? (
        <p>{t("report.decommissioned")}</p>
      ) : (
        <Button asChild className="h-14 text-lg">
          <Link href={`/a/${asset.tag}/report`}>{t("assets.reportFault")}</Link>
        </Button>
      )}
      {!user && (
        <Link href="/login" className="text-sm text-muted-foreground underline">
          {t("report.staffLogin")}
        </Link>
      )}
    </main>
  );
}
