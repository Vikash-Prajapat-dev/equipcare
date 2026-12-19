import { describe, expect, it } from "vitest";
import {
  allowedMoves,
  assetStatusAfter,
  canMove,
  canUpdate,
  downSince,
  isUnresolved,
  TICKET_STATUSES,
} from "./tickets";

describe("ticket status moves", () => {
  const allowed: Record<string, string[]> = {
    OPEN: ["ASSIGNED", "IN_PROGRESS", "RESOLVED"],
    ASSIGNED: ["IN_PROGRESS", "WAITING_PARTS", "RESOLVED"],
    IN_PROGRESS: ["WAITING_PARTS", "RESOLVED"],
    WAITING_PARTS: ["IN_PROGRESS", "RESOLVED"],
    RESOLVED: ["CLOSED", "IN_PROGRESS"],
    CLOSED: [],
  };

  it("allows exactly the listed moves, for every pair of statuses", () => {
    for (const from of TICKET_STATUSES) {
      for (const to of TICKET_STATUSES) {
        expect(canMove(from, to), `${from} -> ${to}`).toBe(allowed[from]!.includes(to));
      }
    }
  });

  it("lists the next steps", () => {
    expect([...allowedMoves("RESOLVED")].sort()).toEqual(["CLOSED", "IN_PROGRESS"]);
    expect(allowedMoves("CLOSED")).toEqual([]);
  });

  it("lets only unfinished tickets be edited without moving", () => {
    expect(TICKET_STATUSES.filter(canUpdate)).toEqual(["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_PARTS"]);
    expect(TICKET_STATUSES.filter(isUnresolved)).toEqual(["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_PARTS"]);
  });
});

describe("equipment status after a ticket changes", () => {
  it("follows what the engineer says about this ticket", () => {
    expect(assetStatusAfter("IN_SERVICE", "UNDER_REPAIR", [])).toBe("UNDER_REPAIR");
    expect(assetStatusAfter("UNDER_REPAIR", "IN_SERVICE", [])).toBe("IN_SERVICE");
  });

  it("stays down while another unresolved ticket holds it down", () => {
    expect(assetStatusAfter("UNDER_REPAIR", "IN_SERVICE", ["UNDER_REPAIR"])).toBe("UNDER_REPAIR");
    expect(assetStatusAfter("IN_SERVICE", "UNDER_REPAIR", ["OUT_OF_SERVICE"])).toBe("OUT_OF_SERVICE");
    expect(assetStatusAfter("UNDER_REPAIR", "IN_SERVICE", [null, null])).toBe("IN_SERVICE");
  });

  it("never brings back decommissioned equipment", () => {
    expect(assetStatusAfter("DECOMMISSIONED", "IN_SERVICE", [])).toBe("DECOMMISSIONED");
  });
});

describe("when downtime starts", () => {
  const openedAt = new Date("2026-03-01T04:00:00Z");
  const now = new Date("2026-03-03T10:00:00Z");

  it("counts from the fault report the first time", () => {
    expect(downSince({ openedAt, now, resolvedBefore: false, lastPeriodEnd: null })).toEqual(openedAt);
  });

  it("does not overlap an earlier period", () => {
    const lastPeriodEnd = new Date("2026-03-02T00:00:00Z");
    expect(downSince({ openedAt, now, resolvedBefore: false, lastPeriodEnd })).toEqual(lastPeriodEnd);
  });

  it("counts from now for a reopened ticket", () => {
    expect(downSince({ openedAt, now, resolvedBefore: true, lastPeriodEnd: null })).toEqual(now);
  });
});
