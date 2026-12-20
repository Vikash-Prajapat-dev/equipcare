"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/components/use-hydrated";
import { Field, Input } from "@/components/ui/field";

const common = ["power", "alarm", "screen", "readings", "noise", "damaged"] as const;
const urgencies = ["LOW", "NORMAL", "HIGH", "CRITICAL"] as const;

const errorKeys: Record<string, string> = {
  REPORT_LIMIT: "report_limit",
  BAD_PHOTO: "bad_photo",
  PHOTO_TOO_LARGE: "photo_too_large",
};

export function ReportForm({ tag, demo }: { tag: string; demo: boolean }) {
  const t = useTranslations();
  const [problem, setProblem] = useState("");
  const [ticket, setTicket] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/public/assets/${tag}/faults`, { method: "POST", body });
      const answer = await response.json();
      if (response.ok) setTicket(answer.ticket.number);
      else setError(errorKeys[answer.error.code] ?? "invalid");
    } catch {
      setError("network");
    } finally {
      setBusy(false);
    }
  }

  if (ticket !== null) {
    return (
      <div role="status" className="rounded-lg border border-primary p-4">
        <p className="text-xl font-bold text-primary">{t("report.done", { number: ticket })}</p>
        <p className="mt-2">{t("report.doneHint")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      <fieldset disabled={!ready} className="contents">
      {/* One tap fills in the usual problems, so reporting takes seconds. */}
      <div className="flex flex-wrap gap-2">
        {common.map((key) => (
          <Button key={key} type="button" variant="outline" size="sm" onClick={() => setProblem(t(`report.common.${key}`))}>
            {t(`report.common.${key}`)}
          </Button>
        ))}
      </div>
      <Field label={t("report.problem")}>
        <textarea
          name="problem"
          required
          minLength={3}
          maxLength={1000}
          rows={3}
          value={problem}
          onChange={(event) => setProblem(event.target.value)}
          className="w-full rounded-md border border-border bg-background p-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
        />
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("report.urgency")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {urgencies.map((urgency) => (
            <label
              key={urgency}
              className="flex h-11 items-center gap-2 rounded-md border border-border px-3 has-checked:border-primary has-checked:bg-muted"
            >
              <input type="radio" name="urgency" value={urgency} defaultChecked={urgency === "NORMAL"} />
              {t(`urgency.${urgency}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {demo ? (
        <p className="text-sm font-medium text-destructive">{t("demo.noRealData")}</p>
      ) : (
        <Field label={t("report.photo")}>
          <Input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="py-2" />
        </Field>
      )}
      <Field label={t("report.name")}>
        <Input name="reporterName" maxLength={80} autoComplete="name" />
      </Field>
      <Field label={t("report.phone")}>
        <Input name="reporterPhone" type="tel" pattern="[0-9+\- ]{7,20}" autoComplete="tel" />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}
      <Button type="submit" disabled={busy} className="h-14 text-lg">
        {busy ? t("report.sending") : t("report.send")}
      </Button>
      </fieldset>
    </form>
  );
}
