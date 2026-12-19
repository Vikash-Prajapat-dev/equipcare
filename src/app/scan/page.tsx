/** Scan a QR label with the phone's camera. It reads no records, so it needs no login. */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Scanner } from "./scanner";
import { LanguageToggle } from "@/components/language-toggle";
import { getCurrentUser } from "@/lib/session";

export default async function ScanLabelPage() {
  const user = await getCurrentUser();
  const t = await getTranslations();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <Link href={user ? "/dashboard" : "/"} className="py-2 font-bold text-primary">
          ← {t("app.name")}
        </Link>
        <LanguageToggle />
      </header>
      <div>
        <h1 className="text-2xl font-bold">{t("scan.title")}</h1>
        <p className="text-muted-foreground">{t("scan.intro")}</p>
      </div>
      <Scanner />
    </main>
  );
}
