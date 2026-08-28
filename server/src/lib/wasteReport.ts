import { prisma } from "./prisma";
import { PickupStatus, type CityCorporation } from "@prisma/client";

export interface WasteCategoryCount {
  category: string;
  count: number;
  totalWeight: number;
}

export interface SustainabilityMetrics {
  totalRecyclableMaterialsRecoveredKg: number;
  verifiedRecyclingActivities: number;
  totalGreenPointsAwarded: number;
  // Pickups that didn't (or haven't yet) become the completed count above —
  // rounds out the picture beyond just "how much got recycled".
  cancelledPickups: number;
  processingPickups: number;
}

export interface WasteReport {
  categories: WasteCategoryCount[];
  sustainability: SustainabilityMetrics;
}

// Every non-completed status a pickup can be sitting in — assigned/en route/
// arrived/verifying weights are all "in progress", not cancelled or done.
const PROCESSING_STATUSES: PickupStatus[] = [
  PickupStatus.PENDING,
  PickupStatus.ASSIGNED,
  PickupStatus.EN_ROUTE,
  PickupStatus.ARRIVED,
  PickupStatus.VERIFYING_WEIGHTS,
];

// Shared by government.ts (scoped to the caller's own cityCorporation) and
// admin.ts (called once per corporation, plus once unfiltered for the
// platform-wide total).
export async function getWasteReport(cityCorporation?: CityCorporation): Promise<WasteReport> {
  const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

  const [items, totalWeight, totalActivities, greenPoints, cancelledPickups, processingPickups] = await Promise.all([
    prisma.pickupRequestItem.findMany({
      where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } },
    }),
    prisma.pickupRequestItem.aggregate({
      _sum: { exactWeightKg: true },
      where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } },
    }),
    prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, ...pickupFilter } }),
    prisma.greenPointsTransaction.aggregate({
      _sum: { points: true },
      where: { type: "EARNED", pickupRequest: { ...pickupFilter } },
    }),
    prisma.pickupRequest.count({ where: { status: PickupStatus.CANCELLED, ...pickupFilter } }),
    prisma.pickupRequest.count({ where: { status: { in: PROCESSING_STATUSES }, ...pickupFilter } }),
  ]);

  const categoryStats: Record<string, { count: number; totalWeight: number }> = {};
  for (const item of items) {
    if (!categoryStats[item.category]) categoryStats[item.category] = { count: 0, totalWeight: 0 };
    categoryStats[item.category].count += 1;
    categoryStats[item.category].totalWeight += item.exactWeightKg || 0;
  }
  const categories = Object.keys(categoryStats)
    .map((cat) => ({ category: cat, count: categoryStats[cat].count, totalWeight: categoryStats[cat].totalWeight }))
    .sort((a, b) => b.totalWeight - a.totalWeight);

  return {
    categories,
    sustainability: {
      totalRecyclableMaterialsRecoveredKg: totalWeight._sum.exactWeightKg || 0,
      verifiedRecyclingActivities: totalActivities,
      totalGreenPointsAwarded: greenPoints._sum.points || 0,
      cancelledPickups,
      processingPickups,
    },
  };
}
