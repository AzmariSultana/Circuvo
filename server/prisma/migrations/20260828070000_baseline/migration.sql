-- Baseline migration. The previous migration history had drifted badly from
-- reality: many schema changes over time were applied directly to the
-- database (db push) rather than through `prisma migrate`, so replaying the
-- old migration folder from empty no longer reproduced the real schema (it
-- failed partway through, and even after patching the failures it still
-- landed tens of tables and columns short of what schema.prisma declares).
--
-- This migration replaces that entire history with a single script generated
-- from the current schema.prisma (`prisma migrate diff --from-empty
-- --to-schema-datamodel prisma/schema.prisma --script`), verified to produce
-- a database with zero drift against schema.prisma. It was never executed
-- against the existing production database — production already has this
-- exact shape, so it was marked applied there via `prisma migrate resolve
-- --applied` (bookkeeping only, no SQL run). Fresh environments (new dev
-- machines, CI, disaster recovery) get this schema in one step instead of
-- replaying 40+ increasingly unreliable historical migrations.

-- CreateEnum
CREATE TYPE "UpdateStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PickupStopReason" AS ENUM ('UNABLE_TO_COMPLETE', 'CUSTOMER_UNAVAILABLE', 'VEHICLE_PROBLEM', 'EMERGENCY', 'ROUTE_SCHEDULING_ISSUE', 'OTHER');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'COLLECTOR', 'ADMIN', 'GOVERNMENT');

-- CreateEnum
CREATE TYPE "CityCorporation" AS ENUM ('DNCC', 'DSCC');

-- CreateEnum
CREATE TYPE "MembershipLevel" AS ENUM ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM');

-- CreateEnum
CREATE TYPE "PlatinumGift" AS ENUM ('TREE_SAPLING', 'ECO_TOTE_BAG', 'REUSABLE_WATER_BOTTLE');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('HOUSEHOLD');

-- CreateEnum
CREATE TYPE "OAuthProvider" AS ENUM ('GOOGLE');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('BICYCLE_VAN', 'MOTORCYCLE_VAN', 'PICKUP_TRUCK', 'TRUCK');

-- CreateEnum
CREATE TYPE "RoutePlanStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RouteStopStatus" AS ENUM ('QUEUED', 'VISITED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "WasteCategory" AS ENUM ('PLASTIC', 'PAPER', 'ORGANIC', 'GLASS', 'METAL', 'ELECTRONIC', 'OTHER');

-- CreateEnum
CREATE TYPE "PickupStatus" AS ENUM ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'COMPLETED', 'CANCELLED', 'VERIFYING_WEIGHTS');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "WasteAnalysisReviewStatus" AS ENUM ('PENDING', 'REVIEWED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "WasteItemCondition" AS ENUM ('NEW', 'LIGHTLY_USED', 'MODERATELY_USED', 'HEAVILY_USED', 'DAMAGED', 'BROKEN', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "WasteUsagePeriod" AS ENUM ('UNDER_6_MONTHS', 'SIX_MONTHS_TO_1_YEAR', 'ONE_TO_3_YEARS', 'THREE_TO_5_YEARS', 'OVER_5_YEARS', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PICKUP_STATUS_UPDATE', 'OFFER_RECEIVED', 'REMINDER', 'VERIFICATION_UPDATE', 'COMPLAINT_UPDATE', 'GENERIC', 'ROUTE_UPDATE');

-- CreateEnum
CREATE TYPE "GreenPointsTransactionType" AS ENUM ('EARNED', 'REDEEMED');

