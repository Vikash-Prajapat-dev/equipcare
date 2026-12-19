/** Warranty and AMC ending in 30, 60 or 90 days, and those just ended. */
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { findCoverageAlerts } from "@/lib/maintenance";
import { requireUser } from "@/lib/session";

const bands = ["EXPIRED", 30, 60, 90] as const;

export default async function ExpiryPage() {
  const user = await requireUser("maintenance:view");
  const t = await getTranslations();
  const locale = await getLocale();
  const alerts = await findCoverageAlerts(user);

  return (
    <>
      <h1 className="text-2xl font-bold">{t("expiry.title")}</h1>
      {bands.map((band) => {
        const items = alerts.filter((alert) => alert.band === band);
        return (
          <Card key={band}>
            <CardHeader className="p-4">
              <CardTitle className={band === "EXPIRED" || band === 30 ? "text-destructive" : ""}>
                {band === "EXPIRED" ? t("expiry.expired") : t("expiry.within", { days: band })} ({items.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              {items.length === 0 && <p className="text-muted-foreground">{t("maintenance.nothing")}</p>}
              <ul className="flex flex-col gap-2">
                {items.map((alert) => (
                  <li key={`${alert.asset.id}-${alert.cover}`} className="rounded-md border border-border p-2 text-sm">
                    <Link href={`/assets/${alert.asset.id}`} className="font-medium hover:text-primary">
                      {alert.asset.name} · {alert.asset.tag}
                    </Link>
                    <span className="block">
                      {t(`expiry.${alert.cover}`)} · {formatDate(alert.end, locale)}
                    </span>
                    <span className="block text-muted-foreground">
                      {[alert.asset.department.name, alert.asset.vendor?.name, alert.asset.vendor?.phone]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
