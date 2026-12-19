import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { SetupItem } from "@/components/setup-item";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { saveDepartment, saveLocation, setArchived } from "../actions";

export default async function DepartmentsPage() {
  await requireUser("setup:manage");
  const t = await getTranslations();
  const departments = await db.department.findMany({
    orderBy: { name: "asc" },
    include: { locations: { orderBy: { name: "asc" } } },
  });

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.departments")}</h1>
      <ActionForm action={saveDepartment} resetOnSuccess className="max-w-sm">
        <Field label={t("departments.new")}>
          <Input name="name" required maxLength={120} />
        </Field>
        <Button type="submit" className="self-start">
          {t("common.add")}
        </Button>
      </ActionForm>
      <ul className="flex flex-col gap-2">
        {departments.map((department) => (
          <SetupItem
            key={department.id}
            id={department.id}
            entity="department"
            title={department.name}
            detail={department.locations.filter((l) => l.active).map((l) => l.name).join(", ")}
            active={department.active}
            archive={setArchived}
          >
            <ActionForm action={saveDepartment}>
              <input type="hidden" name="id" value={department.id} />
              <Field label={t("common.name")}>
                <Input name="name" defaultValue={department.name} required maxLength={120} />
              </Field>
              <Button type="submit" size="sm" className="self-start">
                {t("common.save")}
              </Button>
            </ActionForm>
            <h2 className="font-semibold">{t("departments.locations")}</h2>
            <ul className="flex flex-col gap-2">
              {department.locations.map((location) => (
                <SetupItem
                  key={location.id}
                  id={location.id}
                  entity="location"
                  title={location.name}
                  active={location.active}
                  archive={setArchived}
                >
                  <ActionForm action={saveLocation}>
                    <input type="hidden" name="id" value={location.id} />
                    <Field label={t("common.name")}>
                      <Input name="name" defaultValue={location.name} required maxLength={120} />
                    </Field>
                    <Button type="submit" size="sm" className="self-start">
                      {t("common.save")}
                    </Button>
                  </ActionForm>
                </SetupItem>
              ))}
            </ul>
            <ActionForm action={saveLocation} resetOnSuccess>
              <input type="hidden" name="departmentId" value={department.id} />
              <Field label={t("departments.newLocation")}>
                <Input name="name" required maxLength={120} />
              </Field>
              <Button type="submit" size="sm" className="self-start">
                {t("common.add")}
              </Button>
            </ActionForm>
          </SetupItem>
        ))}
      </ul>
    </>
  );
}
