-- CreateEnum
CREATE TYPE "PickupStopReason" AS ENUM ('UNABLE_TO_COMPLETE', 'CUSTOMER_UNAVAILABLE', 'VEHICLE_PROBLEM', 'EMERGENCY', 'ROUTE_SCHEDULING_ISSUE', 'OTHER');

-- AlterTable
ALTER TABLE "PickupRequest" ADD COLUMN     "stoppedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PickupStopEvent" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "reason" "PickupStopReason" NOT NULL,
    "customReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PickupStopEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PickupStopEvent_pickupRequestId_idx" ON "PickupStopEvent"("pickupRequestId");

-- AddForeignKey
ALTER TABLE "PickupStopEvent" ADD CONSTRAINT "PickupStopEvent_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupStopEvent" ADD CONSTRAINT "PickupStopEvent_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
