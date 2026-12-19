import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { normalizePhone } from "@/lib/phone";
import { createRateLimiter } from "@/lib/rate-limit";

const WINDOW = 15 * 60 * 1000;
// Five tries for one phone from one address; a wider cap stops address hopping.
const perDevice = createRateLimiter(5, WINDOW);
const perPhone = createRateLimiter(30, WINDOW);

// Compared when no user matches, so timing does not reveal which phones exist.
let dummyHash: Promise<string> | undefined;

export type LoginResult =
  | { ok: true; user: { id: string; name: string; sessionVersion: number } }
  | { ok: false; reason: "invalid" | "rate_limited" };

export async function checkLogin(phoneInput: string, password: string, ip: string | null): Promise<LoginResult> {
  const phone = normalizePhone(phoneInput);
  if (!phone || !password || password.length > 200) return { ok: false, reason: "invalid" };

  const deviceKey = `${phone}|${ip}`;
  if (perDevice.isBlocked(deviceKey) || perPhone.isBlocked(phone)) return { ok: false, reason: "rate_limited" };
  // Counted before the slow password check, so parallel guesses cannot slip through.
  perDevice.hit(deviceKey);
  perPhone.hit(phone);

  const user = await db.user.findUnique({ where: { phone } });
  dummyHash ??= hashPassword("no-such-user");
  const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  const ok = user !== null && user.active && matches;

  if (user) {
    await audit(db, {
      actorUserId: ok ? user.id : null,
      action: ok ? "login.success" : "login.failure",
      entity: "user",
      entityId: user.id,
      ip,
    });
  }
  if (!ok) return { ok: false, reason: "invalid" };
  perDevice.clear(deviceKey);
  perPhone.clear(phone);
  return { ok: true, user: { id: user.id, name: user.name, sessionVersion: user.sessionVersion } };
}
