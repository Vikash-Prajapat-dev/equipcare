/**
 * Puts the public demo back to its invented starting data. History tables refuse
 * DELETE, so the database is dropped and rebuilt. Refuses anything that is not
 * demo data.
 *
 *   DEMO_MODE=true SEED_PASSWORD=... DATABASE_URL=... npm run demo:reset
 */
import { execSync } from "node:child_process";
import { Prisma, PrismaClient } from "@prisma/client";
import { isDemo, mayReset } from "../src/lib/demo";

async function safeToReset(): Promise<boolean> {
  const db = new PrismaClient();
  try {
    const [hospitals, users] = [await db.hospital.findMany(), await db.user.count()];
    // Users without a hospital record are not something the seed made.
    if (hospitals.length === 0 && users > 0) return false;
    return mayReset(isDemo(), hospitals);
  } catch (error) {
    // No tables yet: a new, empty database. Any other doubt stops the reset.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return mayReset(isDemo(), []);
    throw error;
  } finally {
    await db.$disconnect();
  }
}

async function main() {
  if (!isDemo()) throw new Error("Refused: DEMO_MODE is not true.");
  if ((process.env.SEED_PASSWORD ?? "").length < 8) throw new Error("Set SEED_PASSWORD (8 characters or more).");
  if (!(await safeToReset())) throw new Error("Refused: this database holds data that is not marked as demo data.");

  execSync("npx prisma migrate reset --force --skip-seed --skip-generate", { stdio: "inherit" });
  execSync("npx prisma db seed", { stdio: "inherit" });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
