import { describe, expect, it } from "vitest";
import { parseRows } from "./parse";
import { planImport, tagGenerator, type Existing } from "./plan";

const existing: Existing = {
  departments: [
    { id: "d1", name: "ICU", active: true, locations: [{ id: "l1", name: "Bay A", active: true }] },
  ],
  categories: [{ id: "c1", name: "Monitor", active: true }],
  vendors: [{ id: "v1", name: "Old Vendor", active: false }],
  assets: [{ tag: "EQ-000009", make: "Acme", model: "M1", serial: "S1" }],
};

const records = (...rows: string[][]) =>
  parseRows([["name", "category", "department", "location", "vendor", "make", "model", "serial", "tag"], ...rows])
    .records;

describe("planImport", () => {
  it("matches names whatever their capitals", () => {
    const plan = planImport(records(["M", "monitor", "icu", "BAY A"]), existing, false);
    expect(plan.problems).toEqual([]);
    expect(plan.toCreate).toEqual({ departments: [], locations: [], categories: [], vendors: [] });
  });

  it("reports unknown names unless they may be created", () => {
    const rows = records(["M", "Pump", "Ward", "Room 1", "Acme"], ["N", "pump", "ward", "room 1", "acme"]);
    const strict = planImport(rows, existing, false);
    expect(strict.problems.filter((p) => p.line === 2).map((p) => p.column)).toEqual([
      "department",
      "location",
      "category",
      "vendor",
    ]);
    const creating = planImport(rows, existing, true);
    expect(creating.problems).toEqual([]);
    expect(creating.toCreate).toEqual({
      departments: ["Ward"],
      locations: [{ department: "Ward", name: "Room 1" }],
      categories: ["Pump"],
      vendors: ["Acme"],
    });
  });

  it("refuses archived entries and anything already in the register", () => {
    const rows = records(["M", "Monitor", "ICU", "Bay A", "Old Vendor", "acme", "m1", "s1", "eq-000009"]);
    expect(planImport(rows, existing, true).problems.map((p) => p.code)).toEqual([
      "archived_value",
      "duplicate_tag",
      "duplicate_serial",
    ]);
  });
});

describe("tagGenerator", () => {
  it("continues after the highest number in use", () => {
    const next = tagGenerator(["EQ-000009", "eq-000100", "OLD-5000"]);
    expect([next(), next()]).toEqual(["EQ-000101", "EQ-000102"]);
  });

  it("starts at one", () => {
    expect(tagGenerator([])()).toBe("EQ-000001");
  });
});
