-- Material catalogue: admin-managed material types under the fixed WasteCategory families.
-- Additive and backfilled: every existing pickup item gets materialKey = its family name.

-- CreateTable
CREATE TABLE "ScrapMaterial" (
    "key" TEXT NOT NULL,
    "family" "WasteCategory" NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "examplesBn" TEXT,
    "examplesEn" TEXT,
    "pricePerKgMin" DOUBLE PRECISION,
    "pricePerKgMax" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScrapMaterial_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "ScrapMaterial_family_isActive_idx" ON "ScrapMaterial"("family", "isActive");

-- Family defaults (key = family), prices copied from the existing price table.
INSERT INTO "ScrapMaterial" ("key", "family", "nameBn", "nameEn", "examplesBn", "examplesEn", "pricePerKgMin", "pricePerKgMax", "isActive", "sortOrder", "updatedAt")
SELECT v.key, v.key::"WasteCategory", v.name_bn, v.name_en, v.ex_bn, v.ex_en, p."pricePerKgMin", p."pricePerKgMax", v.active, v.sort, CURRENT_TIMESTAMP
FROM (VALUES
  ('PAPER',      'কাগজ / পত্রিকা',      'Paper / newspaper',  'পত্রিকা, বই, খাতা, কার্টন', 'Newspapers, books, cartons', true, 10),
  ('PLASTIC',    'প্লাস্টিক বোতল',       'Plastic bottles',    'পানির বোতল, কন্টেইনার',     'Water bottles, containers', true, 20),
  ('METAL',      'লোহা / টিন / ধাতু',    'Iron / tin / metal', 'লোহা, টিন, পুরনো হাঁড়ি',   'Iron, tin, old pots',       true, 30),
  ('GLASS',      'কাঁচের বোতল',          'Glass bottles',      'বোতল, বয়াম',                'Bottles, jars',             true, 40),
  ('ELECTRONIC', 'পুরনো ইলেকট্রনিক্স',   'Old electronics',    'মোবাইল, তার, ছোট যন্ত্র',    'Phones, cables, small devices', true, 50),
  ('OTHER',      'অন্যান্য',             'Other',              NULL,                         NULL,                        true, 60),
  ('ORGANIC',    'জৈব বর্জ্য',           'Organic waste',      NULL,                         NULL,                        false, 70)
) AS v(key, name_bn, name_en, ex_bn, ex_en, active, sort)
LEFT JOIN "ScrapMarketPrice" p ON p.category::text = v.key;

-- Common sub-materials, OFF and unpriced until an admin confirms real rates with collectors.
INSERT INTO "ScrapMaterial" ("key", "family", "nameBn", "nameEn", "examplesBn", "examplesEn", "isActive", "sortOrder", "updatedAt") VALUES
  ('PAPER_NEWSPAPER',     'PAPER',      'পত্রিকা',                    'Newspaper',             'পুরনো পত্রিকা',              'Old newspapers',               false, 11, CURRENT_TIMESTAMP),
  ('PAPER_BOOKS',         'PAPER',      'বই-খাতা',                    'Books & notebooks',     'বই, খাতা, অফিসের কাগজ',      'Books, notebooks, office paper', false, 12, CURRENT_TIMESTAMP),
  ('PAPER_CARTON',        'PAPER',      'কার্টন / কার্ডবোর্ড',          'Cartons & cardboard',   'বাক্স, কার্টন',               'Boxes, cartons',               false, 13, CURRENT_TIMESTAMP),
  ('PLASTIC_PET',         'PLASTIC',    'পানির ও কোমল পানীয়ের বোতল',  'Drink bottles (PET)',   'পানির বোতল, কোক-স্প্রাইটের বোতল', 'Water and soft-drink bottles', false, 21, CURRENT_TIMESTAMP),
  ('PLASTIC_HARD',        'PLASTIC',    'শক্ত প্লাস্টিক',              'Hard plastic',          'বালতি, চেয়ার, গামলা',         'Buckets, chairs, tubs',        false, 22, CURRENT_TIMESTAMP),
  ('METAL_IRON',          'METAL',      'লোহা',                       'Iron',                  'রড, পাইপ, পুরনো লোহা',        'Rods, pipes, scrap iron',      false, 31, CURRENT_TIMESTAMP),
  ('METAL_TIN',           'METAL',      'টিন',                        'Tin',                   'টিনের চাল, কৌটা',             'Tin sheets, cans',             false, 32, CURRENT_TIMESTAMP),
  ('METAL_ALUMINIUM',     'METAL',      'অ্যালুমিনিয়াম',               'Aluminium',             'হাঁড়ি-পাতিল, ক্যান',          'Pots, cans',                   false, 33, CURRENT_TIMESTAMP),
  ('METAL_COPPER',        'METAL',      'তামা',                       'Copper',                'তামার তার',                  'Copper wire',                  false, 34, CURRENT_TIMESTAMP),
  ('METAL_BRASS',         'METAL',      'পিতল',                       'Brass',                 'পিতলের বাসন, কল',            'Brass utensils, taps',         false, 35, CURRENT_TIMESTAMP),
  ('METAL_STEEL',         'METAL',      'স্টিল',                      'Stainless steel',       'স্টিলের বাসন',               'Steel utensils',               false, 36, CURRENT_TIMESTAMP),
  ('ELECTRONIC_MOBILE',   'ELECTRONIC', 'পুরনো মোবাইল',               'Old phones',            NULL,                         NULL,                           false, 51, CURRENT_TIMESTAMP),
  ('ELECTRONIC_COMPUTER', 'ELECTRONIC', 'কম্পিউটার / ল্যাপটপ',         'Computers & laptops',   NULL,                         NULL,                           false, 52, CURRENT_TIMESTAMP),
  ('ELECTRONIC_CABLE',    'ELECTRONIC', 'তার / ক্যাবল',               'Wires & cables',        NULL,                         NULL,                           false, 53, CURRENT_TIMESTAMP);

-- Items: add the key, backfill from the family, then enforce it.
ALTER TABLE "PickupRequestItem" ADD COLUMN "materialKey" TEXT;
UPDATE "PickupRequestItem" SET "materialKey" = "category"::text;
ALTER TABLE "PickupRequestItem" ALTER COLUMN "materialKey" SET NOT NULL;

DROP INDEX "PickupRequestItem_pickupRequestId_category_key";
CREATE UNIQUE INDEX "PickupRequestItem_pickupRequestId_materialKey_key" ON "PickupRequestItem"("pickupRequestId", "materialKey");
