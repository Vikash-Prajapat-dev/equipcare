/**
 * Ticket status moves (SPEC.md section 4) and what a ticket does to its
 * equipment. Every function is pure.
 */

export const TICKET_STATUSES = [
  "OPEN",
  "ASSIGNED",
  "IN_PROGRESS",
  "WAITING_PARTS",
  "RESOLVED",
  "CLOSED",
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type AssetState = "IN_SERVICE" | "UNDER_REPAIR" | "OUT_OF_SERVICE" | "DECOMMISSIONED";

const moves: Record<TicketStatus, readonly TicketStatus[]> = {
  OPEN: ["ASSIGNED", "IN_PROGRESS", "RESOLVED"],
  ASSIGNED: ["IN_PROGRESS", "WAITING_PARTS", "RESOLVED"],
  IN_PROGRESS: ["WAITING_PARTS", "RESOLVED"],
  WAITING_PARTS: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"], // IN_PROGRESS reopens
  CLOSED: [],
};

export function allowedMoves(from: TicketStatus): readonly TicketStatus[] {
  return moves[from];
}

export function canMove(from: TicketStatus, to: TicketStatus): boolean {
  return moves[from].includes(to);
}

/** Still waiting for a fix. */
export function isUnresolved(status: TicketStatus): boolean {
  return status !== "RESOLVED" && status !== "CLOSED";
}

/** Assignee, notes and equipment condition may change while the fault is unfixed. */
export function canUpdate(status: TicketStatus): boolean {
  return isUnresolved(status);
}

const severity: Record<AssetState, number> = {
  IN_SERVICE: 0,
  UNDER_REPAIR: 1,
  OUT_OF_SERVICE: 2,
  DECOMMISSIONED: 3,
};

/**
 * The equipment's status after the engineer states the condition on one ticket.
 * Other unresolved tickets that hold it down still count: the worst one wins.
 */
export function assetStatusAfter(
  current: AssetState,
  chosen: AssetState,
  otherHolds: readonly (AssetState | null)[],
): AssetState {
  if (current === "DECOMMISSIONED") return current;
  return otherHolds.reduce<AssetState>(
    (worst, hold) => (hold && severity[hold] > severity[worst] ? hold : worst),
    chosen,
  );
}

/**
 * When a new outage starts. The device was broken when the fault was reported,
 * not when the engineer got to it, unless the ticket was reopened.
 */
export function downSince(input: {
  openedAt: Date;
  now: Date;
  resolvedBefore: boolean;
  lastPeriodEnd: Date | null;
}): Date {
  const { openedAt, now, resolvedBefore, lastPeriodEnd } = input;
  if (resolvedBefore) return now;
  return lastPeriodEnd && lastPeriodEnd > openedAt ? lastPeriodEnd : openedAt;
}
