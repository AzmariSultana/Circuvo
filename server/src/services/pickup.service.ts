import { WeightRecord } from "@prisma/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toPickupSummary(pickup: any, currentCollectorId?: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const acceptedOffer = pickup.offers?.find((o: any) => o.status === "ACCEPTED");
  return {
    id: pickup.id,
    requesterId: pickup.requesterId,
    assignedCollectorId: pickup.assignedCollectorId,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    items: pickup.items?.map((item: any) => ({
      id: item.id,
      category: item.category,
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
    placeId: pickup.placeId,
    pickupFormattedAddress: pickup.pickupFormattedAddress,
    latitude: pickup.latitude,
    longitude: pickup.longitude,
    serviceArea: pickup.serviceArea,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    preferredCollectorIds: pickup.preferredCollectors?.map((c: any) => c.id) ?? [],
    isExclusiveToPreferred: pickup.isExclusiveToPreferred,
    bidAmountsPerKg: acceptedOffer?.bidAmountsPerKg ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    hasSubmittedOffer: currentCollectorId
      ? !!pickup.offers?.some((o: any) => o.collectorId === currentCollectorId)
      : false,
    hasRating: !!pickup.rating,
    estimatedMinKg: pickup.weightRecord?.estimatedMinKg ?? null,
    estimatedMaxKg: pickup.weightRecord?.estimatedMaxKg ?? null,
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
          phone: pickup.requester.phone ?? null,
          avatarUrl: pickup.requester.avatarUrl,
        }
      : null,
    collector: pickup.assignedCollector
      ? {
          fullName: pickup.assignedCollector.fullName,
          avatarUrl: pickup.assignedCollector.avatarUrl,
          phone: pickup.assignedCollector.phone ?? null,
          email: pickup.assignedCollector.email ?? null,
          vehicleType: pickup.assignedCollector.collectorProfile?.vehicleType ?? null,
        }
      : null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toPickupDetail(
  pickup: any,
  weightRecord: WeightRecord | null,
  rating?: { score: number; comment: string | null; createdAt: Date } | null,
  pointsEarned?: number | null,
) {
  return {
    ...toPickupSummary(pickup),
    weightRecord: weightRecord
      ? {
          estimatedMinKg: weightRecord.estimatedMinKg,
          estimatedMaxKg: weightRecord.estimatedMaxKg,
          exactWeightKg: weightRecord.exactWeightKg,
          loggedAt: weightRecord.loggedAt,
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
