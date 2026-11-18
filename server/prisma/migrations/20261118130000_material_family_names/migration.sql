-- One family name everywhere (landing, home, sell, staff, mobile). Family-default names are fixed; examples come from here.
UPDATE "ScrapMaterial" SET "nameBn" = v.bn, "nameEn" = v.en, "examplesBn" = v.exbn, "examplesEn" = v.exen, "updatedAt" = NOW()
FROM (VALUES
  ('PAPER', 'কাগজ / পত্রিকা', 'Paper & newspaper', 'পত্রিকা, বই, ম্যাগাজিন, অফিসের কাগজ', 'Newspapers, books, magazines, office paper'),
  ('PLASTIC', 'প্লাস্টিক', 'Plastic', 'পানির বোতল, কন্টেইনার, প্যাকেট, জগ', 'Water bottles, containers, packaging, jugs'),
  ('METAL', 'লোহা / টিন / ধাতু', 'Iron, tin & metal', 'পাইপ, ক্যান, হাঁড়ি-পাতিল, তার, পুরনো লোহা', 'Pipes, cans, utensils, wires, scrap metal'),
  ('GLASS', 'কাঁচের বোতল ও বয়াম', 'Glass bottles & jars', 'পানীয়ের বোতল, বয়াম, না-ভাঙা কাঁচের জিনিস', 'Drink bottles, jars, unbroken glassware'),
  ('ELECTRONIC', 'পুরনো ইলেকট্রনিক্স', 'Old electronics', 'পুরনো মোবাইল, তার, ছোট যন্ত্রপাতি, সার্কিট বোর্ড', 'Old phones, cables, small appliances, circuit boards'),
  ('ORGANIC', 'জৈব বর্জ্য', 'Organic waste', NULL, NULL),
  ('OTHER', 'অন্যান্য', 'Other', 'অন্যান্য রিসাইক্লিংযোগ্য জিনিস, কালেক্টর বাছাই করবেন', 'Mixed recyclable items the collector will sort')
) AS v(key, bn, en, exbn, exen)
WHERE "ScrapMaterial"."key" = v.key;
