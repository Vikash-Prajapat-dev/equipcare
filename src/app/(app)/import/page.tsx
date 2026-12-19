import { getTranslations } from "next-intl/server";
import { columns, requiredColumns } from "@/lib/import/parse";
import { requireUser } from "@/lib/session";
import { ImportForm } from "./import-form";

export default async function ImportPage() {
  await requireUser("assets:import");
  const t = await getTranslations("import");

  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p>{t("intro")}</p>
      <p className="text-sm text-muted-foreground">
        {t("columns")}: {columns.join(", ")}
        <br />
        {t("required")}: {requiredColumns.join(", ")}
      </p>
      {/* A file download, not a page, so a plain link. */}
      <a href="/api/assets/import/template" className="text-primary underline">
        {t("template")}
      </a>
      <ImportForm />
    </>
  );
}
