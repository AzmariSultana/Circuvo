-- Consolidates 5 separate government-visibility toggles (personal details,
-- completed pickups, current stock, active/inactive status, and the
-- handover feature switch) into one showCollectorDetails master switch.
ALTER TABLE "GovernmentDataSharingSettings" DROP COLUMN "handoversEnabled",
DROP COLUMN "showCollectorPersonalDetails",
DROP COLUMN "showCollectorStatus",
DROP COLUMN "showCompletedPickups",
DROP COLUMN "showCurrentStock",
ADD COLUMN     "showCollectorDetails" BOOLEAN NOT NULL DEFAULT true;
