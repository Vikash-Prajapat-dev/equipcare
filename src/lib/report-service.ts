/** Reads what the reports need. Every query is limited to what the viewer may see. */
import { z } from "zod";
import { assetScope, type Viewer } from "@/lib/assets";
import { db } from "@/lib/db";
import { findSchedules } from "@/lib/maintenance";
import {
  combineUptime,
  meanTimeToRepair,
  PERIODS,
  REPEAT_DAYS,
  repeatFailures,
  replacementReasons,
  reportWindow,
  type Period,
} from "@/lib/reports";
import { addDays, toCalendarDate } from "@/lib/schedule";
import { uptime } from "@/lib/uptime";

export const periodSchema = z.enum(PERIODS).catch("30d");

const assetSelect = { id: true, tag: true, name: true, department: { select: { id: true, name: true } } } as const;

const hours = (ms: number) => Math.round(ms / 360_000) / 10;

export async function uptimeReport(user: Viewer, period: Period, now = new Date()) {
  const window = reportWindow(period, now);
  const assets = await db.asset.findMany({
    where: assetScope(user),
    orderBy: { tag: "asc" },
    select: {
      ...assetSelect,
      createdAt: true,
      statusPeriods: { where: { OR: [{ toAt: null }, { toAt: { gt: window.from } }] } },
      tickets: {
        where: { resolvedAt: { gte: window.from, lte: window.to } },
        select: { openedAt: true, resolvedAt: true },
      },
    },
  });

  const measured = assets
    .map((asset) => ({ asset, result: uptime(asset.statusPeriods, window, asset.createdAt) }))
    // Equipment decommissioned before the period has nothing to measure.
    .filter(({ result }) => result.percent !== null);

  const departments = [...Map.groupBy(measured, ({ asset }) => asset.department.id).values()]
    .map((group) => {
      const repair = meanTimeToRepair(group.flatMap(({ asset }) => asset.tickets));
      return {
        department: group[0]!.asset.department.name,
        assets: group.length,
        percent: combineUptime(group.map(({ result }) => result)),
        repaired: repair.count,
        mttrHours: repair.ms === null ? null : hours(repair.ms),
      };
    })
    .sort((a, b) => a.department.localeCompare(b.department));

  const overall = meanTimeToRepair(measured.flatMap(({ asset }) => asset.tickets));
  return {
    from: window.from,
    to: window.to,
    percent: combineUptime(measured.map(({ result }) => result)),
    repaired: overall.count,
    mttrHours: overall.ms === null ? null : hours(overall.ms),
    departments,
    // Worst first, so the equipment that needs attention is at the top.
    assets: measured
      .map(({ asset, result }) => {
        const repair = meanTimeToRepair(asset.tickets);
        return {
          id: asset.id,
          tag: asset.tag,
          name: asset.name,
          department: asset.department.name,
          percent: result.percent!,
          downHours: hours(result.downMs),
          repaired: repair.count,
          mttrHours: repair.ms === null ? null : hours(repair.ms),
        };
      })
      .sort((a, b) => a.percent - b.percent || b.downHours - a.downHours || a.tag.localeCompare(b.tag)),
  };
}

export async function repeatReport(user: Viewer, now = new Date()) {
  const faults = await db.ticket.findMany({
    where: { openedAt: { gte: addDays(now, -REPEAT_DAYS) }, asset: assetScope(user) },
    select: { assetId: true, openedAt: true },
  });
  const repeats = repeatFailures(faults, now);
  const assets = await db.asset.findMany({
    where: { id: { in: repeats.map((r) => r.assetId) } },
    select: assetSelect,
  });
  const byId = new Map(assets.map((a) => [a.id, a]));
  return repeats.map(({ assetId, count }) => {
    const asset = byId.get(assetId)!;
    return { id: asset.id, tag: asset.tag, name: asset.name, department: asset.department.name, faults: count };
  });
}

/** Money is returned in paise. `period*` covers the chosen period, `total*` all time. */
export async function costReport(user: Viewer, period: Period, now = new Date()) {
  const window = reportWindow(period, now);
  const assets = await db.asset.findMany({
    where: { ...assetScope(user), workOrders: { some: {} } },
    select: {
      ...assetSelect,
      costPaise: true,
      workOrders: { select: { kind: true, costPaise: true, doneAt: true } },
    },
  });
  const sum = (orders: { costPaise: bigint }[]) => orders.reduce((total, o) => total + o.costPaise, 0n);
  return assets
    .map((asset) => ({
      id: asset.id,
      tag: asset.tag,
      name: asset.name,
      department: asset.department.name,
      purchasePaise: asset.costPaise,
      periodPaise: sum(asset.workOrders.filter((o) => o.doneAt >= window.from && o.doneAt <= window.to)),
      repairPaise: sum(asset.workOrders.filter((o) => o.kind === "REPAIR")),
      totalPaise: sum(asset.workOrders),
    }))
    .filter((row) => row.totalPaise > 0n)
    .sort((a, b) => Number(b.totalPaise - a.totalPaise) || a.tag.localeCompare(b.tag));
}

/** Overdue maintenance and calibration, and equipment worth replacing. */
export async function dueReport(user: Viewer, now = new Date()) {
  const today = toCalendarDate(now);
  const [late, assets] = await Promise.all([
    findSchedules(user, { lt: today }),
    db.asset.findMany({
      where: { ...assetScope(user), status: { not: "DECOMMISSIONED" } },
      orderBy: { tag: "asc" },
      select: {
        ...assetSelect,
        purchaseDate: true,
        costPaise: true,
        workOrders: { where: { kind: "REPAIR" }, select: { costPaise: true } },
      },
    }),
  ]);
  return {
    overdue: late.map((s) => ({
      id: s.asset.id,
      tag: s.asset.tag,
      name: s.asset.name,
      department: s.asset.department.name,
      kind: s.kind,
      due: s.nextDue,
    })),
    replacement: assets.flatMap((asset) => {
      const repairPaise = asset.workOrders.reduce((total, o) => total + o.costPaise, 0n);
      const reasons = replacementReasons({ ...asset, repairPaise }, today);
      if (reasons.length === 0) return [];
      const { id, tag, name, department, purchaseDate, costPaise } = asset;
      return [{ id, tag, name, department: department.name, purchaseDate, purchasePaise: costPaise, repairPaise, reasons }];
    }),
  };
}
