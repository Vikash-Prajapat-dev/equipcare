import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

const { categoryScheduleSchema, scheduleSchema, workSchema } = await import("./maintenance");

/** Exactly what the browser sends when optional fields are left alone. */
const scheduleForm = {
  assetId: "a1",
  kind: "PM",
  intervalValue: "3",
  intervalUnit: "MONTHS",
  checklist: "Clean\r\n\r\n  Test alarm  \n",
  lastDone: "",
  firstDue: "",
};

describe("schedule form", () => {
  it("reads one checklist step per line and empty dates as none", () => {
    const data = scheduleSchema.parse(scheduleForm);
    expect(data).toMatchObject({ intervalValue: 3, checklist: ["Clean", "Test alarm"], lastDone: null, firstDue: null });
  });

  it("works for a whole category", () => {
    const data = categoryScheduleSchema.parse({ ...scheduleForm, categoryId: "c1" });
    expect(data.categoryId).toBe("c1");
  });

  it("refuses a zero interval and too many steps", () => {
    expect(scheduleSchema.safeParse({ ...scheduleForm, intervalValue: "0" }).success).toBe(false);
    expect(scheduleSchema.safeParse({ ...scheduleForm, checklist: "x\n".repeat(31) }).success).toBe(false);
  });
});

describe("work order", () => {
  const work = { assetId: "a1", doneDate: "2026-12-19", confirmed: true };

  it("treats a blank cost as zero", () => {
    const data = workSchema.parse({ ...work, serviceCost: "", parts: [{ name: "Fuse", qty: "2", cost: "" }] });
    expect(data.serviceCost).toBe(0n);
    expect(data.parts).toEqual([{ name: "Fuse", qty: 2, cost: 0n }]);
  });

  it("reads rupees as paise", () => {
    expect(workSchema.parse({ ...work, serviceCost: "1,250.50" }).serviceCost).toBe(125_050n);
  });

  it("needs a sign-off", () => {
    expect(workSchema.safeParse({ assetId: "a1", doneDate: "2026-12-19" }).success).toBe(false);
    expect(workSchema.safeParse({ ...work, confirmed: false }).success).toBe(false);
  });
});
