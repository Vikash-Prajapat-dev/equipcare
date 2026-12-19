import { getTranslations } from "next-intl/server";
import { AssetForm } from "@/components/asset-form";
import { requireUser } from "@/lib/session";

export default async function NewAssetPage() {
  const user = await requireUser("assets:edit");
  const t = await getTranslations("assets");

  return (
    <>
      <h1 className="text-2xl font-bold">{t("add")}</h1>
      <AssetForm user={user} />
    </>
  );
}
