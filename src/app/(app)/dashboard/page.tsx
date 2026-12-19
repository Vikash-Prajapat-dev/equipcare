import { getTranslations } from "next-intl/server";
import { AssetStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requireUser("dashboard:view");
  const t = await getTranslations();

  // A department head sees only their own department.
  const where = user.role === "HOD" ? { departmentId: user.departmentId ?? "none" } : {};
  const groups = await db.asset.groupBy({ by: ["status"], where, _count: true });
  const count = (status: AssetStatus) => groups.find((g) => g.status === status)?._count ?? 0;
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
