import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { sendData } from "../lib/apiResponse";
import { PickupStatus, Role } from "@prisma/client";

export const governmentRouter = Router();

governmentRouter.use(requireAuth, requireRole("GOVERNMENT"));

governmentRouter.get(
  "/overview",
  asyncHandler(async (_req: Request, res: Response) => {
    const [
      totalHouseholds,
      totalCollectors,
      activePickups,
      completedPickups,
      totalWasteCollectedRecords,
      totalPickups,
      totalHouseholdRating,
      totalCollectorRating
    ] = await Promise.all([
      prisma.user.count({ where: { role: Role.USER } }),
      prisma.user.count({ where: { role: Role.COLLECTOR } }),
      prisma.pickupRequest.count({
        where: {
          status: { in: [PickupStatus.PENDING, PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] },
        },
      }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED } }),
      prisma.weightRecord.aggregate({
        _sum: { exactWeightKg: true },
        where: { exactWeightKg: { not: null } }
      }),
      prisma.pickupRequest.count(),
      prisma.rating.aggregate({ _avg: { score: true } }),
      prisma.collectorProfile.aggregate({ _avg: { averageRating: true } })
    ]);

    const recyclingRate = totalPickups > 0 ? (completedPickups / totalPickups) * 100 : 0;
    const totalWasteCollected = totalWasteCollectedRecords._sum.exactWeightKg || 0;
    const averageHouseholdRating = totalHouseholdRating._avg.score || 0;
    const averageCollectorRating = totalCollectorRating._avg.averageRating || 0;

    sendData(res, 200, {
      totalHouseholds,
      totalCollectors,
      activePickups,
      completedPickups,
      totalPickups,
      recyclingRate,
      totalWasteCollected,
      averageHouseholdRating,
      averageCollectorRating
    });
  }),
);

// Get Trends (grouping by date) - For simplicity, doing JS-side aggregation for now due to Prisma's limitations with grouping by date in all dialects.
governmentRouter.get(
  "/trends",
  asyncHandler(async (_req: Request, res: Response) => {
    // Get last 30 days of completed pickups
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const pickups = await prisma.pickupRequest.findMany({
      where: {
        status: PickupStatus.COMPLETED,
        updatedAt: { gte: thirtyDaysAgo }
      },
      select: {
        updatedAt: true
      }
    });

    const dailyCounts: Record<string, number> = {};
    for (const p of pickups) {
      const dateStr = p.updatedAt.toISOString().split("T")[0];
      dailyCounts[dateStr] = (dailyCounts[dateStr] || 0) + 1;
    }

    const trends = Object.keys(dailyCounts).sort().map(date => ({
      date,
      count: dailyCounts[date]
    }));

    sendData(res, 200, { trends });
  }),
);

governmentRouter.get(
  "/categories",
  asyncHandler(async (_req: Request, res: Response) => {
    const items = await prisma.pickupRequestItem.groupBy({
      by: ['category'],
      _count: {
        _all: true
      }
    });

    const categories = items.map(item => ({
      category: item.category,
      count: item._count._all
    }));

    sendData(res, 200, { categories });
  }),
);

governmentRouter.get(
  "/hotspots",
  asyncHandler(async (_req: Request, res: Response) => {
    const pickups = await prisma.pickupRequest.groupBy({
      by: ['serviceArea'],
      _count: {
        _all: true
      },
      where: {
        serviceArea: { not: "" },
        NOT: { serviceArea: null }
      }
    });

    const hotspots = pickups
      .filter(p => p.serviceArea)
      .map(p => ({
        area: p.serviceArea!,
        count: p._count._all
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    sendData(res, 200, { hotspots });
  }),
);
