-- CreateEnum
CREATE TYPE "MaterialGrade" AS ENUM ('A', 'B', 'C');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "HandoverStatus" ADD VALUE 'UNDER_REVIEW';
ALTER TYPE "HandoverStatus" ADD VALUE 'AUTHORIZED';
ALTER TYPE "HandoverStatus" ADD VALUE 'SCHEDULED';
ALTER TYPE "HandoverStatus" ADD VALUE 'IN_TRANSIT';
ALTER TYPE "HandoverStatus" ADD VALUE 'RECEIVED';
ALTER TYPE "HandoverStatus" ADD VALUE 'DISPUTED';
ALTER TYPE "HandoverStatus" ADD VALUE 'CLOSED';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "termsVersion" TEXT;

-- AlterTable
ALTER TABLE "PickupRequestItem" ADD COLUMN     "grade" "MaterialGrade";

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "platformFeeBdt" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ScrapMarketPrice" ADD COLUMN     "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedById" TEXT;

-- AlterTable
ALTER TABLE "HandoverRequest" ADD COLUMN     "discrepancyNote" TEXT,
ADD COLUMN     "documentUrls" JSONB,
ADD COLUMN     "facilityId" TEXT,
ADD COLUMN     "programId" TEXT,
ADD COLUMN     "receivedMaterials" JSONB,
ADD COLUMN     "receivedWeightKg" DOUBLE PRECISION,
ADD COLUMN     "receivingOfficerName" TEXT,
ADD COLUMN     "scheduledFor" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AdminAuditLog" ADD COLUMN     "actorRole" TEXT;

-- AlterTable
ALTER TABLE "DealerTransaction" ADD COLUMN     "collectorAgreedAt" TIMESTAMP(3),
ADD COLUMN     "initiatedBy" TEXT NOT NULL DEFAULT 'COLLECTOR',
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "platformFeeBdt" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "receivedMaterials" JSONB,
ADD COLUMN     "receivedWeightKg" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "GovernmentProgram" ADD COLUMN     "categories" "WasteCategory"[] DEFAULT ARRAY[]::"WasteCategory"[];

-- CreateTable
CREATE TABLE "HandoverEvent" (
    "id" TEXT NOT NULL,
    "handoverId" TEXT NOT NULL,
    "status" "HandoverStatus" NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HandoverEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GovernmentFacility" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "facilityType" TEXT NOT NULL DEFAULT 'COLLECTION_POINT',
    "cityCorporation" "CityCorporation" NOT NULL,
    "ward" TEXT,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "acceptedCategories" "WasteCategory"[] DEFAULT ARRAY[]::"WasteCategory"[],
    "contactName" TEXT,
    "contactPhone" TEXT,
    "agreementReference" TEXT,
    "agreementDocumentUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GovernmentFacility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstitutionalPartner" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "partnerType" TEXT NOT NULL DEFAULT 'NGO',
    "cityCorporation" "CityCorporation",
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "agreementReference" TEXT,
    "agreementDocumentUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstitutionalPartner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapCategorySetting" (
    "category" "WasteCategory" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isRestricted" BOOLEAN NOT NULL DEFAULT false,
    "restrictionNote" TEXT,
    "gradeGuide" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScrapCategorySetting_pkey" PRIMARY KEY ("category")
);

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "householdFeePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dealerFeePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealerInventory" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "material" "WasteCategory" NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "acquisitionCostBdt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storageLocation" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealerInventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundRequest" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "organizationName" TEXT,
    "organizationType" TEXT,
    "contactName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "cityCorporation" "CityCorporation",
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "handledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InboundRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ProgramPartners" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE INDEX "HandoverEvent_handoverId_createdAt_idx" ON "HandoverEvent"("handoverId", "createdAt");

-- CreateIndex
CREATE INDEX "GovernmentFacility_cityCorporation_isActive_idx" ON "GovernmentFacility"("cityCorporation", "isActive");

-- CreateIndex
CREATE INDEX "InstitutionalPartner_cityCorporation_status_idx" ON "InstitutionalPartner"("cityCorporation", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DealerInventory_dealerId_material_key" ON "DealerInventory"("dealerId", "material");

-- CreateIndex
CREATE INDEX "InboundRequest_kind_status_createdAt_idx" ON "InboundRequest"("kind", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "_ProgramPartners_AB_unique" ON "_ProgramPartners"("A", "B");

-- CreateIndex
CREATE INDEX "_ProgramPartners_B_index" ON "_ProgramPartners"("B");

-- AddForeignKey
ALTER TABLE "HandoverRequest" ADD CONSTRAINT "HandoverRequest_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "GovernmentFacility"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverRequest" ADD CONSTRAINT "HandoverRequest_programId_fkey" FOREIGN KEY ("programId") REFERENCES "GovernmentProgram"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverEvent" ADD CONSTRAINT "HandoverEvent_handoverId_fkey" FOREIGN KEY ("handoverId") REFERENCES "HandoverRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerInventory" ADD CONSTRAINT "DealerInventory_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProgramPartners" ADD CONSTRAINT "_ProgramPartners_A_fkey" FOREIGN KEY ("A") REFERENCES "GovernmentProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProgramPartners" ADD CONSTRAINT "_ProgramPartners_B_fkey" FOREIGN KEY ("B") REFERENCES "InstitutionalPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

