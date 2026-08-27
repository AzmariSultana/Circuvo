-- AlterTable
-- Removes "smsNotificationsEnabled" on User. No SMS toggle has ever existed
-- in the user or collector profile UI (both only expose email toggles);
-- the only code path that ever wrote this field was the account-deletion
-- anonymization block, which set it to false. Verified against production
-- data: 8 of 28 users have a non-default (false) value, and all 8 are
-- anonymized "Deleted user" accounts — zero real users ever set this via
-- a real notification preference. Same pattern as the loadSize removal.
ALTER TABLE "User" DROP COLUMN IF EXISTS "smsNotificationsEnabled";

-- AlterTable
-- Removes "timeSlotEnd" on PickupRequest. Already marked @ignore in
-- schema.prisma with zero references anywhere in server/src and no
-- corresponding validation-schema field — no live code path reads or
-- writes it. Verified against production data: 18 of 59 rows carry a
-- non-null value, stale data left over from a since-removed code path.
ALTER TABLE "PickupRequest" DROP COLUMN IF EXISTS "timeSlotEnd";
