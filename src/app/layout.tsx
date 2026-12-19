import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
// Fonts are bundled, so screens look right on a LAN with no internet.
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";
import { isDemo } from "@/lib/demo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("name"), description: t("tagline") };
}

export const viewport: Viewport = { themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const demo = isDemo() ? await getTranslations("demo") : null;

  return (
    <html lang={await getLocale()}>
      <body className="min-h-screen antialiased">
        {demo && (
          <p className="bg-foreground px-4 py-1 text-center text-sm text-background print:hidden">{demo("banner")}</p>
        )}
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
