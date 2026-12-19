import { describe, expect, it } from "vitest";
import { tagFromScan } from "./scan";

describe("tagFromScan", () => {
  it("reads the tag from a label's address, whatever server it names", () => {
    expect(tagFromScan("http://192.168.1.10:3007/a/EQ-000123")).toBe("EQ-000123");
    expect(tagFromScan("https://equipcare.example/a/EQ-000123/")).toBe("EQ-000123");
    expect(tagFromScan("http://localhost:3007/a/eq-000123/report?x=1")).toBe("EQ-000123");
  });

  it("takes a tag typed by hand", () => {
    expect(tagFromScan("  eq-000007 ")).toBe("EQ-000007");
  });

  it("ignores codes that are not equipment labels", () => {
    for (const other of [
      "",
      "https://evil.example/login",
      "https://evil.example/a/../admin",
      "javascript:alert(1)",
      "upi://pay?pa=someone@bank",
      "http://x/a/has%20space",
      "two words",
      `EQ-${"9".repeat(40)}`,
    ]) {
      expect(tagFromScan(other), other).toBeNull();
    }
  });
});
