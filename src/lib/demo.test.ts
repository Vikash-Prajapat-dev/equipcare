import { afterEach, describe, expect, it, vi } from "vitest";
import { isDemo, mayReset, refuseInDemo } from "./demo";

afterEach(() => vi.unstubAllEnvs());

describe("demo mode", () => {
  it("is off unless DEMO_MODE is exactly true", () => {
    for (const value of ["", "false", "1", "TRUE "]) {
      vi.stubEnv("DEMO_MODE", value);
      expect(isDemo(), value).toBe(false);
    }
    vi.stubEnv("DEMO_MODE", "true");
    expect(isDemo()).toBe(true);
  });

  it("locks what would spoil the demo for the next visitor", () => {
    vi.stubEnv("DEMO_MODE", "true");
    expect(() => refuseInDemo()).toThrow("demo_locked");
    vi.stubEnv("DEMO_MODE", "false");
    expect(() => refuseInDemo()).not.toThrow();
  });
});

describe("mayReset", () => {
  const demo = [{ settings: { demo: true } }];

  it("allows a demo database, or an empty one", () => {
    expect(mayReset(true, demo)).toBe(true);
    expect(mayReset(true, [])).toBe(true);
  });

  it("never wipes a real hospital", () => {
    expect(mayReset(true, [{ settings: {} }])).toBe(false);
    expect(mayReset(true, [{ settings: null }])).toBe(false);
    expect(mayReset(true, [...demo, { settings: {} }])).toBe(false);
  });

  it("does nothing outside demo mode", () => {
    expect(mayReset(false, demo)).toBe(false);
    expect(mayReset(false, [])).toBe(false);
  });
});
