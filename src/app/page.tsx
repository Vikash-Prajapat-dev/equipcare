/** The public front page (SPEC.md section 11). It reads no records. */
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { isDemo } from "@/lib/demo";

/** 13 to 34 percent of mapped equipment dysfunctional (SPEC.md section 1). */
const SOURCE =
  "https://business.medicaldialogues.in/34-percent-medical-equipment-across-country-dysfunctional-health-ministry";

const steps = ["label", "report", "fix", "due"] as const;
const features = ["qr", "tickets", "schedules", "warranty", "reports", "audit", "languages", "offline"] as const;
const audiences = ["hospitals", "nursing", "diagnostics", "engineers"] as const;
const questions = ["free", "excel", "nabh", "nurses"] as const;
/** Invented rows for the picture. */
const overdue = [
  { name: "Ventilator 3", tag: "EQ-000003", days: 12 },
  { name: "Defibrillator 1", tag: "EQ-000049", days: 6 },
  { name: "Infusion Pump 7", tag: "EQ-000037", days: 2 },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  return { title: `EquipCare · ${t("hero")}`, description: t("sub") };
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 py-8">
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function LandingPage() {
  const t = await getTranslations("landing");
  const name = (await getTranslations("app"))("name");
  const login = (await getTranslations("login"))("submit");
  const demoUrl = isDemo() ? "/login" : process.env.DEMO_URL || null;
  const repo = (process.env.REPO_URL || "https://github.com/Vikash-Prajapat-dev/equipcare").replace(/\/+$/, "");
  const qr = await QRCode.toString("EQ-000003", { type: "svg", margin: 1 });

  return (
    <div className="mx-auto flex max-w-4xl flex-col px-4">
      <header className="flex flex-wrap items-center justify-between gap-3 py-3">
        <span className="text-xl font-bold text-primary">{name}</span>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Link href="/login" className="px-2 py-2 text-sm underline">
            {login}
          </Link>
        </div>
      </header>

      <main>
        <div className="grid items-center gap-8 py-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{t("hero")}</h1>
            <p className="text-lg text-muted-foreground">{t("sub")}</p>
            <div className="flex flex-wrap gap-3">
              {demoUrl && (
                <Button asChild className="h-12 text-base">
                  <Link href={demoUrl}>{t("tryDemo")}</Link>
                </Button>
              )}
              <Button asChild variant={demoUrl ? "outline" : "default"} className="h-12 text-base">
                <a href="#install">{t("install")}</a>
              </Button>
            </div>
          </div>

          <figure className="rounded-2xl bg-muted p-4" aria-label={t("picture")} role="img">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-background p-3">
              <svg viewBox="0 0 96 72" className="w-24 shrink-0" aria-hidden="true">
                <rect x="2" y="2" width="92" height="58" rx="6" fill="#111827" />
                <path d="M10 34h18l6-14 10 26 8-18 5 6h29" fill="none" stroke="#2dd4bf" strokeWidth="3" />
                <rect x="38" y="60" width="20" height="10" fill="#9ca3af" />
              </svg>
              <div className="ml-auto flex items-center gap-2 rounded-md border border-border p-1">
                <span className="w-16" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />
                <span className="pr-1 text-xs font-medium">EQ-000003</span>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-border bg-background p-3">
              <p className="mb-1 text-sm font-bold text-destructive">{t("overdueTitle")}</p>
              <ul className="text-sm">
                {overdue.map((row) => (
                  <li key={row.tag} className="flex justify-between gap-3 border-t border-border py-1">
                    <span>{row.name}</span>
                    <span className="text-destructive">{t("daysLate", { days: row.days })}</span>
                  </li>
                ))}
              </ul>
            </div>
          </figure>
        </div>

        <Section title={t("problemTitle")}>
          <p className="text-lg">{t("problem")}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("problemCaveat")}{" "}
            <a href={SOURCE} className="underline" rel="noopener noreferrer" target="_blank">
              {t("source")}
            </a>
          </p>
        </Section>

        <Section title={t("howTitle")}>
          <ol className="grid gap-3 sm:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step} className="rounded-lg border border-border p-3">
                <span className="text-2xl font-bold text-primary">{index + 1}</span>
                <h3 className="font-bold">{t(`steps.${step}.title`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section title={t("featuresTitle")}>
          <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {features.map((feature) => (
              <li key={feature} className="rounded-lg border border-border p-3">
                <h3 className="font-bold text-primary">{t(`features.${feature}.title`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`features.${feature}.text`)}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t("forTitle")}>
          <ul className="flex flex-wrap gap-2">
            {audiences.map((audience) => (
              <li key={audience} className="rounded-full bg-muted px-4 py-2">
                {t(`audiences.${audience}`)}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t("privacyTitle")}>
          <p className="text-lg">{t("privacy")}</p>
        </Section>

        <Section id="install" title={t("installTitle")}>
          <p className="mb-3">{t("installNeed")}</p>
          <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-foreground p-4 text-sm text-background">
            <code>{`git clone ${repo}.git && cd equipcare\ncp .env.example .env\ndocker compose up -d`}</code>
          </pre>
          <p className="mt-3">
            <a href={`${repo}/blob/main/ADMIN_GUIDE.md`} className="text-primary underline">
              {t("guide")}
            </a>
          </p>
        </Section>

        <Section title={t("faqTitle")}>
          <div className="flex flex-col gap-2">
            {questions.map((question) => (
              <details key={question} className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer font-medium">{t(`faq.${question}.q`)}</summary>
                <p className="mt-2 text-muted-foreground">{t(`faq.${question}.a`)}</p>
              </details>
            ))}
          </div>
        </Section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-6 text-sm">
        <a href={repo} className="py-2 underline">
          GitHub
        </a>
        <span>{t("licence")}</span>
        <a href={`${repo}/issues`} className="py-2 underline">
          {t("contact")}
        </a>
      </footer>
    </div>
  );
}
