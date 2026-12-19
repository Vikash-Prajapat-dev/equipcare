import { describe, expect, it } from "vitest";
import { MAX_ROWS, parseCostPaise, parseDate, parseRows } from "./parse";

const header = ["name", "category", "department", "location", "make", "model", "serial", "tag"];
const row = (over: Partial<Record<string, string>> = {}) => {
  const base: Record<string, string> = {
    name: "Pump 1",
    category: "Infusion Pump",
    department: "ICU",
    location: "Bay A",
    make: "Acme",
    model: "X1",
    serial: "S1",
    tag: "",
  };
  return header.map((column) => over[column] ?? base[column] ?? "");
};

describe("parseDate", () => {
  it.each(["2026-03-05", "05-03-2026", "5/3/2026"])("reads %s as 5 March 2026", (input) => {
    expect(parseDate(input)?.toISOString()).toBe("2026-03-05T00:00:00.000Z");
  });

  it.each(["31-02-2026", "2026-13-01", "03/05/26", "yesterday", "1900-01-01"])("rejects %s", (input) => {
    expect(parseDate(input)).toBeNull();
  });
});

describe("parseCostPaise", () => {
  it("reads Indian grouping, a currency sign and paise exactly", () => {
    expect(parseCostPaise("1,20,000")).toBe(12_000_000n);
    expect(parseCostPaise("₹ 45000.5")).toBe(4_500_050n);
    expect(parseCostPaise("Rs. 0.07")).toBe(7n);
  });

  it.each(["-5", "12.345", "abc", ""])("rejects %j", (input) => {
    expect(parseCostPaise(input)).toBeNull();
  });
});

describe("parseRows", () => {
  it("reads a good row and defaults the status", () => {
    const { records, problems } = parseRows([header, row({ tag: "eq-7" })]);
    expect(problems).toEqual([]);
    expect(records[0]).toMatchObject({ line: 2, tag: "EQ-7", name: "Pump 1", status: "IN_SERVICE", vendor: null });
  });

  it("accepts headers written with spaces and capitals, and skips blank lines", () => {
    const { records, problems } = parseRows([
      ["Name", "Category", "Department", "Location", "Purchase Date", "Risk Class"],
      ["", "", "", "", "", ""],
      ["Monitor", "Monitor", "ICU", "Bay A", "01-04-2025", "high"],
    ]);
    expect(problems).toEqual([]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ line: 3, riskClass: "HIGH", serial: "" });
  });

  it("reports every bad cell with its line", () => {
    const { records, problems } = parseRows([
      [...header, "purchase_date", "status"],
      [...row({ name: "" }), "31-02-2025", "broken"],
    ]);
    expect(records).toEqual([]);
    expect(problems.map((p) => [p.line, p.column, p.code])).toEqual([
      [2, "name", "required"],
      [2, "purchase_date", "bad_date"],
      [2, "status", "bad_status"],
    ]);
  });

  it("reports missing, unknown and repeated columns", () => {
    const { problems } = parseRows([["name", "name", "colour"], ["a", "b", "c"]]);
    expect(problems.map((p) => p.code)).toEqual([
      "duplicate_column",
      "unknown_column",
      "missing_column",
      "missing_column",
      "missing_column",
    ]);
  });

  it("refuses the same tag or the same device twice", () => {
    const { problems } = parseRows([
      header,
      row({ tag: "A1" }),
      row({ tag: "a1", serial: "S2" }),
      row({ serial: "s1" }),
    ]);
    expect(problems.map((p) => [p.line, p.code])).toEqual([
      [3, "duplicate_tag"],
      [4, "duplicate_serial"],
    ]);
  });

  it("allows several devices with no serial number", () => {
    expect(parseRows([header, row({ serial: "" }), row({ serial: "" })]).problems).toEqual([]);
  });

  it("rejects an empty file and a file that is too long", () => {
    expect(parseRows([header]).problems).toEqual([{ code: "empty_file" }]);
    const long = [header, ...Array.from({ length: MAX_ROWS + 1 }, () => row({ serial: "" }))];
    expect(parseRows(long).problems).toEqual([{ code: "too_many_rows" }]);
  });
});
