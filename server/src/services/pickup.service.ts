import { PickupStatus, Role, WeightRecord } from "@prisma/client";
import { deriveGeneralArea, getPickupPrivacyFlags } from "../lib/doorSafety";

export interface PickupSerializationOptions {
  currentCollectorId?: string;
  viewerUserId?: string;
  viewerRole?: Role;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toPickupSummary(pickup: any, currentCollectorIdOrOptions?: string | PickupSerializationOptions) {
  const options: PickupSerializationOptions =
    typeof currentCollectorIdOrOptions === "string"
      ? { currentCollectorId: currentCollectorIdOrOptions, viewerUserId: currentCollectorIdOrOptions, viewerRole: Role.COLLECTOR }
      : currentCollectorIdOrOptions ?? {};

  const currentCollectorId = options.currentCollectorId;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const acceptedOffer = pickup.offers?.find((o: any) => o.status === "ACCEPTED");
  const privacy = getPickupPrivacyFlags({
    status: pickup.status as PickupStatus,
    viewerUserId: options.viewerUserId,
    viewerRole: options.viewerRole,
    requesterId: pickup.requesterId,
  });

  const generalArea = deriveGeneralArea(pickup.pickupFormattedAddress, pickup.serviceArea);
  const scalePhotoUrls =
    pickup.weightRecord?.scalePhotoUrls && typeof pickup.weightRecord.scalePhotoUrls === "object"
      ? (pickup.weightRecord.scalePhotoUrls as Record<string, string>)
      : null;

  return {
    id: pickup.id,
    requesterId: pickup.requesterId,
    assignedCollectorId: pickup.assignedCollectorId,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    items: pickup.items?.map((item: any) => ({
      id: item.id,
      category: item.category,
      materialKey: item.materialKey ?? item.category,
      grade: item.grade ?? null,
      exactWeightKg: item.exactWeightKg,
      quantity: item.quantity,
      quantityUnit: item.quantityUnit,
    })) || [],
    pickupDate: pickup.pickupDate,
    status: pickup.status,
    stoppedAt: pickup.stoppedAt ?? null,
    latestStopReason: pickup.stopEvents?.[0]
      ? {
          reason: pickup.stopEvents[0].reason,
          customReason: pickup.stopEvents[0].customReason,
          createdAt: pickup.stopEvents[0].createdAt,
        }
      : null,
    placeId: privacy.redactHouseholdLocationAndPhone ? null : pickup.placeId,
    pickupFormattedAddress: privacy.redactHouseholdLocationAndPhone ? null : pickup.pickupFormattedAddress,
    latitude: privacy.redactHouseholdLocationAndPhone ? null : pickup.latitude,
    longitude: privacy.redactHouseholdLocationAndPhone ? null : pickup.longitude,
    serviceArea: generalArea,
    handoverCode: privacy.exposeHandoverCode ? (pickup.handoverCode ?? null) : null,
    handoverVerified: Boolean(pickup.handoverVerifiedAt),
    handoverVerifiedAt: pickup.handoverVerifiedAt ?? null,
    /** Placed by the call center for a caller: no doorstep code, the collector phones the household instead. */
    placedByCallCenter: Boolean(pickup.placedByAdminId),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    preferredCollectorIds: pickup.preferredCollectors?.map((c: any) => c.id) ?? [],
    isExclusiveToPreferred: pickup.isExclusiveToPreferred,
    bidAmountsPerKg: acceptedOffer?.bidAmountsPerKg ?? null,
    hasSubmittedOffer: currentCollectorId
      ? !!pickup.offers?.some((o: { collectorId?: string }) => o.collectorId === currentCollectorId)
      : false,
    hasRating: !!pickup.rating,
    estimatedMinKg: pickup.weightRecord?.estimatedMinKg ?? null,
    estimatedMaxKg: pickup.weightRecord?.estimatedMaxKg ?? null,
    scalePhotoUrls,
    weightRejectionCount: pickup.weightRecord?.rejectionCount ?? 0,
    lastWeightRejectionReason: pickup.weightRecord?.lastRejectionReason ?? null,
    lastWeightRejectedAt: pickup.weightRecord?.lastRejectedAt ?? null,
    hasPayment: pickup.payments ? pickup.payments.some((p: { status?: string }) => p.status === "COMPLETED") : false,
    // Collector reported a cash payment; the household hasn't confirmed it yet.
    cashAwaitingConfirmation: pickup.payments ? pickup.payments.some((p: { status?: string }) => p.status === "PENDING") : false,
    createdAt: pickup.createdAt,
    updatedAt: pickup.updatedAt,
    photoUrls: pickup.wasteAnalysisReport?.photoUrls?.length ? pickup.wasteAnalysisReport.photoUrls : pickup.photoUrls || [],
    aiConditionReport: pickup.wasteAnalysisReport ? {
      objectType: pickup.wasteAnalysisReport.objectType,
      visualCondition: pickup.wasteAnalysisReport.visualCondition,
      visibleDamage: pickup.wasteAnalysisReport.visibleDamage,
      aiSummary: pickup.wasteAnalysisReport.aiSummary,
    } : null,
    requester: pickup.requester
      ? {
          fullName: pickup.requester.fullName,
          phone: privacy.redactHouseholdLocationAndPhone ? null : (pickup.requester.phone ?? null),
          avatarUrl: pickup.requester.avatarUrl,
        }
      : null,
    collector: pickup.assignedCollector
      ? {
          id: pickup.assignedCollector.id ?? pickup.assignedCollectorId ?? null,
          fullName: pickup.assignedCollector.fullName,
          avatarUrl: pickup.assignedCollector.avatarUrl,
          phone: pickup.assignedCollector.phone ?? null,
          email: pickup.assignedCollector.email ?? null,
          vehicleType: pickup.assignedCollector.collectorProfile?.vehicleType ?? null,
          vehicleNumber: pickup.assignedCollector.collectorProfile?.vehicleNumber || null,
          averageRating: pickup.assignedCollector.collectorProfile?.averageRating ?? null,
          totalRatings: pickup.assignedCollector.collectorProfile?.totalRatings ?? 0,
          canRequestAgain:
            pickup.assignedCollector.isBanned === false &&
            pickup.assignedCollector.fullName !== "Deleted user" &&
            pickup.assignedCollector.collectorProfile?.verificationStatus === "APPROVED",
        }
      : null,
  };
}

export function toPickupDetail(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pickup: any,
  weightRecord: WeightRecord | null,
  rating?: { score: number; comment: string | null; createdAt: Date } | null,
  pointsEarned?: number | null,
  options?: PickupSerializationOptions,
) {
  const scalePhotoUrls =
    weightRecord?.scalePhotoUrls && typeof weightRecord.scalePhotoUrls === "object"
      ? (weightRecord.scalePhotoUrls as Record<string, string>)
      : null;

  return {
    ...toPickupSummary(pickup, options),
    weightRecord: weightRecord
      ? {
          estimatedMinKg: weightRecord.estimatedMinKg,
          estimatedMaxKg: weightRecord.estimatedMaxKg,
          exactWeightKg: weightRecord.exactWeightKg,
          scalePhotoUrls,
          loggedAt: weightRecord.loggedAt,
          rejectionCount: weightRecord.rejectionCount,
          lastRejectionReason: weightRecord.lastRejectionReason,
          lastRejectedAt: weightRecord.lastRejectedAt,
        }
      : null,
    rating: rating
      ? {
          score: rating.score,
          comment: rating.comment,
          createdAt: rating.createdAt,
        }
      : null,
    pointsEarned: pointsEarned ?? null,
  };
}
