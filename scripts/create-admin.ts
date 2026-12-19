/**
 * Creates the first admin on a real installation, or resets an admin's password.
 *
 *   npm run create-admin -- --phone 9876543210 --name "A. Sharma" --hospital "City Hospital"
 *   npm run create-admin -- --phone 9876543210 --reset
 *
 * It needs access to the server, so there is no public sign-up page to abuse.
 */
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import { audit } from "../src/lib/audit";
import { hashPassword, passwordSchema } from "../src/lib/passwords";
import { normalizePhone } from "../src/lib/phone";

const prisma = new PrismaClient();

async function main() {
  const { values } = parseArgs({
    options: {
      phone: { type: "string" },
      name: { type: "string" },
      hospital: { type: "string" },
      reset: { type: "boolean", default: false },
    },
  });

  const phone = normalizePhone(values.phone ?? "");
  if (!phone) throw new Error("Give a 10-digit mobile number with --phone");

  const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString("base64url");
  if (!passwordSchema.safeParse(password).success) throw new Error("ADMIN_PASSWORD must be 8 to 72 characters");
  const passwordHash = await hashPassword(password);
  const existing = await prisma.user.findUnique({ where: { phone } });

  let userId: string;
  if (values.reset) {
    if (existing?.role !== "ADMIN") throw new Error("No admin has that phone number");
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, active: true, sessionVersion: { increment: 1 } },
    });
    userId = existing.id;
  } else {
    if (existing) throw new Error("That phone number is already in use. Add --reset to reset an admin.");
    const name = values.name?.trim();
    if (!name) throw new Error("Give the person's name with --name");
    if ((await prisma.hospital.count()) === 0) {
      await prisma.hospital.create({ data: { name: values.hospital?.trim() || "My Hospital" } });
    }
    userId = (await prisma.user.create({ data: { name, phone, role: "ADMIN", passwordHash } })).id;
  }

  await audit(prisma, {
    actorUserId: null,
    action: values.reset ? "user.reset_password" : "user.create",
    entity: "user",
    entityId: userId,
    meta: { source: "command line" },
  });

  console.log(`Admin ${values.reset ? "password reset" : "created"}. Log in with ${phone}.`);
  console.log(
    process.env.ADMIN_PASSWORD ? "Password: the value of ADMIN_PASSWORD" : `Password (shown only now): ${password}`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
