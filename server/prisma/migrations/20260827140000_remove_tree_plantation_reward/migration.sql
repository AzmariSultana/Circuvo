-- AlterTable
-- Removes the Tree Plantation reward: a discontinued reward tier (product
-- decision, not a bug) along with the sustainability-certificate field that
-- only existed to support it. No live UI ever exposed a way to claim it.
ALTER TABLE "User" DROP COLUMN IF EXISTS "lastTreePlantationClaimDate";
ALTER TABLE "User" DROP COLUMN IF EXISTS "nextTreePlantationEligibleDate";
ALTER TABLE "User" DROP COLUMN IF EXISTS "sustainabilityCertificateUrl";
ALTER TABLE "User" DROP COLUMN IF EXISTS "treePlantationClaimed";
