"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { saveTicket } from "../actions";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { allowedMoves, canUpdate, type AssetState, type TicketStatus } from "@/lib/tickets";

const conditions = ["IN_SERVICE", "UNDER_REPAIR", "OUT_OF_SERVICE"] as const;

export function TicketForm({
  id,
  status,
  assigneeId,
  downStatus,
  resolvedBefore,
  engineers,
}: {
  id: string;
  status: TicketStatus;
  assigneeId: string | null;
  downStatus: AssetState | null;
  resolvedBefore: boolean;
  engineers: { id: string; name: string }[];
}) {
  const t = useTranslations();
  const targets = [...(canUpdate(status) ? [status] : []), ...allowedMoves(status)];
  const [chosen, setChosen] = useState<TicketStatus>(status);
  // After a move the old choice may no longer be possible.
  const to = targets.includes(chosen) ? chosen : targets[0]!;

  const working = to === "IN_PROGRESS" || to === "WAITING_PARTS";
  const resolving = to === "RESOLVED" && status !== "RESOLVED";
  const assessed = status === "IN_PROGRESS" || status === "WAITING_PARTS";

  return (
    // Keyed by status, so fields start fresh after each move.
    <ActionForm key={status} action={saveTicket} resetOnSuccess className="max-w-md">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={status} />
      <Field label={t("tickets.newStatus")}>
        <Select name="to" value={to} onChange={(event) => setChosen(event.target.value as TicketStatus)}>
          {targets.map((target) => (
            <option key={target} value={target}>
              {target === status
                ? t("tickets.keepStatus", { status: t(`ticketStatus.${target}`) })
                : t(`ticketStatus.${target}`)}
            </option>
          ))}
        </Select>
      </Field>

      {to !== "CLOSED" && (
        <Field label={t("tickets.assignee")}>
          <Select name="assigneeId" defaultValue={assigneeId ?? ""} required={to === "ASSIGNED"}>
            <option value="">{t("tickets.unassigned")}</option>
            {engineers.map((engineer) => (
              <option key={engineer.id} value={engineer.id}>
                {engineer.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {to !== "CLOSED" && !resolving && (
        <Field label={t("tickets.condition")}>
          <Select name="condition" defaultValue={downStatus ?? (assessed ? "IN_SERVICE" : "")} required={working}>
            <option value="">{working ? t("assets.choose") : t("tickets.noChange")}</option>
            {conditions.map((condition) => (
              <option key={condition} value={condition}>
                {t(`tickets.conditions.${condition}`)}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {resolving && !downStatus && !resolvedBefore && (
        <Field label={t("tickets.wasDown")}>
          <Select name="wasDown" defaultValue="" required>
            <option value="" disabled>
              {t("assets.choose")}
            </option>
            <option value="yes">{t("tickets.wasDownYes")}</option>
            <option value="no">{t("tickets.wasDownNo")}</option>
          </Select>
        </Field>
      )}
      {resolving && (
        <Field label={t("tickets.conditionNow")}>
          <Select name="condition" defaultValue="IN_SERVICE">
            {conditions.map((condition) => (
              <option key={condition} value={condition}>
                {t(`tickets.conditions.${condition}`)}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label={resolving ? t("tickets.resolutionNote") : t("tickets.note")}>
        <Input name="note" maxLength={1000} required={resolving} />
      </Field>
      <Button type="submit" className="self-start">
        {t("common.save")}
      </Button>
    </ActionForm>
  );
}
