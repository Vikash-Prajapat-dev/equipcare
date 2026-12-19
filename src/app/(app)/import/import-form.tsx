"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ImportReport } from "@/lib/import/run";

export function ImportForm() {
  const t = useTranslations();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(commit: boolean) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("commit", String(commit));
    body.set("createMissing", String(createMissing));
    try {
      const response = await fetch("/api/assets/import", { method: "POST", body });
      const json = await response.json();
      setReport(json.report ?? null);
      if (!json.report) {
        setError(json.error?.code === "FILE_TOO_LARGE" ? "file_too_large" : "import_failed");
      }
      if (json.report?.committed) router.refresh();
    } catch {
      // Also covers a file that changed on disk after it was chosen.
      setReport(null);
      setError("import_failed");
    } finally {
      setBusy(false);
    }
  }

  const reset = () => {
    setReport(null);
    setError(null);
  };
  const ready = report && !report.committed && report.problemCount === 0 && report.rows > 0;
  const created = report
    ? (
        [
          ["departments", report.toCreate.departments],
          ["locations", report.toCreate.locations.map((l) => `${l.department}: ${l.name}`)],
          ["categories", report.toCreate.categories],
          ["vendors", report.toCreate.vendors],
        ] as const
      ).filter(([, names]) => names.length > 0)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label={t("import.file")}
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          reset();
        }}
      />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={createMissing}
          onChange={(event) => {
            setCreateMissing(event.target.checked);
            reset();
          }}
        />
        {t("import.createMissing")}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!file || busy} onClick={() => send(false)}>
          {t("import.check")}
        </Button>
        {ready && (
          <Button type="button" disabled={busy} onClick={() => send(true)}>
            {t("import.commit", { count: report.rows })}
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}

      {report && (
        <section aria-live="polite" className="flex flex-col gap-3">
          {report.committed ? (
            <p className="font-medium text-primary">{t("import.done", { count: report.rows })}</p>
          ) : report.problemCount > 0 ? (
            <>
              <p className="font-medium text-destructive">{t("import.problems", { count: report.problemCount })}</p>
              <ul className="list-disc pl-5 text-sm">
                {report.problems.map((problem, i) => (
                  <li key={i}>
                    {problem.line ? `${t("import.line", { line: problem.line })}: ` : ""}
                    {problem.column ? `${problem.column} – ` : ""}
                    {t(`import.codes.${problem.code}`)}
                    {problem.value ? ` (${problem.value})` : ""}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="font-medium text-primary">{t("import.ready", { count: report.rows })}</p>
          )}
          {!report.committed && created.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">{t("import.willCreate")}</p>
              {created.map(([kind, names]) => (
                <p key={kind}>
                  {t(`import.kinds.${kind}`)}: {names.join(", ")}
                </p>
              ))}
            </div>
          )}
          {!report.committed && report.withoutSerial > 0 && (
            <p className="text-sm">{t("import.withoutSerial", { count: report.withoutSerial })}</p>
          )}
        </section>
      )}
    </div>
  );
}
