/**
 * Uptime = in-service time divided by total time in the period (SPEC.md
 * section 4). Pure functions.
 *
 * Status periods are recorded only while equipment is not in service, so any
 * time without one counts as in service.
 */

export interface StatusSpan {
  status: "IN_SERVICE" | "UNDER_REPAIR" | "OUT_OF_SERVICE" | "DECOMMISSIONED";
  fromAt: Date;
  /** Null while the period is still running. */
  toAt: Date | null;
}

export interface Uptime {
  /** One decimal place; null when there was no time to measure. */
  percent: number | null;
  downMs: number;
  totalMs: number;
}

type Range = [number, number];

/** Total length of the ranges, counting overlapping time once. */
function coveredMs(ranges: Range[]): number {
  let total = 0;
  let end = -Infinity;
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (to <= end) continue;
    total += to - Math.max(from, end);
    end = to;
  }
  return total;
}

/** `trackedSince` is when the equipment entered the register. */
export function uptime(
  periods: readonly StatusSpan[],
  window: { from: Date; to: Date },
  trackedSince: Date,
): Uptime {
  if (window.to < window.from) throw new RangeError("The window runs backwards");
  const start = Math.max(window.from.getTime(), trackedSince.getTime());
  const end = window.to.getTime();

  const clip = (wanted: (status: StatusSpan["status"]) => boolean): Range[] =>
    periods
      .filter((p) => wanted(p.status))
      .map((p): Range => [Math.max(p.fromAt.getTime(), start), Math.min(p.toAt?.getTime() ?? end, end)])
      .filter(([from, to]) => to > from);

  const gone = clip((status) => status === "DECOMMISSIONED");
  const totalMs = Math.max(0, end - start) - coveredMs(gone);
  if (totalMs <= 0) return { percent: null, downMs: 0, totalMs: 0 };

  const down = clip((status) => status === "UNDER_REPAIR" || status === "OUT_OF_SERVICE");
  // Time both down and decommissioned belongs to neither side of the fraction.
  const downMs = coveredMs([...down, ...gone]) - coveredMs(gone);
  return { percent: Math.round(((totalMs - downMs) / totalMs) * 1000) / 10, downMs, totalMs };
}
