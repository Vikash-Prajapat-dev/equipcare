/** The whole register, in the same columns as the import file. */
import { withUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { csvResponse, toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { columns, type Column } from "@/lib/import/parse";
import { clientIp } from "@/lib/request";
import { toCalendarDate } from "@/lib/schedule";

const day = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";

export async function GET(request: Request) {
  return withUser(request, "export:data", async (user) => {
    const assets = await db.asset.findMany({
      orderBy: { tag: "asc" },
      include: { category: true, department: true, location: true, vendor: true },
    });
    const rows = assets.map((a) => {
      const row: Record<Column, string> = {
        tag: a.tag,
        name: a.name,
        make: a.make,
        model: a.model,
        serial: a.serial,
        category: a.category.name,
        department: a.department.name,
        location: a.location.name,
        vendor: a.vendor?.name ?? "",
        purchase_date: day(a.purchaseDate),
        cost: a.costPaise === null ? "" : `${a.costPaise / 100n}.${String(a.costPaise % 100n).padStart(2, "0")}`,
        warranty_end: day(a.warrantyEnd),
        amc_end: day(a.amcEnd),
        risk_class: a.riskClass,
        status: a.status,
      };
      return columns.map((column) => row[column]);
    });
    await audit(db, {
      actorUserId: user.id,
      action: "export.assets",
      entity: "asset",
      entityId: "all",
      ip: clientIp(request.headers),
      meta: { rows: rows.length },
    });
    const date = day(toCalendarDate(new Date()));
    return csvResponse(`equipcare-assets-${date}.csv`, toCsv(columns, rows));
  });
}
