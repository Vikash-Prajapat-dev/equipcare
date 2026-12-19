import { describe, expect, it } from "vitest";
import { combineUptime, meanTimeToRepair, repeatFailures, replacementReasons, reportWindow } from "./reports";

const at = (value: string) => new Date(value);

describe("meanTimeToRepair", () => {
  it("averages the time from report to fix", () => {
    const result = meanTimeToRepair([
      { openedAt: at("2026-12-01T00:00Z"), resolvedAt: at("2026-12-01T02:00Z") },
      { openedAt: at("2026-12-02T00:00Z"), resolvedAt: at("2026-12-02T06:00Z") },
    ]);
    expect(result).toEqual({ ms: 4 * 3_600_000, count: 2 });
  });

  it("ignores faults that are not fixed yet", () => {
    expect(meanTimeToRepair([{ openedAt: at("2026-12-01T00:00Z"), resolvedAt: null }])).toEqual({ ms: null, count: 0 });
  });
});

describe("repeatFailures", () => {
  const now = at("2026-12-19T12:00:00Z");
  const fault = (assetId: string, daysAgo: number) => ({
    assetId,
    openedAt: new Date(now.getTime() - daysAgo * 86_400_000),
  });

  it("lists equipment with 3 or more faults in 90 days, worst first", () => {
    const faults = [
      fault("a", 1), fault("a", 30), fault("a", 89),
      fault("b", 1), fault("b", 2), fault("b", 3), fault("b", 4),
      fault("c", 1), fault("c", 2),
    ];
    expect(repeatFailures(faults, now)).toEqual([
      { assetId: "b", count: 4 },
      { assetId: "a", count: 3 },
    ]);
  });

  it("counts day 90 but not anything older", () => {
    expect(repeatFailures([fault("a", 1), fault("a", 2), fault("a", 90)], now)).toHaveLength(1);
    expect(repeatFailures([fault("a", 1), fault("a", 2), fault("a", 91)], now)).toEqual([]);
  });
});

describe("replacementReasons", () => {
  const today = at("2026-12-19T00:00Z");
  const asset = { purchaseDate: at("2024-01-01T00:00Z"), costPaise: 100_000n, repairPaise: 0n };

  it("has none for young, cheap-to-keep equipment", () => {
    expect(replacementReasons(asset, today)).toEqual([]);
  });

  it("flags equipment from its tenth anniversary", () => {
    expect(replacementReasons({ ...asset, purchaseDate: at("2016-12-19T00:00Z") }, today)).toEqual(["age"]);
    expect(replacementReasons({ ...asset, purchaseDate: at("2016-12-20T00:00Z") }, today)).toEqual([]);
  });

  it("flags repairs that reach half the purchase cost", () => {
    expect(replacementReasons({ ...asset, repairPaise: 50_000n }, today)).toEqual(["repair_cost"]);
    expect(replacementReasons({ ...asset, repairPaise: 49_999n }, today)).toEqual([]);
  });

  it("cannot judge what was never recorded", () => {
    expect(replacementReasons({ purchaseDate: null, costPaise: null, repairPaise: 9_999_999n }, today)).toEqual([]);
  });
});

describe("combineUptime", () => {
  it("weighs each item by the time it was tracked", () => {
    expect(combineUptime([{ downMs: 10, totalMs: 100 }, { downMs: 0, totalMs: 300 }])).toBe(97.5);
  });

  it("is empty with nothing to measure", () => {
    expect(combineUptime([])).toBeNull();
  });
});

describe("reportWindow", () => {
  const now = at("2026-12-19T12:00:00Z");

  it("goes back a number of days", () => {
    expect(reportWindow("30d", now).from).toEqual(at("2026-11-19T12:00:00Z"));
    expect(reportWindow("365d", now).to).toEqual(now);
  });

  it("starts this month at midnight in India", () => {
    expect(reportWindow("month", now).from).toEqual(at("2026-11-30T18:30:00Z"));
    // Already January in India, still December in UTC.
    expect(reportWindow("month", at("2026-12-31T20:00:00Z")).from).toEqual(at("2026-12-31T18:30:00Z"));
  });
});
