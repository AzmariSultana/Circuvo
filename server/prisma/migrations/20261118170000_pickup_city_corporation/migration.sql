-- Where a pickup happened, so city corporation figures follow the household, not the collector.
ALTER TABLE "PickupRequest" ADD COLUMN "cityCorporation" "CityCorporation";
CREATE INDEX "PickupRequest_cityCorporation_status_createdAt_idx" ON "PickupRequest"("cityCorporation", "status", "createdAt");
