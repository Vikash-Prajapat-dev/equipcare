/**
 * Scheduling maths for preventive maintenance and calibration.
 *
 * Every function is pure. A "calendar date" is a Date at 00:00 UTC, which is how
 * Prisma reads and writes PostgreSQL DATE columns.
 */

export type IntervalUnit = "DAYS" | "MONTHS";

export interface Interval {
  value: number;
  unit: IntervalUnit;
}

export type DueState = "OVERDUE" | "DUE_SOON" | "OK";

export const HOSPITAL_TIME_ZONE = "Asia/Kolkata";

const MS_PER_DAY = 86_400_000;

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) throw new RangeError("Invalid date");
}

/** The calendar date at the hospital for a given moment in time. */
export function toCalendarDate(instant: Date, timeZone: string = HOSPITAL_TIME_ZONE): Date {
  assertValidDate(instant);
  // The en-CA locale formats as YYYY-MM-DD.
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
  return new Date(`${iso}T00:00:00.000Z`);
}

export function addDays(date: Date, days: number): Date {
  assertValidDate(date);
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** Adds calendar months. A day that does not exist clamps to the month's end. */
export function addMonths(date: Date, months: number): Date {
  assertValidDate(date);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function addInterval(date: Date, interval: Interval): Date {
  const { value, unit } = interval;
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError("Interval must be a positive whole number");
  }
  return unit === "DAYS" ? addDays(date, value) : addMonths(date, value);
}

/**
 * Next due date, counted from the last completion (SPEC.md rule), so early or
 * late work moves the schedule. Before the first completion pass the date the
 * schedule starts from.
 */
export function nextDue(lastDone: Date, interval: Interval): Date {
  return addInterval(lastDone, interval);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: Date, to: Date): number {
  assertValidDate(from);
  assertValidDate(to);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/** Work due today is not overdue until tomorrow. */
export function isOverdue(due: Date, today: Date): boolean {
  return daysBetween(today, due) < 0;
}

export function dueState(due: Date, today: Date, soonDays = 14): DueState {
  const remaining = daysBetween(today, due);
  if (remaining < 0) return "OVERDUE";
  return remaining <= soonDays ? "DUE_SOON" : "OK";
}
