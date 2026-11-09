import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { sendData, sendError } from "../lib/apiResponse";
import { PickupStatus, Role } from "@prisma/client";
import { getDataSharingSettings } from "../lib/dataSharingSettings";
import { getWasteReport } from "../lib/wasteReport";
import { cached } from "../lib/cache";

export const governmentRouter = Router();

governmentRouter.use(requireAuth, requireRole("GOVERNMENT"));

// Anonymized (deleted) accounts are not real residents/collectors any more.
const DELETED_EMAIL_SUFFIX = "@deleted.circuvo.invalid";
/** Dashboards are aggregate reads over the whole city: cache briefly per city. */
const DASHBOARD_TTL_SECONDS = 120;

governmentRouter.get(
  "/overview",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const collectorFilter = cityCorporation ? { cityCorporation } : {};
    const pickupFilter = cityCorporation ? { assignedCollector: { cityCorporation } } : {};

    const { showCollectorDetails } = await getDataSharingSettings();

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
          NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } }
        } 
      }),
      prisma.user.count({ 
        where: { 
          role: Role.COLLECTOR,
          isBanned: false,
          NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } },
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
          NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } }
        } 
      }),
      prisma.user.count({
        where: {
          role: Role.USER,
          accountType: "HOUSEHOLD",
          isBanned: false,
          NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } },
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
      where: { status: PickupStatus.COMPLETED, completedAt: { gte: thirtyDaysAgo }, ...pickupFilter },
      select: { createdAt: true, completedAt: true },
      orderBy: { completedAt: "desc" },
      take: 100
    });
    
    let avgCompletionHours = 0;
    if (recentCompleted.length > 0) {
      const totalHours = recentCompleted.reduce((acc, p) => {
        const diffMs = (p.completedAt ?? p.createdAt).getTime() - p.createdAt.getTime();
        return acc + (diffMs / (1000 * 60 * 60));
      }, 0);
      avgCompletionHours = totalHours / recentCompleted.length;
    }

    sendData(res, 200, {
      totalHouseholds,
      activePickups,
      completedPickups,
      totalPendingPickups,
      totalCancelledPickups,
      totalPickups,
      pickupCompletionRate,
      totalWasteCollected,
      averagePickupsPerHousehold,
      recentPickupRequests,
      newUsersLast7Days,
      activeHouseholds,
      totalGreenPointsIssued,
      averageCompletionHours: avgCompletionHours,
      showCollectorDetails,
      ...(showCollectorDetails && { totalCollectors, averageCollectorRating }),
    });
  }),
);

governmentRouter.get(
  "/trends",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Grouped in Postgres by Dhaka calendar day — constant memory however many pickups there are.
    const trends = await cached(`gov:trends:${cityCorporation ?? "all"}`, DASHBOARD_TTL_SECONDS, async () => {
      const rows = await prisma.$queryRaw<{ date: string; count: number; weight: number }[]>`
        SELECT to_char((p."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS date,
               COUNT(DISTINCT p.id)::int AS count,
               COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS weight
        FROM "PickupRequest" p
        LEFT JOIN "PickupRequestItem" i ON i."pickupRequestId" = p.id
        LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
        WHERE p.status = 'COMPLETED' AND p."completedAt" >= ${thirtyDaysAgo}
          AND (${cityCorporation ?? null}::text IS NULL OR c."cityCorporation"::text = ${cityCorporation ?? null})
        GROUP BY 1 ORDER BY 1`;
      return rows;
    });

    sendData(res, 200, { trends });
  }),
);

governmentRouter.get(
  "/categories",
  asyncHandler(async (req: Request, res: Response) => {
    const { showWasteAnalysisReport } = await getDataSharingSettings();
    if (!showWasteAnalysisReport) {
      sendError(res, 403, "WASTE_ANALYSIS_DISABLED", "The waste analysis report is currently disabled.");
      return;
    }
    const { categories } = await getWasteReport(req.user?.cityCorporation ?? undefined);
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
    const { showWasteAnalysisReport } = await getDataSharingSettings();
    if (!showWasteAnalysisReport) {
      sendError(res, 403, "WASTE_ANALYSIS_DISABLED", "The waste analysis report is currently disabled.");
      return;
    }
    const { sustainability } = await getWasteReport(req.user?.cityCorporation ?? undefined);
    sendData(res, 200, sustainability);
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
          NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } },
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
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, completedAt: { gte: thirtyDaysAgo }, ...pickupFilter } }),
      prisma.pickupRequest.count({ where: { status: PickupStatus.COMPLETED, completedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo }, ...pickupFilter } }),
      prisma.pickupRequestItem.aggregate({
        where: { pickupRequest: { status: PickupStatus.COMPLETED, completedAt: { gte: thirtyDaysAgo }, ...pickupFilter } },
        _sum: { exactWeightKg: true }
      }),
      prisma.pickupRequestItem.aggregate({
        where: { pickupRequest: { status: PickupStatus.COMPLETED, completedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo }, ...pickupFilter } },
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
    const { showCollectorDetails } = await getDataSharingSettings();
    if (!showCollectorDetails) {
      sendError(res, 403, "COLLECTOR_DETAILS_DISABLED", "Collector details are currently disabled by the admin.");
      return;
    }

    const cityCorporation = req.user?.cityCorporation;
    const collectorFilter = cityCorporation ? { cityCorporation } : {};

    const collectors = await prisma.user.findMany({
      where: {
        role: Role.COLLECTOR,
        NOT: { email: { endsWith: DELETED_EMAIL_SUFFIX } },
        ...collectorFilter
      },
      // Counts and sums come from the database — no loading every pickup/handover row.
      include: {
        collectorProfile: true,
        collectorStocks: { select: { weightKg: true } },
        _count: { select: { pickupRequestsAssigned: { where: { status: PickupStatus.COMPLETED } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    const handoverCounts = await prisma.handoverRequest.groupBy({
      by: ["collectorId", "status"],
      where: { collectorId: { in: collectors.map((c) => c.id) }, status: { in: ["PENDING", "ACCEPTED"] } },
      _count: { _all: true },
    });
    const handoverCount = (id: string, status: string) =>
      handoverCounts.find((h) => h.collectorId === id && h.status === status)?._count._all ?? 0;

    const formattedCollectors = collectors.map(c => {
      const currentStock = Math.round(c.collectorStocks.reduce((sum, stock) => sum + stock.weightKg, 0) * 100) / 100;
      const pendingHandovers = handoverCount(c.id, "PENDING");
      const acceptedHandovers = handoverCount(c.id, "ACCEPTED");

      return {
        id: c.id,
        name: c.fullName,
        email: c.email,
        phone: c.phone || 'N/A',
        nidNumber: c.collectorProfile?.nidNumber || 'N/A',
        vehicleType: c.collectorProfile?.vehicleType,
        vehicleNumber: c.collectorProfile?.vehicleNumber || 'N/A',
        licenseNumber: c.collectorProfile?.licenseNumber || 'N/A',
        cityCorporation: c.cityCorporation,
        assignedArea: c.collectorProfile?.serviceArea || 'Unassigned',
        serviceAreaRadiusKm: c.collectorProfile?.serviceAreaRadiusKm ?? null,
        totalCompletedPickups: c._count.pickupRequestsAssigned,
        currentStock,
        pendingHandovers,
        acceptedHandovers,
        status: c.isBanned ? 'Inactive' : 'Active',
      };
    });

    sendData(res, 200, { collectors: formattedCollectors });
  }),
);
