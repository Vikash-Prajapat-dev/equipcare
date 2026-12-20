"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/components/use-hydrated";
import { Field, Input } from "@/components/ui/field";

const errorKeys = [
  "notes_required",
  "future_date",
  "date_required",
  "checklist_changed",
  "decommissioned",
  "bad_report",
  "photo_too_large",
  "not_found",
];

const emptyPart = { name: "", qty: "1", cost: "" };

export function WorkForm({
  assetId,
  scheduleId,
  ticketId,
  steps,
  today,
  files,
}: {
  assetId: string;
  scheduleId?: string;
  ticketId?: string;
  steps: string[];
  today: string;
  /** False in the public demo, which stores no files. */
  files: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [results, setResults] = useState<(boolean | null)[]>(steps.map(() => null));
  const [parts, setParts] = useState<(typeof emptyPart)[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();

  const setPart = (index: number, change: Partial<typeof emptyPart>) =>
    setParts(parts.map((part, i) => (i === index ? { ...part, ...change } : part)));
  const failed = results.includes(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = new FormData();
    body.set(
      "data",
      JSON.stringify({
        assetId,
        scheduleId,
        ticketId,
        doneDate: form.get("doneDate"),
        results,
        notes: form.get("notes"),
        serviceCost: form.get("serviceCost"),
        parts,
        confirmed: form.get("confirmed") === "on",
      }),
    );
    const report = form.get("report");
    if (report instanceof File && report.size > 0) body.set("report", report);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/work-orders", { method: "POST", body });
      if (response.ok) {
        router.push(`/assets/${assetId}`);
        router.refresh();
        return; // stays busy, so a second tap cannot file it twice
      }
      const code = String((await response.json()).error.code).toLowerCase();
      setError(errorKeys.includes(code) ? code : "invalid");
    } catch {
      setError("network");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="flex max-w-md flex-col gap-4">
      <fieldset disabled={!ready} className="contents">
      <Field label={t("work.date")}>
        <Input type="date" name="doneDate" required max={today} defaultValue={today} />
      </Field>

      {steps.map((step, index) => (
        <fieldset key={index} className="rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-medium">{step}</legend>
          <div className="flex gap-6">
            {([true, false] as const).map((ok) => (
              <label key={String(ok)} className="flex h-11 items-center gap-2">
                <input
                  type="radio"
                  name={`step-${index}`}
                  required
                  checked={results[index] === ok}
                  onChange={() => setResults(results.map((value, i) => (i === index ? ok : value)))}
                />
                {t(ok ? "work.ok" : "work.notOk")}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <Field label={scheduleId && !failed ? t("work.notes") : t("work.notesRequired")}>
        <textarea
          name="notes"
          rows={3}
          maxLength={2000}
          required={!scheduleId || failed}
          className="w-full rounded-md border border-border bg-background p-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
        />
      </Field>

      <Field label={t("work.serviceCost")}>
        <Input name="serviceCost" inputMode="decimal" />
      </Field>

      {parts.map((part, index) => (
        <fieldset key={index} className="flex flex-col gap-2 rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-medium">{t("work.part", { number: index + 1 })}</legend>
          <Field label={t("common.name")}>
            <Input value={part.name} required maxLength={120} onChange={(e) => setPart(index, { name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("work.qty")}>
              <Input type="number" min={1} required value={part.qty} onChange={(e) => setPart(index, { qty: e.target.value })} />
            </Field>
            <Field label={t("work.partCost")}>
              <Input inputMode="decimal" value={part.cost} onChange={(e) => setPart(index, { cost: e.target.value })} />
            </Field>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setParts(parts.filter((_, i) => i !== index))}
          >
            {t("work.removePart")}
          </Button>
        </fieldset>
      ))}
      {parts.length < 20 && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setParts([...parts, emptyPart])}>
          {t("work.addPart")}
        </Button>
      )}

      {files && (
        <Field label={t("work.report")}>
          <Input type="file" name="report" accept="application/pdf,image/jpeg,image/png,image/webp" className="py-2" />
        </Field>
      )}

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="confirmed" required className="mt-1 size-4" />
        {t("work.signOff")}
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}
      <Button type="submit" disabled={busy} className="self-start">
        {t("common.save")}
      </Button>
      </fieldset>
    </form>
  );
}
