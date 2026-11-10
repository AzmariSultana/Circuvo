-- DropIndex
DROP INDEX "CollectorProfileUpdateRequest_status_idx";

-- AlterTable
ALTER TABLE "Complaint" ADD COLUMN     "targetRepliedAt" TIMESTAMP(3),
ADD COLUMN     "targetReply" TEXT;

-- CreateIndex
CREATE INDEX "CollectorProfile_verificationStatus_createdAt_idx" ON "CollectorProfile"("verificationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "CollectorProfileUpdateRequest_status_createdAt_idx" ON "CollectorProfileUpdateRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_status_paymentMethod_createdAt_idx" ON "Payment"("status", "paymentMethod", "createdAt");