-- CreateEnum
CREATE TYPE "TransactionCategory" AS ENUM ('PICKUP', 'BONUS', 'REFERRAL', 'LOYALTY', 'REDEMPTION', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('SSLCOMMERZ', 'COD', 'NOT_SELECTED', 'CASH', 'CARD', 'MOBILE_BANKING');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "MobileUploadStatus" AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT,
    "fullName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "isEmailVerified" BOOLEAN NOT NULL DEFAULT false,
    "isBanned" BOOLEAN NOT NULL DEFAULT false,
    "bannedAt" TIMESTAMP(3),
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "accountType" "AccountType",
    "avatarUrl" TEXT,
    "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "formattedAddress" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "placeId" TEXT,
    "greenPointsBalance" INTEGER NOT NULL DEFAULT 0,
    "discountCouponClaimed" BOOLEAN NOT NULL DEFAULT false,
    "giftClaimDate" TIMESTAMP(3),
    "giftClaimed" BOOLEAN NOT NULL DEFAULT false,
    "lastDiscountClaimDate" TIMESTAMP(3),
    "membershipBadge" TEXT NOT NULL DEFAULT 'Bronze Badge',
    "membershipLevel" "MembershipLevel" NOT NULL DEFAULT 'BRONZE',
    "milestonesClaimed" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "nextDiscountEligibleDate" TIMESTAMP(3),
    "nextGiftEligibleDate" TIMESTAMP(3),
    "referralCode" TEXT,
    "referralPointsEarned" INTEGER NOT NULL DEFAULT 0,
    "referralRewardClaimed" BOOLEAN NOT NULL DEFAULT false,
    "referredById" TEXT,
    "selectedGift" "PlatinumGift",
    "successfulReferrals" INTEGER NOT NULL DEFAULT 0,
    "totalGreenPoints" INTEGER NOT NULL DEFAULT 0,
    "emailVerificationReminderSentAt" TIMESTAMP(3),
    "rewardsEmailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "cityCorporation" "CityCorporation",

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OAuthAccount" (
    "id" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OAuthAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerificationCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailVerificationCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PasswordResetCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedByTokenId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectorProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "licenseNumber" TEXT NOT NULL DEFAULT '',
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verificationDocumentUrl" TEXT,
    "verificationReviewedAt" TIMESTAMP(3),
    "verificationReviewedByAdminId" TEXT,
    "verificationRejectionReason" TEXT,
    "averageRating" DOUBLE PRECISION,
    "totalRatings" INTEGER NOT NULL DEFAULT 0,
    "lastKnownLatitude" DOUBLE PRECISION,
    "lastKnownLongitude" DOUBLE PRECISION,
    "lastLocationUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "serviceArea" TEXT NOT NULL DEFAULT '',
    "vehicleNumber" TEXT NOT NULL DEFAULT '',
    "serviceAreaPlaceId" TEXT,
    "serviceAreaLatitude" DOUBLE PRECISION,
    "serviceAreaLongitude" DOUBLE PRECISION,
    "serviceAreaRadiusKm" DOUBLE PRECISION,
    "nidNumber" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "CollectorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectorProfileUpdateRequest" (
    "id" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "status" "UpdateStatus" NOT NULL DEFAULT 'PENDING',
    "requestedChanges" JSONB NOT NULL,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,

    CONSTRAINT "CollectorProfileUpdateRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupRequest" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "assignedCollectorId" TEXT,
    "timeSlotStart" TIMESTAMP(3) NOT NULL,
    "status" "PickupStatus" NOT NULL DEFAULT 'PENDING',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "pickupFormattedAddress" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "isExclusiveToPreferred" BOOLEAN NOT NULL DEFAULT false,
    "serviceArea" TEXT,
    "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "wasteDescription" TEXT,
    "wasteAnalysisId" TEXT,
    "stoppedAt" TIMESTAMP(3),

    CONSTRAINT "PickupRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupStopEvent" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "reason" "PickupStopReason" NOT NULL,
    "customReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PickupStopEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupRequestItem" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "category" "WasteCategory" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "exactWeightKg" DOUBLE PRECISION,
    "quantity" DOUBLE PRECISION,
    "quantityUnit" TEXT,

    CONSTRAINT "PickupRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "bidAmount" DOUBLE PRECISION NOT NULL,
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "message" TEXT,
    "bidAmountsPerKg" JSONB,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupTrackingEvent" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "status" "PickupStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PickupTrackingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeightRecord" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "estimatedMinKg" DOUBLE PRECISION NOT NULL,
    "estimatedMaxKg" DOUBLE PRECISION NOT NULL,
    "exactWeightKg" DOUBLE PRECISION,
    "loggedAt" TIMESTAMP(3),
    "loggedByCollectorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeightRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rating" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT,
    "raterId" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Complaint" (
    "id" TEXT NOT NULL,
    "pickupRequestId" TEXT,
    "complainantId" TEXT NOT NULL,
    "againstUserId" TEXT,
    "description" TEXT NOT NULL,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
    "resolutionNotes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "relatedPickupRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WasteAnalysisReport" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "visionLabels" JSONB,
    "suggestedCategory" "WasteCategory",
    "confidence" DOUBLE PRECISION,
    "aiSummary" TEXT,
    "needsAdminReview" BOOLEAN NOT NULL DEFAULT false,
    "reviewReason" TEXT,
    "reviewStatus" "WasteAnalysisReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedAt" TIMESTAMP(3),
    "reviewedByAdminId" TEXT,
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "additionalQuestions" JSONB,
    "environmentalImpactStatement" TEXT,
    "estimatedCo2BenefitKg" DOUBLE PRECISION,
    "estimatedLandfillDiversionKg" DOUBLE PRECISION,
    "estimatedValueBasis" TEXT,
    "estimatedScrapValue" DOUBLE PRECISION,
    "estimatedValueMax" DOUBLE PRECISION,
    "estimatedValueMin" DOUBLE PRECISION,
    "isRecyclable" BOOLEAN,
    "objectType" TEXT,
    "preparationTip" TEXT,
    "recyclabilityLevel" TEXT,
    "recyclabilityReason" TEXT,
    "userAnswers" JSONB,
    "visibleDamage" TEXT,
    "visualCondition" TEXT,

    CONSTRAINT "WasteAnalysisReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GreenPointsTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pickupRequestId" TEXT,
    "points" INTEGER NOT NULL,
    "type" "GreenPointsTransactionType" NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "basePoints" INTEGER,
    "bonusPoints" INTEGER,
    "category" "TransactionCategory" NOT NULL DEFAULT 'OTHER',
    "rewardReason" JSONB,
    "totalPoints" INTEGER,

    CONSTRAINT "GreenPointsTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutePlan" (
    "id" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "status" "RoutePlanStatus" NOT NULL DEFAULT 'ACTIVE',
    "originLatitude" DOUBLE PRECISION NOT NULL,
    "originLongitude" DOUBLE PRECISION NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoutePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteStop" (
    "id" TEXT NOT NULL,
    "routePlanId" TEXT NOT NULL,
    "pickupRequestId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" "RouteStopStatus" NOT NULL DEFAULT 'QUEUED',
    "visitedAt" TIMESTAMP(3),
    "skippedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RouteStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "pickupId" TEXT,
    "customerId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MobileUploadSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" "MobileUploadStatus" NOT NULL DEFAULT 'PENDING',
    "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MobileUploadSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapMarketPrice" (
    "id" TEXT NOT NULL,
    "category" "WasteCategory" NOT NULL,
    "pricePerKg" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScrapMarketPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeocodeCache" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "formattedAddress" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeocodeCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GovernmentDataSharingSettings" (
    "showCollectorPersonalDetails" BOOLEAN NOT NULL DEFAULT true,
    "showCompletedPickups" BOOLEAN NOT NULL DEFAULT true,
    "showCurrentStock" BOOLEAN NOT NULL DEFAULT true,
    "handoversEnabled" BOOLEAN NOT NULL DEFAULT true,
    "showCollectorStatus" BOOLEAN NOT NULL DEFAULT true,
    "showWasteAnalysisReport" BOOLEAN NOT NULL DEFAULT true,
    "id" TEXT NOT NULL DEFAULT 'default',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GovernmentDataSharingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemFeedback" (
    "id" TEXT NOT NULL,
    "willUse" TEXT NOT NULL,
    "helpInRealLife" INTEGER NOT NULL,
    "positiveImpact" INTEGER NOT NULL,
    "suggestions" TEXT,
    "dislikes" TEXT,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectorStock" (
    "id" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "material" "WasteCategory" NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollectorStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HandoverRequest" (
    "id" TEXT NOT NULL,
    "collectorId" TEXT NOT NULL,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PENDING',
    "totalWeightKg" DOUBLE PRECISION NOT NULL,
    "materials" JSONB NOT NULL,
    "rejectionReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HandoverRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_IgnoredPickups" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "_PreferredPickupCollectors" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- CreateIndex
CREATE INDEX "OAuthAccount_userId_idx" ON "OAuthAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthAccount_provider_providerAccountId_key" ON "OAuthAccount"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthAccount_userId_provider_key" ON "OAuthAccount"("userId", "provider");

-- CreateIndex
CREATE INDEX "EmailVerificationCode_userId_idx" ON "EmailVerificationCode"("userId");

-- CreateIndex
CREATE INDEX "PasswordResetCode_userId_idx" ON "PasswordResetCode"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CollectorProfile_userId_key" ON "CollectorProfile"("userId");

-- CreateIndex
CREATE INDEX "CollectorProfileUpdateRequest_collectorId_idx" ON "CollectorProfileUpdateRequest"("collectorId");

-- CreateIndex
CREATE INDEX "CollectorProfileUpdateRequest_status_idx" ON "CollectorProfileUpdateRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PickupRequest_wasteAnalysisId_key" ON "PickupRequest"("wasteAnalysisId");

-- CreateIndex
CREATE INDEX "PickupRequest_status_idx" ON "PickupRequest"("status");

-- CreateIndex
CREATE INDEX "PickupRequest_assignedCollectorId_idx" ON "PickupRequest"("assignedCollectorId");

-- CreateIndex
CREATE INDEX "PickupRequest_requesterId_createdAt_idx" ON "PickupRequest"("requesterId", "createdAt");

-- CreateIndex
CREATE INDEX "PickupStopEvent_pickupRequestId_idx" ON "PickupStopEvent"("pickupRequestId");

-- CreateIndex
CREATE INDEX "PickupRequestItem_pickupRequestId_idx" ON "PickupRequestItem"("pickupRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "PickupRequestItem_pickupRequestId_category_key" ON "PickupRequestItem"("pickupRequestId", "category");

-- CreateIndex
CREATE INDEX "Offer_collectorId_idx" ON "Offer"("collectorId");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_pickupRequestId_collectorId_key" ON "Offer"("pickupRequestId", "collectorId");

-- CreateIndex
CREATE INDEX "PickupTrackingEvent_pickupRequestId_idx" ON "PickupTrackingEvent"("pickupRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "WeightRecord_pickupRequestId_key" ON "WeightRecord"("pickupRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "Rating_pickupRequestId_key" ON "Rating"("pickupRequestId");

-- CreateIndex
CREATE INDEX "Complaint_status_idx" ON "Complaint"("status");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");

-- CreateIndex
CREATE INDEX "WasteAnalysisReport_reviewStatus_idx" ON "WasteAnalysisReport"("reviewStatus");

-- CreateIndex
CREATE INDEX "GreenPointsTransaction_userId_idx" ON "GreenPointsTransaction"("userId");

-- CreateIndex
CREATE INDEX "GreenPointsTransaction_userId_createdAt_idx" ON "GreenPointsTransaction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "RoutePlan_collectorId_status_idx" ON "RoutePlan"("collectorId", "status");

-- CreateIndex
CREATE INDEX "RouteStop_routePlanId_sequence_idx" ON "RouteStop"("routePlanId", "sequence");

-- CreateIndex
CREATE INDEX "RouteStop_pickupRequestId_idx" ON "RouteStop"("pickupRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "RouteStop_routePlanId_pickupRequestId_key" ON "RouteStop"("routePlanId", "pickupRequestId");

-- CreateIndex
CREATE INDEX "Message_senderId_receiverId_idx" ON "Message"("senderId", "receiverId");

-- CreateIndex
CREATE INDEX "Message_createdAt_idx" ON "Message"("createdAt");

-- CreateIndex
CREATE INDEX "Payment_customerId_idx" ON "Payment"("customerId");

-- CreateIndex
CREATE INDEX "Payment_payerId_idx" ON "Payment"("payerId");

-- CreateIndex
CREATE UNIQUE INDEX "MobileUploadSession_tokenHash_key" ON "MobileUploadSession"("tokenHash");

-- CreateIndex
CREATE INDEX "MobileUploadSession_userId_idx" ON "MobileUploadSession"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ScrapMarketPrice_category_key" ON "ScrapMarketPrice"("category");

-- CreateIndex
CREATE UNIQUE INDEX "GeocodeCache_placeId_key" ON "GeocodeCache"("placeId");

-- CreateIndex
CREATE INDEX "CollectorStock_collectorId_idx" ON "CollectorStock"("collectorId");

-- CreateIndex
CREATE UNIQUE INDEX "CollectorStock_collectorId_material_key" ON "CollectorStock"("collectorId", "material");

-- CreateIndex
CREATE INDEX "HandoverRequest_collectorId_idx" ON "HandoverRequest"("collectorId");

-- CreateIndex
CREATE INDEX "HandoverRequest_status_idx" ON "HandoverRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "_IgnoredPickups_AB_unique" ON "_IgnoredPickups"("A", "B");

-- CreateIndex
CREATE INDEX "_IgnoredPickups_B_index" ON "_IgnoredPickups"("B");

-- CreateIndex
CREATE UNIQUE INDEX "_PreferredPickupCollectors_AB_unique" ON "_PreferredPickupCollectors"("A", "B");

-- CreateIndex
CREATE INDEX "_PreferredPickupCollectors_B_index" ON "_PreferredPickupCollectors"("B");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthAccount" ADD CONSTRAINT "OAuthAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerificationCode" ADD CONSTRAINT "EmailVerificationCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetCode" ADD CONSTRAINT "PasswordResetCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectorProfile" ADD CONSTRAINT "CollectorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectorProfile" ADD CONSTRAINT "CollectorProfile_verificationReviewedByAdminId_fkey" FOREIGN KEY ("verificationReviewedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectorProfileUpdateRequest" ADD CONSTRAINT "CollectorProfileUpdateRequest_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectorProfileUpdateRequest" ADD CONSTRAINT "CollectorProfileUpdateRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_assignedCollectorId_fkey" FOREIGN KEY ("assignedCollectorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_wasteAnalysisId_fkey" FOREIGN KEY ("wasteAnalysisId") REFERENCES "WasteAnalysisReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupStopEvent" ADD CONSTRAINT "PickupStopEvent_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupStopEvent" ADD CONSTRAINT "PickupStopEvent_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequestItem" ADD CONSTRAINT "PickupRequestItem_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupTrackingEvent" ADD CONSTRAINT "PickupTrackingEvent_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeightRecord" ADD CONSTRAINT "WeightRecord_loggedByCollectorId_fkey" FOREIGN KEY ("loggedByCollectorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeightRecord" ADD CONSTRAINT "WeightRecord_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_raterId_fkey" FOREIGN KEY ("raterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_againstUserId_fkey" FOREIGN KEY ("againstUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_complainantId_fkey" FOREIGN KEY ("complainantId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_resolvedByAdminId_fkey" FOREIGN KEY ("resolvedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_relatedPickupRequestId_fkey" FOREIGN KEY ("relatedPickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WasteAnalysisReport" ADD CONSTRAINT "WasteAnalysisReport_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WasteAnalysisReport" ADD CONSTRAINT "WasteAnalysisReport_reviewedByAdminId_fkey" FOREIGN KEY ("reviewedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GreenPointsTransaction" ADD CONSTRAINT "GreenPointsTransaction_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GreenPointsTransaction" ADD CONSTRAINT "GreenPointsTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutePlan" ADD CONSTRAINT "RoutePlan_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStop" ADD CONSTRAINT "RouteStop_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteStop" ADD CONSTRAINT "RouteStop_routePlanId_fkey" FOREIGN KEY ("routePlanId") REFERENCES "RoutePlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_pickupId_fkey" FOREIGN KEY ("pickupId") REFERENCES "PickupRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MobileUploadSession" ADD CONSTRAINT "MobileUploadSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectorStock" ADD CONSTRAINT "CollectorStock_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverRequest" ADD CONSTRAINT "HandoverRequest_collectorId_fkey" FOREIGN KEY ("collectorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_IgnoredPickups" ADD CONSTRAINT "_IgnoredPickups_A_fkey" FOREIGN KEY ("A") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_IgnoredPickups" ADD CONSTRAINT "_IgnoredPickups_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PreferredPickupCollectors" ADD CONSTRAINT "_PreferredPickupCollectors_A_fkey" FOREIGN KEY ("A") REFERENCES "PickupRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PreferredPickupCollectors" ADD CONSTRAINT "_PreferredPickupCollectors_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

