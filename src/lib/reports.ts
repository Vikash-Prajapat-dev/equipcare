/** The sums behind the reports (SPEC.md section 3). Pure functions. */
import { addDays, addMonths, toCalendarDate } from "@/lib/schedule";

export const REPEAT_FAULTS = 3;
export const REPEAT_DAYS = 90;
export const REPLACE_AGE_YEARS = 10;
/** Repairs costing this share of the purchase price suggest replacement. */
export const REPLACE_REPAIR_PERCENT = 50n;

const DAY_MS = 86_400_000;

export const PERIODS = ["month", "30d", "90d", "365d"] as const;
export type Period = (typeof PERIODS)[number];

export function reportWindow(period: Period, now: Date): { from: Date; to: Date } {
  if (period === "month") {
    const month = toCalendarDate(now).toISOString().slice(0, 7);
    return { from: new Date(`${month}-01T00:00:00+05:30`), to: now };
  }
  const days = { "30d": 30, "90d": 90, "365d": 365 }[period];
  return { from: new Date(now.getTime() - days * DAY_MS), to: now };
}

export function meanTimeToRepair(tickets: readonly { openedAt: Date; resolvedAt: Date | null }[]): {
  ms: number | null;
  count: number;
} {
  const times = tickets.flatMap((t) => (t.resolvedAt ? [t.resolvedAt.getTime() - t.openedAt.getTime()] : []));
  if (times.length === 0) return { ms: null, count: 0 };
  return { ms: Math.round(times.reduce((a, b) => a + b, 0) / times.length), count: times.length };
}

export function repeatFailures(
  faults: readonly { assetId: string; openedAt: Date }[],
  now: Date,
): { assetId: string; count: number }[] {
  const since = addDays(now, -REPEAT_DAYS).getTime();
  const counts = new Map<string, number>();
  for (const fault of faults) {
    if (fault.openedAt.getTime() >= since) counts.set(fault.assetId, (counts.get(fault.assetId) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= REPEAT_FAULTS)
    .map(([assetId, count]) => ({ assetId, count }))
    .sort((a, b) => b.count - a.count || a.assetId.localeCompare(b.assetId));
}

export type ReplacementReason = "age" | "repair_cost";

export function replacementReasons(
  asset: { purchaseDate: Date | null; costPaise: bigint | null; repairPaise: bigint },
  today: Date,
): ReplacementReason[] {
  const reasons: ReplacementReason[] = [];
  if (asset.purchaseDate && addMonths(asset.purchaseDate, REPLACE_AGE_YEARS * 12) <= today) reasons.push("age");
  if (asset.costPaise && asset.repairPaise * 100n >= asset.costPaise * REPLACE_REPAIR_PERCENT) {
    reasons.push("repair_cost");
  }
  return reasons;
}

/** Uptime of a group: all in-service time over all tracked time, to one decimal. */
export function combineUptime(items: readonly { downMs: number; totalMs: number }[]): number | null {
  const total = items.reduce((sum, item) => sum + item.totalMs, 0);
  if (total <= 0) return null;
  const down = items.reduce((sum, item) => sum + item.downMs, 0);
  return Math.round(((total - down) / total) * 1000) / 10;
}
