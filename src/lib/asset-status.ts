import type { AssetStatus, Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** One change to an asset's status at a time, so periods cannot cross. */
export async function lockAsset(tx: Tx, assetId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${assetId}))`;
}

/** When the asset's latest finished period ended. */
export async function lastPeriodEnd(tx: Tx, assetId: string): Promise<Date | null> {
  const result = await tx.statusPeriod.aggregate({ where: { assetId }, _max: { toAt: true } });
  return result._max.toAt;
}

/**
 * Changes an asset's status and keeps its status periods (which feed uptime) in
 * step: the running period closes, and a new one opens unless the asset is back
 * in service. `from` backdates a new outage.
 */
export async function setAssetStatus(
  tx: Tx,
  asset: { id: string; status: AssetStatus },
  next: AssetStatus,
  from?: Date,
): Promise<void> {
  if (asset.status === next) return;
  const now = new Date();
  const open = await tx.statusPeriod.findFirst({ where: { assetId: asset.id, toAt: null } });
  if (open) {
    await tx.statusPeriod.update({
      where: { id: open.id },
      data: { toAt: open.fromAt > now ? open.fromAt : now },
    });
  }
  if (next !== "IN_SERVICE") {
    await tx.statusPeriod.create({ data: { assetId: asset.id, status: next, fromAt: from ?? now } });
  }
  await tx.asset.update({ where: { id: asset.id }, data: { status: next } });
}
