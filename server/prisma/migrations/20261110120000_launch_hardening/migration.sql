-- DropIndex
DROP INDEX "CollectorProfileUpdateRequest_collectorId_idx";

-- DropIndex
DROP INDEX "PickupRequest_status_idx";

-- DropIndex
DROP INDEX "PickupRequest_assignedCollectorId_idx";

-- DropIndex
DROP INDEX "HandoverRequest_collectorId_idx";

-- AlterTable
ALTER TABLE "EmailVerificationCode" ADD COLUMN     "failedAttempts" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "PasswordResetCode" ADD COLUMN     "failedAttempts" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "PickupRequest" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "pointsAwardedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "CollectorProfile_verificationStatus_updatedAt_idx" ON "CollectorProfile"("verificationStatus", "updatedAt");

-- CreateIndex
CREATE INDEX "CollectorProfileUpdateRequest_collectorId_status_idx" ON "CollectorProfileUpdateRequest"("collectorId", "status");

-- CreateIndex
CREATE INDEX "PickupRequest_status_latitude_longitude_idx" ON "PickupRequest"("status", "latitude", "longitude");

-- CreateIndex
CREATE INDEX "PickupRequest_assignedCollectorId_status_idx" ON "PickupRequest"("assignedCollectorId", "status");

-- CreateIndex
CREATE INDEX "PickupRequest_status_completedAt_idx" ON "PickupRequest"("status", "completedAt");

-- CreateIndex
CREATE INDEX "PickupRequest_status_timeSlotStart_idx" ON "PickupRequest"("status", "timeSlotStart");

-- CreateIndex
CREATE INDEX "Complaint_complainantId_idx" ON "Complaint"("complainantId");

-- CreateIndex
CREATE INDEX "Complaint_againstUserId_idx" ON "Complaint"("againstUserId");

-- CreateIndex
CREATE INDEX "Complaint_pickupRequestId_idx" ON "Complaint"("pickupRequestId");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_pickupId_key" ON "Payment"("pickupId");

-- CreateIndex
CREATE INDEX "HandoverRequest_collectorId_status_idx" ON "HandoverRequest"("collectorId", "status");


-- Backfill: real completion time = when the COMPLETED tracking event was written.
UPDATE "PickupRequest" p
SET "completedAt" = COALESCE(
  (SELECT MIN(t."createdAt") FROM "PickupTrackingEvent" t WHERE t."pickupRequestId" = p.id AND t.status = 'COMPLETED'),
  p."updatedAt")
WHERE p.status = 'COMPLETED' AND p."completedAt" IS NULL;

-- Backfill: pickups that already paid out Green Points must never pay out again.
UPDATE "PickupRequest" p
SET "pointsAwardedAt" = (SELECT MIN(g."createdAt") FROM "GreenPointsTransaction" g WHERE g."pickupRequestId" = p.id AND g.category = 'PICKUP')
WHERE EXISTS (SELECT 1 FROM "GreenPointsTransaction" g WHERE g."pickupRequestId" = p.id AND g.category = 'PICKUP');

-- Backfill: CollectorStock becomes the single source of truth (completed pickups minus accepted handovers).
DELETE FROM "CollectorStock";
INSERT INTO "CollectorStock" (id, "collectorId", material, "weightKg", "updatedAt")
SELECT 'cs_' || md5(s."collectorId" || s.material), s."collectorId", s.material::"WasteCategory", s.kg, NOW()
FROM (
  SELECT "collectorId", material, SUM(kg) AS kg FROM (
    SELECT p."assignedCollectorId" AS "collectorId", i.category::text AS material, i."exactWeightKg" AS kg
    FROM "PickupRequestItem" i JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
    WHERE p.status = 'COMPLETED' AND p."assignedCollectorId" IS NOT NULL AND i."exactWeightKg" IS NOT NULL
    UNION ALL
    SELECT h."collectorId", m->>'material', -(m->>'weightKg')::float8
    FROM "HandoverRequest" h, jsonb_array_elements(h.materials::jsonb) m
    WHERE h.status = 'ACCEPTED'
  ) x GROUP BY 1, 2
) s
WHERE s.kg > 0.001;
