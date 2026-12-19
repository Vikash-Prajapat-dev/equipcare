import { describe, expect, it } from "vitest";
import { normalizePhone } from "./phone";

describe("normalizePhone", () => {
  it.each([
    "9000000001",
    " 90000 00001 ",
    "90000-00001",
    "+91 9000000001",
    "919000000001",
    "09000000001",
    "00919000000001",
  ])("reads %j as the same number", (input) => {
    expect(normalizePhone(input)).toBe("9000000001");
  });

  it("keeps a number that itself starts with 91", () => {
    expect(normalizePhone("9100000001")).toBe("9100000001");
  });

  it.each(["", "12345", "1234567890", "90000000012", "90000abcde"])("rejects %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});
