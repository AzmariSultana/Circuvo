-- AlterTable
-- Removes the "loadSize" bucket-size field on PickupRequestItem and its
-- LoadSize enum. Verified against production data before writing this
-- migration: 47 of 67 rows have loadSize set, but every single one is
-- "SMALL", dated 2026-08-14 to 2026-08-22 — traced to commit a045f54
-- (2026-08-22), which removed a line hardcoding
-- `loadSize: "SMALL" as LoadSize, // Keeping enum for backward compatibility`
-- on every submitted item regardless of user input. No real bucket
-- selection ever happened; this is a zero-information placeholder stub,
-- not user data. No frontend has sent loadSize since that commit, and
-- the quantity/unit input model it was "backward compatible" with has
-- fully superseded it.
ALTER TABLE "PickupRequestItem" DROP COLUMN IF EXISTS "loadSize";
DROP TYPE IF EXISTS "LoadSize";
