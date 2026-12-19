import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isDatabaseUp } from "@/lib/health";

export const dynamic = "force-dynamic";

// Placeholder until the landing page arrives in Phase 6.
export default async function HomePage() {
  const app = await getTranslations("app");
  const status = await getTranslations("status");
  const login = await getTranslations("login");
  const databaseUp = await isDatabaseUp();

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">{app("name")}</h1>
        <LanguageToggle />
      </header>
      <p className="text-lg">{app("tagline")}</p>
      <Button asChild>
        <Link href="/login">{login("submit")}</Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>{status("title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            <li className="text-primary">✓ {status("appRunning")}</li>
            <li className={databaseUp ? "text-primary" : "text-destructive"}>
              {databaseUp ? `✓ ${status("databaseOk")}` : `✗ ${status("databaseDown")}`}
            </li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">{status("note")}</p>
        </CardContent>
      </Card>
    </main>
  );
}
