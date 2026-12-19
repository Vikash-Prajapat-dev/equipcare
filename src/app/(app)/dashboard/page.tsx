import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AssetStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { ticketScope } from "@/lib/ticket-service";
import { isUnresolved, TICKET_STATUSES } from "@/lib/tickets";

export default async function DashboardPage() {
  const user = await requireUser("dashboard:view");
  const t = await getTranslations();

  // A department head sees only their own department.
  const where = user.role === "HOD" ? { departmentId: user.departmentId ?? "none" } : {};
  const groups = await db.asset.groupBy({ by: ["status"], where, _count: true });
  const count = (status: AssetStatus) => groups.find((g) => g.status === status)?._count ?? 0;
  const openTickets = await db.ticket.count({
    where: { ...ticketScope(user), status: { in: TICKET_STATUSES.filter(isUnresolved) } },
  });
  const department = user.departmentId
    ? await db.department.findUnique({ where: { id: user.departmentId }, select: { name: true } })
    : null;

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.hello", { name: user.name })}</h1>
        <p className="text-muted-foreground">
          {t(`roles.${user.role}`)}
          {user.role === "HOD" && department ? ` · ${department.name}` : ""}
        </p>
      </div>
      <Link href="/tickets" className="block">
        <Card className="hover:bg-muted">
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">{t("dashboard.openTickets")}</p>
            <p className="text-3xl font-bold">{openTickets}</p>
          </CardContent>
        </Card>
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>{t("dashboard.equipment")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Object.values(AssetStatus).map((status) => (
              <div key={status}>
                <dt className="text-sm text-muted-foreground">{t(`assetStatus.${status}`)}</dt>
                <dd className="text-3xl font-bold">{count(status)}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
