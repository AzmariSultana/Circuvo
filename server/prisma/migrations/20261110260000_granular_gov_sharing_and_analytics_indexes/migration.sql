-- Granular Government Data Sharing controls
ALTER TABLE "GovernmentDataSharingSettings"
  ADD COLUMN IF NOT EXISTS "showOverviewSummary" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showHotspotsAndTrends" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showHandovers" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showReportsExport" BOOLEAN NOT NULL DEFAULT true;

-- Scale indexes for municipal hotspot & handover keyset pagination
CREATE INDEX IF NOT EXISTS "PickupRequest_serviceArea_status_idx" ON "PickupRequest"("serviceArea", "status");
CREATE INDEX IF NOT EXISTS "HandoverRequest_createdAt_id_idx" ON "HandoverRequest"("createdAt", "id");
