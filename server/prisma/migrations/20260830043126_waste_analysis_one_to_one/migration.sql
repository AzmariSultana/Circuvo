-- AlterTable: add the new FK column on PickupRequest (nullable for now)
ALTER TABLE "PickupRequest" ADD COLUMN     "wasteAnalysisId" TEXT;

-- Backfill: carry over existing PickupRequest <-> WasteAnalysisReport links
-- before the old column is dropped, so no existing relation is lost.
UPDATE "PickupRequest" p
SET "wasteAnalysisId" = w."id"
FROM "WasteAnalysisReport" w
WHERE w."pickupRequestId" = p."id";

-- DropForeignKey
ALTER TABLE "WasteAnalysisReport" DROP CONSTRAINT "WasteAnalysisReport_pickupRequestId_fkey";

-- DropIndex
DROP INDEX "WasteAnalysisReport_pickupRequestId_idx";

-- AlterTable: drop the old FK column now that it's backfilled
ALTER TABLE "WasteAnalysisReport" DROP COLUMN "pickupRequestId";

-- CreateIndex
CREATE UNIQUE INDEX "PickupRequest_wasteAnalysisId_key" ON "PickupRequest"("wasteAnalysisId");

-- AddForeignKey
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_wasteAnalysisId_fkey" FOREIGN KEY ("wasteAnalysisId") REFERENCES "WasteAnalysisReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;
