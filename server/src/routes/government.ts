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
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const collectorFilter = cityCorporation ? { cityCorporation } : {};
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalHouseholds,
      totalCollectors,
      activePickups,
      completedPickups,
      totalPendingPickups,
      totalCancelledPickups,
      totalWasteCollectedRecords,
      totalPickups,
      totalCollectorRating,
      recentPickupRequests,
      newUsersLast7Days,
      activeHouseholds,
      greenPointsData
    ] = await Promise.all([
      prisma.user.count({ 
        where: { 
          role: Role.USER, 
          accountType: "HOUSEHOLD", 
          isBanned: false,
          NOT: { email: { contains: "test", mode: "insensitive" } }
        } 
      }),
      prisma.user.count({ 
        where: { 
          role: Role.COLLECTOR,
          isBanned: false,
          NOT: { email: { contains: "test", mode: "insensitive" } },
          ...collectorFilter
        } 
      }),
      prisma.pickupRequest.count({
        where: {
          status: { in: [PickupStatus.PENDING, PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] },
          ...pickupFilter
        },
      }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, ...pickupFilter } }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.PENDING, ...pickupFilter } }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.CANCELLED, ...pickupFilter } }),
      prisma.pickupRequestItem.aggregate({
        _sum: { exactWeightKg: true },
        where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } }
      }),
      prisma.pickupRequest.count({ where: { ...pickupFilter } }),
      prisma.collectorProfile.aggregate({ 
        _avg: { averageRating: true },
        where: { user: { ...collectorFilter } }
      }),
      prisma.pickupRequest.count({
        where: {
          createdAt: { gte: thirtyDaysAgo },
          ...pickupFilter
        }
      }),
      prisma.user.count({ 
        where: { 
          createdAt: { gte: sevenDaysAgo },
          isBanned: false,
          NOT: { email: { contains: "test", mode: "insensitive" } }
        } 
      }),
      prisma.user.count({
        where: {
          role: Role.USER,
          accountType: "HOUSEHOLD",
          isBanned: false,
          NOT: { email: { contains: "test", mode: "insensitive" } },
          pickupRequestsMade: { some: { status: PickupStatus.COMPLETED, ...pickupFilter } }
        }
      }),
      prisma.greenPointsTransaction.aggregate({
        _sum: { points: true },
        where: { type: 'EARNED', pickupRequest: { ...pickupFilter } }
      })
    ]);

    const pickupCompletionRate = totalPickups > 0 ? (completedPickups / totalPickups) * 100 : 0;
    const totalWasteCollected = totalWasteCollectedRecords._sum.exactWeightKg || 0;
    const averagePickupsPerHousehold = totalHouseholds > 0 ? (completedPickups / totalHouseholds) : 0;
    const averageCollectorRating = totalCollectorRating._avg.averageRating || 0;
    const totalGreenPointsIssued = greenPointsData._sum.points || 0;

    // Estimate average completion time for recent completed pickups
    const recentCompleted = await prisma.pickupRequest.findMany({
      where: { status: PickupStatus.COMPLETED, updatedAt: { gte: thirtyDaysAgo }, ...pickupFilter },
      select: { createdAt: true, updatedAt: true },
      take: 100
    });
    
    let avgCompletionHours = 0;
    if (recentCompleted.length > 0) {
      const totalHours = recentCompleted.reduce((acc, p) => {
        const diffMs = p.updatedAt.getTime() - p.createdAt.getTime();
        return acc + (diffMs / (1000 * 60 * 60));
      }, 0);
      avgCompletionHours = totalHours / recentCompleted.length;
    }

    sendData(res, 200, {
      totalHouseholds,
      totalCollectors,
      activePickups,
      completedPickups,
      totalPendingPickups,
      totalCancelledPickups,
      totalPickups,
      pickupCompletionRate,
      totalWasteCollected,
      averagePickupsPerHousehold,
      averageCollectorRating,
      recentPickupRequests,
      newUsersLast7Days,
      activeHouseholds,
      totalGreenPointsIssued,
      averageCompletionHours: avgCompletionHours
    });
  }),
);

