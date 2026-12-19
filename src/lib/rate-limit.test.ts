import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("blocks after the limit and opens again when the window ends", () => {
    const limiter = createRateLimiter(3, 1000);
    for (let i = 0; i < 3; i++) {
      expect(limiter.isBlocked("a", 0)).toBe(false);
      limiter.hit("a", 0);
    }
    expect(limiter.isBlocked("a", 999)).toBe(true);
    expect(limiter.isBlocked("a", 1000)).toBe(false);
  });

  it("counts each key separately and can be cleared", () => {
    const limiter = createRateLimiter(1, 1000);
    limiter.hit("a", 0);
    expect(limiter.isBlocked("b", 0)).toBe(false);
    limiter.clear("a");
    expect(limiter.isBlocked("a", 0)).toBe(false);
  });
});
