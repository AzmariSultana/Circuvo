-- CreateTable
CREATE TABLE "_PreferredPickupCollectors" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "_PreferredPickupCollectors_AB_unique" ON "_PreferredPickupCollectors"("A", "B");

-- CreateIndex
CREATE INDEX "_PreferredPickupCollectors_B_index" ON "_PreferredPickupCollectors"("B");

-- AddForeignKey
ALTER TABLE "_PreferredPickupCollectors" ADD CONSTRAINT "_PreferredPickupCollectors_A_fkey" FOREIGN KEY ("A") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PreferredPickupCollectors" ADD CONSTRAINT "_PreferredPickupCollectors_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: carry every existing single preferredCollectorId into the new
-- many-to-many join table before the column is dropped, so pre-existing
-- targeted pickups keep their preferred collector.
INSERT INTO "_PreferredPickupCollectors" ("A", "B")
SELECT "id", "preferredCollectorId" FROM "PickupRequest" WHERE "preferredCollectorId" IS NOT NULL;

-- AlterTable
ALTER TABLE "PickupRequest" DROP COLUMN "preferredCollectorId";