governmentRouter.get(
  "/trends",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const pickups = await prisma.pickupRequest.findMany({
      where: {
        status: PickupStatus.COMPLETED,
        updatedAt: { gte: thirtyDaysAgo },
        ...pickupFilter
      },
      include: {
        items: true
      }
    });

    const dailyCounts: Record<string, { count: number, weight: number }> = {};
    for (const p of pickups) {
      const dateStr = p.updatedAt.toISOString().split("T")[0];
      if (!dailyCounts[dateStr]) dailyCounts[dateStr] = { count: 0, weight: 0 };
      dailyCounts[dateStr].count += 1;
      dailyCounts[dateStr].weight += p.items.reduce((sum, item) => sum + (item.exactWeightKg || 0), 0);
    }

    const trends = Object.keys(dailyCounts).sort().map(date => ({
      date,
      count: dailyCounts[date].count,
      weight: dailyCounts[date].weight
    }));

    sendData(res, 200, { trends });
  }),
);

governmentRouter.get(
  "/categories",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const items = await prisma.pickupRequestItem.findMany({
      where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } },
      include: { pickupRequest: { select: { status: true } } }
    });

    const categoryStats: Record<string, { count: number, totalWeight: number }> = {};
    
    for (const item of items) {
      if (!categoryStats[item.category]) {
        categoryStats[item.category] = { count: 0, totalWeight: 0 };
      }
      categoryStats[item.category].count += 1;
      categoryStats[item.category].totalWeight += item.exactWeightKg || 0;
    }

    const categories = Object.keys(categoryStats).map(cat => ({
      category: cat,
      count: categoryStats[cat].count,
      totalWeight: categoryStats[cat].totalWeight
    })).sort((a, b) => b.totalWeight - a.totalWeight);

    sendData(res, 200, { categories });
  }),
);

governmentRouter.get(
  "/hotspots",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const pickups = await prisma.pickupRequest.groupBy({
      by: ['serviceArea'],
      _count: { _all: true },
      where: {
        serviceArea: { not: "" },
        NOT: { serviceArea: null },
        ...pickupFilter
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

governmentRouter.get(
  "/sustainability",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const [totalWeight, totalActivities, greenPoints] = await Promise.all([
      prisma.pickupRequestItem.aggregate({
        _sum: { exactWeightKg: true },
        where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } }
      }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, ...pickupFilter } }),
      prisma.greenPointsTransaction.aggregate({
        _sum: { points: true },
        where: { type: 'EARNED', pickupRequest: { ...pickupFilter } }
      })
    ]);

    sendData(res, 200, {
      totalRecyclableMaterialsRecoveredKg: totalWeight._sum.exactWeightKg || 0,
      verifiedRecyclingActivities: totalActivities,
      totalGreenPointsAwarded: greenPoints._sum.points || 0
    });
  }),
);

governmentRouter.get(
  "/reports",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const [completedPickups, totalWaste, activeHouseholds] = await Promise.all([
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, ...pickupFilter } }),
      prisma.pickupRequestItem.aggregate({
        _sum: { exactWeightKg: true },
        where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } }
      }),
      prisma.user.count({
        where: {
          role: Role.USER,
          accountType: "HOUSEHOLD",
          isBanned: false,
          NOT: { email: { contains: "test", mode: "insensitive" } },
          pickupRequestsMade: { some: { status: PickupStatus.COMPLETED, ...pickupFilter } }
        }
      })
    ]);

    sendData(res, 200, {
      monthly: {
        completedPickups,
        totalWasteCollectedKg: totalWaste._sum.exactWeightKg || 0,
        activeHouseholds
      }
    });
  }),
);

