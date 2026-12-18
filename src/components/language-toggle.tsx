import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/config";

const names = { en: "English", hi: "हिन्दी" } as const;

export async function LanguageToggle() {
  const current = await getLocale();
  const t = await getTranslations("language");

  return (
    <form action={setLocale} aria-label={t("label")} className="flex gap-2">
      {locales.map((locale) => (
        <Button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          lang={locale}
          size="sm"
          variant={locale === current ? "default" : "outline"}
          aria-pressed={locale === current}
        >
          {names[locale]}
        </Button>
      ))}
    </form>
  );
}
