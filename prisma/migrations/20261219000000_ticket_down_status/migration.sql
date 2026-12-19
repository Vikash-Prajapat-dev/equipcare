-- AlterTable
ALTER TABLE "ticket" ADD COLUMN     "down_status" "AssetStatus";

-- Tickets already open on equipment that is down are the ones holding it down.
UPDATE "ticket" t SET "down_status" = a."status"
  FROM "asset" a
 WHERE t."asset_id" = a."id"
   AND t."status" NOT IN ('RESOLVED', 'CLOSED')
   AND a."status" IN ('UNDER_REPAIR', 'OUT_OF_SERVICE');
