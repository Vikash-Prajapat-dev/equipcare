/**
 * Pure rules for the asset register CSV. No database access.
 */
import type { AssetStatus, RiskClass } from "@prisma/client";

export const columns = [
  "tag",
  "name",
  "make",
  "model",
  "serial",
  "category",
  "department",
  "location",
  "vendor",
  "purchase_date",
  "cost",
  "warranty_end",
  "amc_end",
  "risk_class",
  "status",
] as const;

export type Column = (typeof columns)[number];

export const requiredColumns: readonly Column[] = ["name", "category", "department", "location"];

export const MAX_ROWS = 5000;

export type ProblemCode =
  | "empty_file"
  | "too_many_rows"
  | "missing_column"
  | "unknown_column"
  | "duplicate_column"
  | "required"
  | "too_long"
  | "bad_date"
  | "bad_cost"
  | "bad_tag"
  | "bad_risk"
  | "bad_status"
  | "duplicate_tag"
  | "duplicate_serial"
  | "unknown_value"
  | "archived_value"
  | "bad_csv";

export interface Problem {
  /** Line in the spreadsheet (the header is line 1). Absent for file problems. */
  line?: number;
  column?: string;
  code: ProblemCode;
  value?: string;
}

export interface AssetRecord {
  line: number;
  tag: string | null;
  name: string;
  make: string;
  model: string;
  serial: string;
  category: string;
  department: string;
  location: string;
  vendor: string | null;
  purchaseDate: Date | null;
  costPaise: bigint | null;
  warrantyEnd: Date | null;
  amcEnd: Date | null;
  riskClass: RiskClass | null;
  status: AssetStatus;
}

/** Accepts YYYY-MM-DD, DD-MM-YYYY and DD/MM/YYYY (the Indian spreadsheet order). */
export function parseDate(input: string): Date | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  const indian = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(input);
  const parts = iso ? [iso[1], iso[2], iso[3]] : indian ? [indian[3], indian[2], indian[1]] : null;
  if (!parts) return null;
  const [year, month, day] = parts.map(Number) as [number, number, number];
  if (year < 1950 || year > 2100) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls 31 February into March; reject that instead.
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

/** Rupees such as "1,20,000.50" to paise, without floating point. */
export function parseCostPaise(input: string): bigint | null {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(input.replace(/^(₹|Rs\.?|INR)\s*/i, "").replace(/,/g, ""));
  if (!match) return null;
  return BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

export function headerKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

const riskClasses: readonly string[] = ["HIGH", "MEDIUM", "LOW"];
const statuses: readonly string[] = ["IN_SERVICE", "UNDER_REPAIR", "OUT_OF_SERVICE", "DECOMMISSIONED"];
const enumKey = (value: string) => value.toUpperCase().replace(/[\s-]+/g, "_");

/**
 * Checks a whole file. `rows` includes the header row. Every problem is
 * collected, so the user can fix the file in one pass.
 */
export function parseRows(rows: string[][]): { records: AssetRecord[]; problems: Problem[] } {
  const problems: Problem[] = [];
  const records: AssetRecord[] = [];
  const header = (rows[0] ?? []).map(headerKey);
  const body = rows
    .slice(1)
    .map((cells, index) => ({ cells, line: index + 2 }))
    .filter(({ cells }) => cells.some((cell) => cell.trim() !== ""));

  if (body.length === 0) return { records, problems: [{ code: "empty_file" }] };
  if (body.length > MAX_ROWS) return { records, problems: [{ code: "too_many_rows" }] };

  const position = new Map<string, number>();
  header.forEach((name, index) => {
    if (name === "") return;
    if (!(columns as readonly string[]).includes(name)) problems.push({ code: "unknown_column", column: name });
    else if (position.has(name)) problems.push({ code: "duplicate_column", column: name });
    else position.set(name, index);
  });
  for (const column of requiredColumns) {
    if (!position.has(column)) problems.push({ code: "missing_column", column });
  }
  if (problems.length > 0) return { records, problems };

  const tags = new Set<string>();
  const serials = new Set<string>();

  for (const { cells, line } of body) {
    const before = problems.length;
    const report = (code: ProblemCode, column: Column, value?: string) =>
      problems.push({ line, column, code, value });

    const text = (column: Column) => {
      const index = position.get(column);
      const value = (index === undefined ? "" : (cells[index] ?? "")).trim().replace(/\s+/g, " ");
      if (value.length > 120) report("too_long", column);
      else if (value === "" && requiredColumns.includes(column)) report("required", column);
      return value;
    };
    const optional = <T>(column: Column, parse: (value: string) => T | null, code: ProblemCode) => {
      const value = text(column);
      if (value === "") return null;
      const parsed = parse(value);
      if (parsed === null) report(code, column, value);
      return parsed;
    };

    const record: AssetRecord = {
      line,
      tag: optional("tag", (v) => (/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(v) ? v.toUpperCase() : null), "bad_tag"),
      name: text("name"),
      make: text("make"),
      model: text("model"),
      serial: text("serial"),
      category: text("category"),
      department: text("department"),
      location: text("location"),
      vendor: text("vendor") || null,
      purchaseDate: optional("purchase_date", parseDate, "bad_date"),
      costPaise: optional("cost", parseCostPaise, "bad_cost"),
      warrantyEnd: optional("warranty_end", parseDate, "bad_date"),
      amcEnd: optional("amc_end", parseDate, "bad_date"),
      riskClass: optional(
        "risk_class",
        (v) => (riskClasses.includes(enumKey(v)) ? (enumKey(v) as RiskClass) : null),
        "bad_risk",
      ),
      status:
        optional(
          "status",
          (v) => (statuses.includes(enumKey(v)) ? (enumKey(v) as AssetStatus) : null),
          "bad_status",
        ) ?? "IN_SERVICE",
    };

    if (record.tag) {
      if (tags.has(record.tag)) report("duplicate_tag", "tag", record.tag);
      tags.add(record.tag);
    }
    const serial = serialKey(record);
    if (serial) {
      if (serials.has(serial)) report("duplicate_serial", "serial", record.serial);
      serials.add(serial);
    }

    if (problems.length === before) records.push(record);
  }

  return { records, problems };
}

/** Identifies one physical device. Null when there is no serial number to compare. */
export function serialKey(asset: { make: string; model: string; serial: string }): string | null {
  if (!asset.serial) return null;
  return [asset.make, asset.model, asset.serial].map((v) => v.trim().toLowerCase()).join("\u0000");
}
