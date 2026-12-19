import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

function keys(node: object, prefix = ""): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

/** Names and codes that are written the same in Hindi. */
const sameInHindi = new Set(["app.name"]);

function values(node: object, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "object" ? values(value, `${prefix}${key}.`) : [[`${prefix}${key}`, String(value)]],
  );
}

describe("translations", () => {
  it("leaves no Hindi text in English", () => {
    const english = values(hi).filter(([key, value]) => !sameInHindi.has(key) && !/[\u0900-\u097F]/.test(value));
    expect(english).toEqual([]);
  });

  it("has the same keys in English and Hindi", () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });
});
