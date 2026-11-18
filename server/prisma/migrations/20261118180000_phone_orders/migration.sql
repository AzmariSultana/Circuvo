-- Orders placed by the call center on behalf of a caller.
ALTER TABLE "PickupRequest" ADD COLUMN "placedByAdminId" TEXT;
