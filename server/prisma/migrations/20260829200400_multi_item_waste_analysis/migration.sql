-- AlterTable: add the new one-to-many FK column on the "many" side first (expand)
ALTER TABLE "WasteAnalysisReport" ADD COLUMN     "pickupRequestId" TEXT;

-- Backfill: carry over every existing PickupRequest -> WasteAnalysisReport link
-- before the old column is dropped, so no existing pickup loses its AI report.
UPDATE "WasteAnalysisReport" AS war
SET "pickupRequestId" = pr."id"
FROM "PickupRequest" AS pr
WHERE pr."wasteAnalysisId" = war."id";

-- CreateIndex
CREATE INDEX "WasteAnalysisReport_pickupRequestId_idx" ON "WasteAnalysisReport"("pickupRequestId");

-- AddForeignKey
ALTER TABLE "WasteAnalysisReport" ADD CONSTRAINT "WasteAnalysisReport_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- DropForeignKey (contract): remove the old 1:1 FK now that data has been carried over
ALTER TABLE "PickupRequest" DROP CONSTRAINT "PickupRequest_wasteAnalysisId_fkey";

-- DropIndex
DROP INDEX "PickupRequest_wasteAnalysisId_key";

-- AlterTable
ALTER TABLE "PickupRequest" DROP COLUMN "wasteAnalysisId";
