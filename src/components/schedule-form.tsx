import { getTranslations } from "next-intl/server";
import { IntervalUnit, ScheduleKind } from "@prisma/client";
import { Field, Input, Select } from "@/components/ui/field";

/** The fields a schedule shares, whether for one asset or a whole category. */
export async function ScheduleFields({
  value,
  unit = "MONTHS",
  checklist,
  kind,
}: {
  value?: number;
  unit?: IntervalUnit;
  checklist?: string[];
  /** Set when editing: the kind of a schedule does not change. */
  kind?: ScheduleKind;
}) {
  const t = await getTranslations();

  return (
    <>
      {!kind && (
        <Field label={t("maintenance.kind")}>
          <Select name="kind" defaultValue="PM">
            {Object.values(ScheduleKind).map((option) => (
              <option key={option} value={option}>
                {t(`scheduleKind.${option}`)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("maintenance.every")}>
          <Input type="number" name="intervalValue" min={1} max={3650} required defaultValue={value} />
        </Field>
        <Field label={t("maintenance.unit")}>
          <Select name="intervalUnit" defaultValue={unit}>
            {Object.values(IntervalUnit).map((option) => (
              <option key={option} value={option}>
                {t(`maintenance.units.${option}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t("maintenance.checklist")}>
        <textarea
          name="checklist"
          rows={5}
          defaultValue={checklist?.join("\n")}
          className="w-full rounded-md border border-border bg-background p-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
        />
      </Field>
    </>
  );
}
