import { describe, expect, it } from "vitest";
import { uptime, type StatusSpan } from "./uptime";

const at = (iso: string) => new Date(`${iso}Z`);
const march = { from: at("2026-03-01T00:00:00"), to: at("2026-03-31T00:00:00") }; // 30 days
const trackedSince = at("2025-01-01T00:00:00");
const DAY = 86_400_000;

const span = (status: StatusSpan["status"], from: string, to: string | null): StatusSpan => ({
  status,
  fromAt: at(from),
  toAt: to ? at(to) : null,
});

const run = (periods: StatusSpan[], since = trackedSince) => uptime(periods, march, since);

describe("uptime", () => {
  it("is 100% with no downtime", () => {
    expect(run([])).toEqual({ percent: 100, downMs: 0, totalMs: 30 * DAY });
  });

  it("adds up several outages in a month", () => {
    const result = run([
      span("UNDER_REPAIR", "2026-03-02T00:00:00", "2026-03-04T00:00:00"), // 2 days
      span("OUT_OF_SERVICE", "2026-03-10T00:00:00", "2026-03-10T12:00:00"), // half a day
      span("UNDER_REPAIR", "2026-03-20T00:00:00", "2026-03-20T12:00:00"), // half a day
    ]);
    expect(result.downMs).toBe(3 * DAY);
    expect(result.percent).toBe(90);
  });

  it("counts only the part of an outage inside the period", () => {
    const result = run([
      span("UNDER_REPAIR", "2026-02-20T00:00:00", "2026-03-04T00:00:00"),
      span("UNDER_REPAIR", "2026-03-28T00:00:00", "2026-04-10T00:00:00"),
    ]);
    expect(result.downMs).toBe(6 * DAY);
    expect(result.percent).toBe(80);
  });

  it("counts an open outage to the end of the period", () => {
    expect(run([span("UNDER_REPAIR", "2026-03-16T00:00:00", null)]).percent).toBe(50);
  });

  it("does not count overlapping outages twice", () => {
    const result = run([
      span("UNDER_REPAIR", "2026-03-01T00:00:00", "2026-03-04T00:00:00"),
      span("OUT_OF_SERVICE", "2026-03-02T00:00:00", "2026-03-04T00:00:00"),
    ]);
    expect(result.downMs).toBe(3 * DAY);
  });

  it("ignores periods outside the window and in-service periods", () => {
    const result = run([
      span("UNDER_REPAIR", "2026-01-01T00:00:00", "2026-01-05T00:00:00"),
      span("IN_SERVICE", "2026-03-05T00:00:00", "2026-03-06T00:00:00"),
    ]);
    expect(result.percent).toBe(100);
  });

  it("leaves decommissioned time out of the total", () => {
    const result = run([
      span("UNDER_REPAIR", "2026-03-01T00:00:00", "2026-03-06T00:00:00"),
      span("DECOMMISSIONED", "2026-03-21T00:00:00", null),
    ]);
    expect(result).toEqual({ percent: 75, downMs: 5 * DAY, totalMs: 20 * DAY });
  });

  it("starts counting when the equipment was added", () => {
    const result = run([span("UNDER_REPAIR", "2026-03-21T00:00:00", "2026-03-22T00:00:00")], at("2026-03-21T00:00:00"));
    expect(result).toEqual({ percent: 90, downMs: DAY, totalMs: 10 * DAY });
  });

  it("has no percentage when there is nothing to measure", () => {
    expect(run([], at("2026-04-05T00:00:00"))).toEqual({ percent: null, downMs: 0, totalMs: 0 });
    expect(run([span("DECOMMISSIONED", "2026-01-01T00:00:00", null)]).percent).toBeNull();
  });

  it("rounds to one decimal place", () => {
    expect(run([span("UNDER_REPAIR", "2026-03-01T00:00:00", "2026-03-02T00:00:00")]).percent).toBe(96.7);
  });

  it("refuses a window that runs backwards", () => {
    expect(() => uptime([], { from: march.to, to: march.from }, trackedSince)).toThrow(RangeError);
  });
});