governmentRouter.get(
  "/insights",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    const [currentMonthPickups, lastMonthPickups, currentWeight, lastWeight, topCategories] = await Promise.all([
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, updatedAt: { gte: thirtyDaysAgo }, ...pickupFilter } }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, updatedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo }, ...pickupFilter } }),
      prisma.pickupRequestItem.aggregate({
        where: { pickupRequest: { status: PickupStatus.COMPLETED, updatedAt: { gte: thirtyDaysAgo }, ...pickupFilter } },
        _sum: { exactWeightKg: true }
      }),
      prisma.pickupRequestItem.aggregate({
        where: { pickupRequest: { status: PickupStatus.COMPLETED, updatedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo }, ...pickupFilter } },
        _sum: { exactWeightKg: true }
      }),
      prisma.pickupRequestItem.groupBy({
        by: ['category'],
        where: { pickupRequest: { status: PickupStatus.COMPLETED, ...pickupFilter } },
        _count: { _all: true },
        orderBy: { _count: { category: 'desc' } },
        take: 1
      })
    ]);

    const insights = [];

    if (currentMonthPickups > lastMonthPickups && lastMonthPickups > 0) {
      const inc = (((currentMonthPickups - lastMonthPickups) / lastMonthPickups) * 100).toFixed(1);
      insights.push(`Completed pickups increased by ${inc}% compared to the previous 30 days.`);
    } else if (currentMonthPickups < lastMonthPickups && lastMonthPickups > 0) {
      const dec = (((lastMonthPickups - currentMonthPickups) / lastMonthPickups) * 100).toFixed(1);
      insights.push(`Completed pickups decreased by ${dec}% compared to the previous 30 days.`);
    }

    const currentW = currentWeight._sum.exactWeightKg || 0;
    const lastW = lastWeight._sum.exactWeightKg || 0;

    if (currentW > lastW && lastW > 0) {
      const inc = (((currentW - lastW) / lastW) * 100).toFixed(1);
      insights.push(`Waste collection weight increased by ${inc}% over the last 30 days.`);
    }

    if (topCategories.length > 0) {
      insights.push(`${topCategories[0].category} is the most frequently collected waste category.`);
    }

    if (insights.length === 0) {
      insights.push("Data collection is ongoing. Check back later for more insights.");
    }

    sendData(res, 200, { insights });
  }),
);

governmentRouter.get(
  "/collectors",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const collectorFilter = cityCorporation ? { cityCorporation } : {};

    const collectors = await prisma.user.findMany({
      where: {
        role: Role.COLLECTOR,
        NOT: { email: { contains: "test", mode: "insensitive" } },
        ...collectorFilter
      },
      include: {
        collectorProfile: true,
        pickupRequestsAssigned: {
          where: { status: PickupStatus.COMPLETED },
          include: { items: true, weightRecord: true }
        },
        collectorStocks: true,
        handovers: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedCollectors = collectors.map(c => {
      // Calculate total waste collected by this collector
      let totalWasteCollected = 0;
      c.pickupRequestsAssigned.forEach(p => {
        if (p.weightRecord && p.weightRecord.exactWeightKg) {
          totalWasteCollected += p.weightRecord.exactWeightKg;
        } else {
          p.items.forEach(item => {
            totalWasteCollected += item.exactWeightKg || 0;
          });
        }
      });

      // Calculate current stock
      const currentStock = c.collectorStocks.reduce((sum, stock) => sum + stock.weightKg, 0);

      // Calculate handovers
      const pendingHandovers = c.handovers.filter(h => h.status === 'PENDING').length;
      const acceptedHandovers = c.handovers.filter(h => h.status === 'ACCEPTED').length;

      return {
        id: c.id,
        name: c.fullName,
        email: c.email,
        phone: c.phone || 'N/A',
        assignedArea: c.collectorProfile?.serviceArea || 'Unassigned',
        totalCompletedPickups: c.pickupRequestsAssigned.length,
        totalWasteCollected,
        currentStock,
        pendingHandovers,
        acceptedHandovers,
        status: c.isBanned ? 'Inactive' : 'Active',
      };
    });

    sendData(res, 200, { collectors: formattedCollectors });
  }),
);
