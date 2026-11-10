-- Drop superseded single-column and prefix indexes
DROP INDEX IF EXISTS "CollectorProfileUpdateRequest_collectorId_status_idx";
DROP INDEX IF EXISTS "PickupRequest_assignedCollectorId_status_idx";
DROP INDEX IF EXISTS "Offer_collectorId_idx";
DROP INDEX IF EXISTS "Notification_userId_createdAt_idx";
DROP INDEX IF EXISTS "Payment_customerId_idx";
DROP INDEX IF EXISTS "Payment_payerId_idx";
DROP INDEX IF EXISTS "Payment_createdAt_idx";
DROP INDEX IF EXISTS "HandoverRequest_collectorId_status_idx";
DROP INDEX IF EXISTS "HandoverRequest_status_idx";

-- Create composite & keyset cursor indexes for horizontal scale
CREATE INDEX IF NOT EXISTS "CollectorProfile_verif_geo_idx" ON "CollectorProfile"("verificationStatus", "serviceAreaLatitude", "serviceAreaLongitude");
CREATE INDEX IF NOT EXISTS "CollectorProfileUpdateRequest_collectorId_status_createdAt_idx" ON "CollectorProfileUpdateRequest"("collectorId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "PickupRequest_assignedCollectorId_status_completedAt_idx" ON "PickupRequest"("assignedCollectorId", "status", "completedAt");
CREATE INDEX IF NOT EXISTS "PickupRequest_requesterId_status_createdAt_idx" ON "PickupRequest"("requesterId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Offer_pickupRequestId_status_idx" ON "Offer"("pickupRequestId", "status");
CREATE INDEX IF NOT EXISTS "Offer_collectorId_status_createdAt_idx" ON "Offer"("collectorId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_id_idx" ON "Notification"("userId", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "Payment_customerId_createdAt_id_idx" ON "Payment"("customerId", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "Payment_payerId_createdAt_id_idx" ON "Payment"("payerId", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "Payment_createdAt_id_idx" ON "Payment"("createdAt", "id");
CREATE INDEX IF NOT EXISTS "HandoverRequest_collectorId_status_createdAt_idx" ON "HandoverRequest"("collectorId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "HandoverRequest_status_createdAt_idx" ON "HandoverRequest"("status", "createdAt");
