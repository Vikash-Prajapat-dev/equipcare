import { getTranslations } from "next-intl/server";
import { RiskClass, type Category } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { SetupItem } from "@/components/setup-item";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { saveCategory, setArchived } from "../actions";

async function CategoryForm({ category }: { category?: Category }) {
  const t = await getTranslations();
  return (
    <ActionForm action={saveCategory} resetOnSuccess={!category} className="max-w-sm">
      {category && <input type="hidden" name="id" value={category.id} />}
      <Field label={t("common.name")}>
        <Input name="name" defaultValue={category?.name} required maxLength={120} />
      </Field>
      <Field label={t("categories.risk")}>
        <Select name="riskClass" defaultValue={category?.riskClass ?? "MEDIUM"}>
          {Object.values(RiskClass).map((risk) => (
            <option key={risk} value={risk}>
              {t(`risk.${risk}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("categories.pmDays")}>
        <Input name="defaultPmDays" type="number" min={1} max={3650} defaultValue={category?.defaultPmDays ?? ""} />
      </Field>
      <Field label={t("categories.calDays")}>
        <Input name="defaultCalDays" type="number" min={1} max={3650} defaultValue={category?.defaultCalDays ?? ""} />
      </Field>
      <Button type="submit" className="self-start">
        {category ? t("common.save") : t("common.add")}
      </Button>
    </ActionForm>
  );
}

export default async function CategoriesPage() {
  await requireUser("setup:manage");
  const t = await getTranslations();
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.categories")}</h1>
      <CategoryForm />
      <ul className="flex flex-col gap-2">
        {categories.map((category) => (
          <SetupItem
            key={category.id}
            id={category.id}
            entity="category"
            title={category.name}
            detail={t(`risk.${category.riskClass}`)}
            active={category.active}
            archive={setArchived}
          >
            <CategoryForm category={category} />
          </SetupItem>
        ))}
      </ul>
    </>
  );
}
