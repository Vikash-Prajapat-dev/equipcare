/**
 * Limits for the public fault form (SPEC.md section 7: 5 per IP per hour).
 * Tickets can never be deleted, so a second limit covers all addresses
 * together: an address can be forged.
 */
import { createRateLimiter } from "@/lib/rate-limit";

const HOUR = 3_600_000;
const perAddress = createRateLimiter(Number(process.env.FAULT_REPORTS_PER_HOUR) || 5, HOUR);
const everyone = createRateLimiter(Number(process.env.FAULT_REPORTS_PER_HOUR_TOTAL) || 100, HOUR);

/** Counts one report about a real device. False when the caller must wait. */
export function takeFaultSlot(ip: string | null, tag: string): boolean {
  const key = `${ip ?? "unknown"} ${tag}`;
  if (perAddress.isBlocked(key) || everyone.isBlocked("all")) return false;
  perAddress.hit(key);
  everyone.hit("all");
  return true;
}
