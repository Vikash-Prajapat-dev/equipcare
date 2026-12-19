import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AssetForm } from "@/components/asset-form";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function EditAssetPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("assets:edit");
  const t = await getTranslations("assets");
  const asset = await db.asset.findUnique({ where: { id: (await params).id } });
  if (!asset) notFound();

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{t("edit")}</h1>
        <p className="text-muted-foreground">{asset.tag}</p>
      </div>
      <AssetForm user={user} asset={asset} />
    </>
  );
}
