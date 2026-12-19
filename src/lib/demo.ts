/**
 * Demo mode (SPEC.md): a public copy with invented data, whose logins anyone can
 * use. It is reset every night.
 */
import { FormError } from "@/lib/errors";

export const isDemo = () => process.env.DEMO_MODE === "true";

/** The logins the seed creates. */
export const demoLogins = [
  { phone: "9000000001", role: "ADMIN" },
  { phone: "9000000002", role: "ENGINEER" },
  { phone: "9000000003", role: "HOD" },
] as const;

/** Refuses what would spoil the demo for the next visitor. */
export function refuseInDemo(): void {
  if (isDemo()) throw new FormError("demo_locked");
}

/**
 * Whether the nightly reset may wipe a database: only in demo mode, and only if
 * every hospital in it was marked as demo data by the seed.
 */
export function mayReset(demoMode: boolean, hospitals: readonly { settings: unknown }[]): boolean {
  return demoMode && hospitals.every((h) => (h.settings as { demo?: unknown } | null)?.demo === true);
}
