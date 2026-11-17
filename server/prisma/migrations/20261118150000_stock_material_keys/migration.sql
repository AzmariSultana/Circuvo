-- Stock carries the sub-type (copper is not priced like iron); existing rows keep their family key.
ALTER TABLE "CollectorStock" ALTER COLUMN "material" TYPE TEXT USING "material"::text;
ALTER TABLE "DealerInventory" ALTER COLUMN "material" TYPE TEXT USING "material"::text;
