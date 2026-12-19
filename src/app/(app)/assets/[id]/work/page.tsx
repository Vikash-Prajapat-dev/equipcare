/** The work order form. ?schedule= logs maintenance or calibration, otherwise it is a repair. */
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { WorkForm } from "./work-form";
import { isDemo } from "@/lib/demo";
import { db } from "@/lib/db";
import { dateInput } from "@/lib/format";
import { checklistItems } from "@/lib/maintenance";
import { toCalendarDate } from "@/lib/schedule";
import { requireUser } from "@/lib/session";

export default async function WorkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ schedule?: string; ticket?: string }>;
}) {
  await requireUser("maintenance:work");
  const t = await getTranslations();
  const asset = await db.asset.findUnique({ where: { id: (await params).id } });
  if (!asset || asset.status === "DECOMMISSIONED") notFound();
  const query = await searchParams;
  const schedule = query.schedule
    ? await db.schedule.findFirst({ where: { id: query.schedule, assetId: asset.id, active: true } })
    : null;
  const ticket = query.ticket
    ? await db.ticket.findFirst({ where: { id: query.ticket, assetId: asset.id } })
    : null;
  if ((query.schedule && !schedule) || (query.ticket && !ticket)) notFound();

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">
          {t("work.log", { kind: t(`workKind.${schedule?.kind ?? "REPAIR"}`) })}
        </h1>
        <p className="text-muted-foreground">
          {asset.name} · {asset.tag}
          {ticket ? ` · #${ticket.number}` : ""}
        </p>
      </div>
      <WorkForm
        assetId={asset.id}
        scheduleId={schedule?.id}
        ticketId={ticket?.id}
        steps={schedule ? checklistItems(schedule.checklist) : []}
        today={dateInput(toCalendarDate(new Date()))}
        files={!isDemo()}
      />
    </>
  );
}
