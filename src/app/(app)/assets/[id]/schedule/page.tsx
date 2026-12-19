/** Adds a schedule to one asset, or edits it when ?id= is given. */
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { saveSchedule } from "@/app/(app)/maintenance/actions";
import { ActionForm } from "@/components/action-form";
import { ScheduleFields } from "@/components/schedule-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { db } from "@/lib/db";
import { dateInput } from "@/lib/format";
import { checklistItems } from "@/lib/maintenance";
import { requireUser } from "@/lib/session";

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ id?: string }>;
}) {
  await requireUser("maintenance:work");
  const t = await getTranslations();
  const asset = await db.asset.findUnique({ where: { id: (await params).id } });
  if (!asset || asset.status === "DECOMMISSIONED") notFound();
  const scheduleId = (await searchParams).id;
  const schedule = scheduleId
    ? await db.schedule.findFirst({ where: { id: scheduleId, assetId: asset.id, active: true } })
    : null;
  if (scheduleId && !schedule) notFound();

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">
          {schedule ? t(`scheduleKind.${schedule.kind}`) : t("maintenance.addSchedule")}
        </h1>
        <p className="text-muted-foreground">
          {asset.name} · {asset.tag}
        </p>
      </div>
      <ActionForm key={schedule?.id ?? "new"} action={saveSchedule} className="max-w-md">
        <input type="hidden" name="assetId" value={asset.id} />
        {schedule && <input type="hidden" name="id" value={schedule.id} />}
        <ScheduleFields
          kind={schedule?.kind}
          value={schedule?.intervalValue}
          unit={schedule?.intervalUnit}
          checklist={schedule ? checklistItems(schedule.checklist) : undefined}
        />
        {schedule ? (
          <Field label={t("maintenance.nextDueDate")}>
            <Input type="date" name="nextDue" required defaultValue={dateInput(schedule.nextDue)} />
          </Field>
        ) : (
          <>
            <Field label={t("maintenance.lastDone")}>
              <Input type="date" name="lastDone" />
            </Field>
            <Field label={t("maintenance.firstDue")}>
              <Input type="date" name="firstDue" />
            </Field>
          </>
        )}
        <Button type="submit" className="self-start">
          {t("common.save")}
        </Button>
      </ActionForm>
    </>
  );
}
