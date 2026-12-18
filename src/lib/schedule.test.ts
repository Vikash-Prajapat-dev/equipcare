import { describe, expect, it } from "vitest";
import {
  addDays,
  addInterval,
  addMonths,
  daysBetween,
  dueState,
  isOverdue,
  nextDue,
  toCalendarDate,
} from "./schedule";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

describe("toCalendarDate", () => {
  it("uses the Indian date, which runs ahead of UTC late in the evening", () => {
    expect(iso(toCalendarDate(new Date("2026-03-31T18:29:59Z")))).toBe("2026-03-31");
    expect(iso(toCalendarDate(new Date("2026-03-31T18:30:00Z")))).toBe("2026-04-01");
  });

  it("accepts another time zone", () => {
    expect(iso(toCalendarDate(new Date("2026-03-31T18:30:00Z"), "UTC"))).toBe("2026-03-31");
  });

  it("rejects an invalid date", () => {
    expect(() => toCalendarDate(new Date("nope"))).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(iso(addDays(d("2026-12-25"), 10))).toBe("2027-01-04");
  });

  it("counts 29 February in a leap year", () => {
    expect(iso(addDays(d("2028-02-28"), 1))).toBe("2028-02-29");
  });
});

describe("addMonths", () => {
  it("keeps the day of the month", () => {
    expect(iso(addMonths(d("2026-01-15"), 3))).toBe("2026-04-15");
  });

  it("clamps to the end of a shorter month", () => {
    expect(iso(addMonths(d("2026-01-31"), 1))).toBe("2026-02-28");
    expect(iso(addMonths(d("2028-01-31"), 1))).toBe("2028-02-29");
    expect(iso(addMonths(d("2026-08-31"), 1))).toBe("2026-09-30");
  });

  it("handles a leap day plus a year", () => {
    expect(iso(addMonths(d("2028-02-29"), 12))).toBe("2029-02-28");
  });

  it("crosses the year end", () => {
    expect(iso(addMonths(d("2026-11-30"), 3))).toBe("2027-02-28");
  });
});

describe("addInterval and nextDue", () => {
  it("adds days", () => {
    expect(iso(nextDue(d("2026-03-01"), { value: 90, unit: "DAYS" }))).toBe("2026-05-30");
  });

  it("adds months", () => {
    expect(iso(nextDue(d("2026-03-01"), { value: 6, unit: "MONTHS" }))).toBe("2026-09-01");
  });

  it("counts from the actual completion date when work is done early", () => {
    const interval = { value: 90, unit: "DAYS" } as const;
    const due = nextDue(d("2026-01-01"), interval);
    const doneEarly = addDays(due, -10);
    expect(iso(nextDue(doneEarly, interval))).toBe(iso(addDays(due, 80)));
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects the interval %s", (value) => {
    expect(() => addInterval(d("2026-01-01"), { value, unit: "DAYS" })).toThrow(RangeError);
  });
});

describe("daysBetween", () => {
  it("is signed", () => {
    expect(daysBetween(d("2026-01-01"), d("2026-01-31"))).toBe(30);
    expect(daysBetween(d("2026-01-31"), d("2026-01-01"))).toBe(-30);
    expect(daysBetween(d("2026-01-01"), d("2026-01-01"))).toBe(0);
  });
});

describe("isOverdue and dueState", () => {
  const today = d("2026-06-15");

  it("is not overdue on the due date", () => {
    expect(isOverdue(today, today)).toBe(false);
    expect(dueState(today, today)).toBe("DUE_SOON");
  });

  it("is overdue the day after", () => {
    expect(isOverdue(d("2026-06-14"), today)).toBe(true);
    expect(dueState(d("2026-06-14"), today)).toBe("OVERDUE");
  });

  it("includes the last day of the due-soon window", () => {
    expect(dueState(d("2026-06-29"), today)).toBe("DUE_SOON");
    expect(dueState(d("2026-06-30"), today)).toBe("OK");
  });

  it("accepts a custom window", () => {
    expect(dueState(d("2026-07-15"), today, 30)).toBe("DUE_SOON");
  });
});
