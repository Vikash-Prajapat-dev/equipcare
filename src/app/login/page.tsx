import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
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
    </main>
  );
}
