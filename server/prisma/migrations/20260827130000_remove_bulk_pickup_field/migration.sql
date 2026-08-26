-- AlterTable
-- Removes the unused "isBulk" flag on PickupRequest. Verified against
-- production data before writing this migration: zero rows had isBulk = true,
-- and no live code path ever set it, so this drops no in-use data.
ALTER TABLE "PickupRequest" DROP COLUMN IF EXISTS "isBulk";
