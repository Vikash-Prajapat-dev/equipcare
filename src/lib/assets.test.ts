import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

const { createSchema, updateSchema } = await import("./assets");

/** Exactly what a browser sends from the form when optional fields are left alone. */
const blankForm = {
  tag: "",
  name: "Monitor",
  make: "",
  model: "",
  serial: "",
  categoryId: "c1",
  locationId: "l1",
  vendorId: "",
  riskClass: "",
  status: "IN_SERVICE",
  purchaseDate: "",
  cost: "",
  warrantyEnd: "",
  amcEnd: "",
};

describe("equipment form", () => {
  it("accepts a new item with every optional field left empty", () => {
    const data = createSchema.parse(blankForm);
    expect(data).toMatchObject({ name: "Monitor", status: "IN_SERVICE", cost: null, vendorId: null });
    expect(data.tag).toBeUndefined();
    expect(data.riskClass).toBeUndefined();
  });

  it("accepts an edit of the same shape", () => {
    expect(updateSchema.parse({ ...blankForm, id: "a1", riskClass: "LOW" })).toMatchObject({ riskClass: "LOW" });
  });

  it("refuses bad amounts, dates and risk classes", () => {
    for (const bad of [{ cost: "abc" }, { warrantyEnd: "31-02-2027" }, { riskClass: "SOME" }]) {
      expect(createSchema.safeParse({ ...blankForm, ...bad }).success).toBe(false);
    }
  });
});
