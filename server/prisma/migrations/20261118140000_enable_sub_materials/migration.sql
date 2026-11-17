-- Switch on the sub-types shops pay clearly more (or less) for, with starting Dhaka rates (taka per kg).
-- Admins adjust these in Settings > Categories. Iron, tin, steel, newspaper, books, hard plastic and devices stay
-- under their family tile so the sell page keeps about a dozen choices.
UPDATE "ScrapMaterial" SET "isActive" = true, "pricePerKgMin" = v.min, "pricePerKgMax" = v.max, "updatedAt" = NOW()
FROM (VALUES
  ('PAPER_CARTON',     8::float8,  11::float8),
  ('PLASTIC_PET',      20,  28),
  ('METAL_ALUMINIUM',  140, 180),
  ('METAL_COPPER',     650, 800),
  ('METAL_BRASS',      400, 500)
) AS v(key, min, max)
WHERE "ScrapMaterial"."key" = v.key AND "ScrapMaterial"."pricePerKgMin" IS NULL;

-- Family examples no longer list what now has its own tile.
UPDATE "ScrapMaterial" SET "examplesBn" = v.bn, "examplesEn" = v.en, "updatedAt" = NOW()
FROM (VALUES
  ('PAPER',   'পত্রিকা, বই, খাতা, অফিসের কাগজ', 'Newspapers, books, notebooks, office paper'),
  ('PLASTIC', 'বালতি, গামলা, কন্টেইনার, জগ',      'Buckets, tubs, containers, jugs'),
  ('METAL',   'রড, পাইপ, টিন, স্টিলের বাসন, পুরনো লোহা', 'Rods, pipes, tin, steel utensils, scrap iron')
) AS v(key, bn, en)
WHERE "ScrapMaterial"."key" = v.key;
