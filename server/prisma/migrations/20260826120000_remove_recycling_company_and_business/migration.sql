-- DropTable
DROP TABLE IF EXISTS "BusinessProfile";

-- DropTable
DROP TABLE IF EXISTS "RecyclingCompanyProfile";

-- Remove 'RECYCLING_COMPANY' from the "Role" enum
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'Role' AND e.enumlabel = 'RECYCLING_COMPANY'
  ) THEN
    ALTER TYPE "Role" RENAME TO "Role_old";
    CREATE TYPE "Role" AS ENUM ('USER', 'COLLECTOR', 'ADMIN');
    ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
    ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role" USING ("role"::text::"Role");
    ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER';
    DROP TYPE "Role_old";
  END IF;
END $$;

-- Remove 'BUSINESS' from the "AccountType" enum
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'AccountType' AND e.enumlabel = 'BUSINESS'
  ) THEN
    ALTER TYPE "AccountType" RENAME TO "AccountType_old";
    CREATE TYPE "AccountType" AS ENUM ('HOUSEHOLD');
    ALTER TABLE "User" ALTER COLUMN "accountType" TYPE "AccountType" USING ("accountType"::text::"AccountType");
    DROP TYPE "AccountType_old";
  END IF;
END $$;
