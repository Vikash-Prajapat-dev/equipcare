import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Adds an audit log row. The log can never be edited or erased, so `meta` must
 * not hold names, phones or passwords: refer to records by id.
 */
export async function audit(
  client: PrismaClient | Prisma.TransactionClient,
  entry: {
    actorUserId: string | null;
    action: string;
    entity: string;
    entityId: string;
    ip?: string | null;
    meta?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await client.auditLog.create({ data: entry });
}
