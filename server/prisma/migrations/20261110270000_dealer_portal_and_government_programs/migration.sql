-- Add DEALER role to Role enum
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'DEALER';

-- Add isAvailable flag to CollectorProfile
ALTER TABLE "CollectorProfile" ADD COLUMN IF NOT EXISTS "isAvailable" BOOLEAN NOT NULL DEFAULT true;

-- Create DealerProfile table
CREATE TABLE IF NOT EXISTS "DealerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL DEFAULT '',
    "businessType" TEXT NOT NULL DEFAULT 'SCRAP_DEALER',
    "tradeLicenseNumber" TEXT NOT NULL DEFAULT '',
    "serviceArea" TEXT NOT NULL DEFAULT '',
    "formattedAddress" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "acceptedCategories" "WasteCategory"[] DEFAULT ARRAY[]::"WasteCategory"[],
    "buyingRates" JSONB,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verificationDocumentUrl" TEXT,
    "verificationReviewedAt" TIMESTAMP(3),
    "verificationReviewedByAdminId" TEXT,
    "verificationRejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealerProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DealerProfile_userId_key" ON "DealerProfile"("userId");
CREATE INDEX IF NOT EXISTS "DealerProfile_verificationStatus_updatedAt_idx" ON "DealerProfile"("verificationStatus", "updatedAt");
CREATE INDEX IF NOT EXISTS "DealerProfile_verificationStatus_createdAt_idx" ON "DealerProfile"("verificationStatus", "createdAt");

ALTER TABLE "DealerProfile" ADD CONSTRAINT "DealerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerProfile" ADD CONSTRAINT "DealerProfile_verificationReviewedByAdminId_fkey" FOREIGN KEY ("verificationReviewedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Create DealerTransaction table (Pathway A: Commercial Collector-to-Dealer Sales)
CREATE TABLE IF NOT EXISTS "DealerTransaction" (
    "id" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PENDING',
    "totalWeightKg" DOUBLE PRECISION NOT NULL,
    "totalAmountBdt" DOUBLE PRECISION NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "materials" JSONB NOT NULL,
    "notes" TEXT,
    "rejectionReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealerTransaction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "DealerTransaction_collectorId_status_createdAt_idx" ON "DealerTransaction"("collectorId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "DealerTransaction_dealerId_status_createdAt_idx" ON "DealerTransaction"("dealerId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "DealerTransaction_status_createdAt_idx" ON "DealerTransaction"("status", "createdAt");

ALTER TABLE "DealerTransaction" ADD CONSTRAINT "DealerTransaction_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerTransaction" ADD CONSTRAINT "DealerTransaction_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create GovernmentProgram table (Authorized Municipal Collection Programs)
CREATE TABLE IF NOT EXISTS "GovernmentProgram" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "agency" TEXT NOT NULL,
    "cityCorporation" "CityCorporation",
    "targetArea" TEXT NOT NULL,
    "targetWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 500,
    "collectedWeightKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ONGOING',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GovernmentProgram_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GovernmentProgram_status_startDate_idx" ON "GovernmentProgram"("status", "startDate");
CREATE INDEX IF NOT EXISTS "GovernmentProgram_cityCorporation_status_idx" ON "GovernmentProgram"("cityCorporation", "status");
