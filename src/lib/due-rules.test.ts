import { describe, expect, it } from "vitest";
import { completeSchedule, coverageAlerts, expiryBand, startingDue } from "./schedule";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const today = d("2026-12-19");
const quarterly = { value: 3, unit: "MONTHS" as const };

describe("first due date of a new schedule", () => {
  it("uses the date the user chose", () => {
    expect(startingDue({ firstDue: d("2027-01-05"), lastDone: d("2026-12-01"), interval: quarterly, today })).toEqual(
      d("2027-01-05"),
    );
  });

  it("counts from the last completion", () => {
    expect(startingDue({ firstDue: null, lastDone: d("2026-08-01"), interval: quarterly, today })).toEqual(
      d("2026-11-01"),
    );
  });

  it("counts from today when nothing is known", () => {
    expect(startingDue({ firstDue: null, lastDone: null, interval: quarterly, today })).toEqual(d("2027-03-19"));
  });
});

describe("completing scheduled work", () => {
  it("resets from the actual date, even when early", () => {
    expect(completeSchedule(d("2026-10-01"), d("2026-11-15"), quarterly)).toEqual({
      lastDone: d("2026-11-15"),
      nextDue: d("2027-02-15"),
    });
  });

  it("sets the first completion", () => {
    expect(completeSchedule(null, d("2026-12-19"), { value: 90, unit: "DAYS" })).toEqual({
      lastDone: d("2026-12-19"),
      nextDue: d("2027-03-19"),
    });
  });

  it("does not move backwards when older work is recorded late", () => {
    expect(completeSchedule(d("2026-10-01"), d("2026-07-01"), quarterly)).toBeNull();
  });
});

describe("warranty and AMC expiry windows", () => {
  const inDays = (days: number) => new Date(today.getTime() + days * 86_400_000);

  it.each([
    [-1, "EXPIRED"],
    [0, 30],
    [30, 30],
    [31, 60],
    [60, 60],
    [61, 90],
    [90, 90],
    [91, null],
  ])("an end date %i days away is in band %s", (days, band) => {
    expect(expiryBand(inDays(days), today)).toBe(band);
  });

  it("lists warranty and AMC separately", () => {
    expect(coverageAlerts({ warrantyEnd: inDays(20), amcEnd: null }, today)).toEqual([
      { cover: "warranty", end: inDays(20), band: 30 },
    ]);
    expect(coverageAlerts({ warrantyEnd: inDays(-400), amcEnd: inDays(75) }, today)).toEqual([
      { cover: "amc", end: inDays(75), band: 90 },
    ]);
  });

  it("drops a warranty alert once a later AMC is in place", () => {
    expect(coverageAlerts({ warrantyEnd: inDays(10), amcEnd: inDays(400) }, today)).toEqual([]);
  });

  it("keeps an expired cover for 90 days, then forgets it", () => {
    expect(coverageAlerts({ warrantyEnd: inDays(-90), amcEnd: null }, today)).toHaveLength(1);
    expect(coverageAlerts({ warrantyEnd: inDays(-91), amcEnd: null }, today)).toEqual([]);
  });
});
