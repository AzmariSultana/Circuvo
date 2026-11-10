-- DropIndex
DROP INDEX "Complaint_status_idx";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "cashDisputedAt" TIMESTAMP(3),
ADD COLUMN     "cashRejectionCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "User_role_createdAt_idx" ON "User"("role", "createdAt");

-- CreateIndex
CREATE INDEX "User_role_cityCorporation_createdAt_idx" ON "User"("role", "cityCorporation", "createdAt");

-- CreateIndex
CREATE INDEX "PickupRequest_createdAt_idx" ON "PickupRequest"("createdAt");

-- CreateIndex
CREATE INDEX "PickupRequest_status_createdAt_idx" ON "PickupRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PickupRequest_status_updatedAt_idx" ON "PickupRequest"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "Rating_createdAt_idx" ON "Rating"("createdAt");

-- CreateIndex
CREATE INDEX "Rating_collectorId_createdAt_idx" ON "Rating"("collectorId", "createdAt");

-- CreateIndex
CREATE INDEX "Complaint_status_createdAt_idx" ON "Complaint"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Complaint_createdAt_idx" ON "Complaint"("createdAt");

-- CreateIndex
CREATE INDEX "WasteAnalysisReport_createdAt_idx" ON "WasteAnalysisReport"("createdAt");

-- CreateIndex
CREATE INDEX "WasteAnalysisReport_needsAdminReview_createdAt_idx" ON "WasteAnalysisReport"("needsAdminReview", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_status_updatedAt_idx" ON "Payment"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "Payment_status_cashDisputedAt_idx" ON "Payment"("status", "cashDisputedAt");

-- CreateIndex
CREATE INDEX "Payment_cashDisputedAt_idx" ON "Payment"("cashDisputedAt");

-- CreateIndex
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");
