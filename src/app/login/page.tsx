import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { demoLogins, isDemo } from "@/lib/demo";
import { getCurrentUser } from "@/lib/session";
import { logIn } from "./actions";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const t = await getTranslations();

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">{t("app.name")}</h1>
        <LanguageToggle />
      </header>
      <Card>
        <CardContent className="pt-6">
          <ActionForm action={logIn}>
            <Field label={t("common.phone")}>
              <Input name="phone" type="tel" inputMode="tel" autoComplete="username" required />
            </Field>
            <Field label={t("common.password")}>
              <Input name="password" type="password" autoComplete="current-password" required />
            </Field>
            <Button type="submit">{t("login.submit")}</Button>
          </ActionForm>
        </CardContent>
      </Card>
      <Link href="/scan" className="py-2 text-center text-sm underline">
        {t("scan.title")}
      </Link>
      {isDemo() && process.env.SEED_PASSWORD && (
        <div className="rounded-lg border border-border p-3 text-sm">
          <p className="font-medium">{t("demo.logins")}</p>
          <ul className="mt-1">
            {demoLogins.map(({ phone, role }) => (
              <li key={phone}>
                {t(`roles.${role}`)}: <code>{phone}</code>
              </li>
            ))}
          </ul>
          <p className="mt-1">
            {t("common.password")}: <code>{process.env.SEED_PASSWORD}</code>
          </p>
        </div>
      )}
    </main>
  );
}
