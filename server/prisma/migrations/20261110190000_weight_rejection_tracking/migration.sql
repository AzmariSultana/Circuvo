-- DropIndex
DROP INDEX "PickupTrackingEvent_pickupRequestId_idx";

-- AlterTable
ALTER TABLE "WeightRecord" ADD COLUMN "rejectionCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastRejectionReason" TEXT,
ADD COLUMN "lastRejectedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "PickupTrackingEvent_pickupRequestId_status_idx" ON "PickupTrackingEvent"("pickupRequestId", "status");
