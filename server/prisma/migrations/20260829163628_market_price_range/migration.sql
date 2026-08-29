-- Replace ScrapMarketPrice.pricePerKg (single fixed price) with a range
-- (pricePerKgMin, pricePerKgMax), preserving existing rows by seeding both
-- bounds from the current fixed price.
ALTER TABLE "ScrapMarketPrice" ADD COLUMN "pricePerKgMin" DOUBLE PRECISION;
ALTER TABLE "ScrapMarketPrice" ADD COLUMN "pricePerKgMax" DOUBLE PRECISION;

UPDATE "ScrapMarketPrice" SET "pricePerKgMin" = "pricePerKg", "pricePerKgMax" = "pricePerKg";

ALTER TABLE "ScrapMarketPrice" ALTER COLUMN "pricePerKgMin" SET NOT NULL;
ALTER TABLE "ScrapMarketPrice" ALTER COLUMN "pricePerKgMax" SET NOT NULL;

ALTER TABLE "ScrapMarketPrice" DROP COLUMN "pricePerKg";
