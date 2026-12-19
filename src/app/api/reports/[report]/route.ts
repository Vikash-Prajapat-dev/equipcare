/** GET /api/reports/(uptime | repeat-failures | due | cost), as JSON or ?format=csv. */
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import type { Viewer } from "@/lib/assets";
import { csvResponse, toCsv, type Cell } from "@/lib/csv";
import { costReport, dueReport, periodSchema, repeatReport, uptimeReport } from "@/lib/report-service";
import type { Period } from "@/lib/reports";
import { toCalendarDate } from "@/lib/schedule";

const rupees = (paise: bigint | null) => (paise === null ? null : Number(paise) / 100);
const day = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

interface Report {
  json: object;
  header: string[];
  rows: Cell[][];
}

const reports: Record<string, (user: Viewer, period: Period) => Promise<Report>> = {
  uptime: async (user, period) => {
    const data = await uptimeReport(user, period);
    return {
      json: data,
      header: ["tag", "name", "department", "uptime_percent", "down_hours", "faults_fixed", "mean_hours_to_repair"],
      rows: data.assets.map((a) => [a.tag, a.name, a.department, a.percent, a.downHours, a.repaired, a.mttrHours]),
    };
  },
  "repeat-failures": async (user) => {
    const assets = await repeatReport(user);
    return {
      json: { assets },
      header: ["tag", "name", "department", "faults_in_90_days"],
      rows: assets.map((a) => [a.tag, a.name, a.department, a.faults]),
    };
  },
  cost: async (user, period) => {
    const assets = (await costReport(user, period)).map((a) => ({
      id: a.id,
      tag: a.tag,
      name: a.name,
      department: a.department,
      purchaseRupees: rupees(a.purchasePaise),
      periodRupees: rupees(a.periodPaise)!,
      repairRupees: rupees(a.repairPaise)!,
      totalRupees: rupees(a.totalPaise)!,
    }));
    return {
      json: { assets },
      header: ["tag", "name", "department", "purchase_cost", "cost_in_period", "repair_cost_all_time", "cost_all_time"],
      rows: assets.map((a) => [
        a.tag, a.name, a.department, a.purchaseRupees, a.periodRupees, a.repairRupees, a.totalRupees,
      ]),
    };
  },
  due: async (user) => {
    const data = await dueReport(user);
    const replacement = data.replacement.map(({ purchasePaise, repairPaise, purchaseDate, ...a }) => ({
      ...a,
      purchaseDate: day(purchaseDate),
      purchaseRupees: rupees(purchasePaise),
      repairRupees: rupees(repairPaise)!,
    }));
    const overdue = data.overdue.map((s) => ({ ...s, due: day(s.due)! }));
    return {
      json: { overdue, replacement },
      header: ["list", "tag", "name", "department", "detail", "date"],
      rows: [
        ...overdue.map((s) => [`overdue_${s.kind.toLowerCase()}`, s.tag, s.name, s.department, "", s.due]),
        ...replacement.map((a) => ["replacement", a.tag, a.name, a.department, a.reasons.join(" "), a.purchaseDate]),
      ],
    };
  },
};

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  return withUser(request, "reports:view", async (user) => {
    const name = (await params).report;
    const build = Object.hasOwn(reports, name) ? reports[name] : undefined;
    if (!build) return apiError(404, "NOT_FOUND", "No such report");
    const query = new URL(request.url).searchParams;
    const report = await build(user, periodSchema.parse(query.get("period")));
    if (query.get("format") !== "csv") return NextResponse.json(report.json);
    const date = toCalendarDate(new Date()).toISOString().slice(0, 10);
    return csvResponse(`equipcare-${name}-${date}.csv`, toCsv(report.header, report.rows));
  });
}
