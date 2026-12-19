/** "Per category": the same schedule on every asset of one category. */
import { getTranslations } from "next-intl/server";
import { saveCategorySchedules } from "../actions";
import { ActionForm } from "@/components/action-form";
import { ScheduleFields } from "@/components/schedule-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function CategorySchedulePage() {
  await requireUser("maintenance:work");
  const t = await getTranslations();
  const categories = await db.category.findMany({ where: { active: true }, orderBy: { name: "asc" } });

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{t("maintenance.forCategory")}</h1>
        <p className="text-muted-foreground">{t("maintenance.forCategoryNote")}</p>
      </div>
      <ActionForm action={saveCategorySchedules} className="max-w-md">
        <Field label={t("assets.category")}>
          <Select name="categoryId" required defaultValue="">
            <option value="" disabled>
              {t("assets.choose")}
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.defaultPmDays ? ` · ${t("maintenance.defaultPm", { days: category.defaultPmDays })}` : ""}
                {category.defaultCalDays ? ` · ${t("maintenance.defaultCal", { days: category.defaultCalDays })}` : ""}
              </option>
            ))}
          </Select>
        </Field>
        <ScheduleFields unit="DAYS" />
        <Field label={t("maintenance.firstDue")}>
          <Input type="date" name="firstDue" />
        </Field>
        <Button type="submit" className="self-start">
          {t("common.add")}
        </Button>
      </ActionForm>
    </>
  );
}
