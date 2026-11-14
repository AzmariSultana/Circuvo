import { Router, type Request, type Response } from "express";
import { requireCsrf } from "../lib/csrf";
import { recordActorAudit } from "../lib/adminAudit";
import { z } from "zod";
import { CityCorporation, PickupStatus, Prisma, Role, VerificationStatus, WasteCategory } from "@prisma/client";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireGovernmentCity, requireRole } from "../lib/rbac";
import { env } from "../lib/env";
import { sendData, sendError } from "../lib/apiResponse";
import { getDataSharingSettings, pickPermissionFlags } from "../lib/dataSharingSettings";
import {
  buildAnalyticsWindows,
  getMunicipalAnalytics,
  getMunicipalTrends,
  governmentAnalyticsRangeQuerySchema,
  type AnalyticsCity,
} from "../lib/municipalAnalytics";
import { paginateResults, paginationArgs, paginationQuerySchema } from "../lib/pagination";
import { sendValidationError } from "../lib/validationError";
import { buildPhoneSearchVariants } from "../lib/adminSearch";
import { prisma } from "../lib/prisma";

export const governmentRouter = Router();

governmentRouter.use(requireAuth, requireRole("GOVERNMENT"), requireGovernmentCity);

const DELETED_EMAIL_SUFFIX = "@deleted.circuvo.invalid";

function getGovCityScope(req: Request): AnalyticsCity {
  const city = req.user?.cityCorporation;
  if (city === "DNCC" || city === "DSCC") return city;
  return "ALL";
}

// Exposes exact sharing permissions configured by Platform Admin so the UI
// adapts cleanly to granted capabilities without trial-and-error 403s.
governmentRouter.get(
  "/sharing-status",
  asyncHandler(async (req: Request, res: Response) => {
    const settings = await getDataSharingSettings();
    sendData(res, 200, {
      cityCorporation: req.user?.cityCorporation ?? null,
      permissions: pickPermissionFlags(settings),
      updatedAt: settings.updatedAt.toISOString(),
    });
  }),
);

// Municipal overview metrics, scoped strictly to jurisdiction & sharing policy
governmentRouter.get(
  "/overview",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    const permissions = pickPermissionFlags(settings);

    if (!settings.showOverviewSummary) {
      sendError(
        res,
        403,
        "OVERVIEW_SHARING_DISABLED",
        "Municipal overview metrics are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    await ensureDefaultGovernmentPrograms();
    const analytics = await getMunicipalAnalytics(city, parsed.data.range);

    const sanitizedRecentTransfers = settings.showHandovers
      ? analytics.recentTransfers.map((t) => ({
          ...t,
          collectorName: settings.showCollectorDetails ? t.collectorName : null,
        }))
      : [];

    sendData(res, 200, {
      meta: analytics.meta,
      permissions,
      participatingHouseholds: analytics.summary.participatingHouseholds,
      registeredCityHouseholds: analytics.summary.registeredCityHouseholds,
      totalPickupsRequested: analytics.summary.totalPickupsRequested,
      completedPickups: analytics.summary.completedPickups,
      cancelledPickups: analytics.summary.cancelledPickups,
      inFlightPickups: analytics.summary.inFlightPickups,
      pendingPickups: analytics.summary.pendingPickups,
      completionRatePercent: analytics.summary.completionRatePercent,
      avgCompletionHours: analytics.summary.avgCompletionHours,
      avgPickupsPerHousehold: analytics.summary.avgPickupsPerHousehold,
      activeAreasCount: analytics.summary.activeAreasCount,
      authorizedFacilitiesCount: analytics.summary.authorizedFacilitiesCount,
      approvedRecyclersCount: analytics.summary.approvedRecyclersCount,
      approvedScrapDealersCount: analytics.summary.approvedScrapDealersCount,
      activeProgramsCount: analytics.summary.activeProgramsCount,
      completedProgramsCount: analytics.summary.completedProgramsCount,
      programTargetKg: analytics.summary.programTargetKg,
      programCollectedKg: analytics.summary.programCollectedKg,
      ...(settings.showWasteAnalysisReport && {
        totalWasteRecoveredKg: analytics.summary.totalWasteRecoveredKg,
        avgWeightPerPickupKg: analytics.summary.avgWeightPerPickupKg,
        landfillDivertedKg: analytics.summary.landfillDivertedKg,
      }),
      ...(settings.showCollectorDetails && {
        approvedCollectors: analytics.summary.approvedCollectors,
        avgCollectorRating: analytics.summary.avgCollectorRating,
        collectorRatingCount: analytics.summary.collectorRatingCount,
        collectorStockOnHandKg: analytics.summary.collectorStockOnHandKg,
      }),
      ...(settings.showHandovers && {
        pendingHandoversCount: analytics.summary.pendingHandoversCount,
        pendingHandoversKg: analytics.summary.pendingHandoversKg,
        acceptedHandoversCount: analytics.summary.acceptedHandoversCount,
        acceptedHandoversKg: analytics.summary.acceptedHandoversKg,
        dealerTransfersPendingCount: analytics.summary.dealerTransfersPendingCount,
        dealerTransfersPendingKg: analytics.summary.dealerTransfersPendingKg,
        dealerTransfersAcceptedCount: analytics.summary.dealerTransfersAcceptedCount,
        dealerTransfersAcceptedKg: analytics.summary.dealerTransfersAcceptedKg,
        dealerTransfersValueBdt: analytics.summary.dealerTransfersValueBdt,
        verifiedRecycledKg: analytics.summary.verifiedRecycledKg,
        aggregatedTradedKg: analytics.summary.aggregatedTradedKg,
        totalVerifiedTransfersCount: analytics.summary.totalVerifiedTransfersCount,
        totalVerifiedTransfersKg: analytics.summary.totalVerifiedTransfersKg,
        recentTransfers: sanitizedRecentTransfers,
      }),
      // Preserve explicit flag for downstream checks
      showCollectorDetails: settings.showCollectorDetails,
    });
  }),
);

// Daily Dhaka-calendar pickup & tonnage trends
governmentRouter.get(
  "/trends",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    if (!settings.showHotspotsAndTrends) {
      sendError(
        res,
        403,
        "TRENDS_SHARING_DISABLED",
        "Trends and hotspot analytics are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    const trends = await getMunicipalTrends(city, parsed.data.trendDays);

    sendData(res, 200, {
      trendDays: parsed.data.trendDays,
      trends: settings.showWasteAnalysisReport
        ? trends
        : trends.map(({ date, completedCount, requestedCount }) => ({
            date,
            completedCount,
            requestedCount,
            weightKg: null,
          })),
    });
  }),
);

// Unified Waste Stream Breakdown & Environmental Impact
governmentRouter.get(
  "/categories",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    if (!settings.showWasteAnalysisReport) {
      sendError(
        res,
        403,
        "WASTE_ANALYSIS_DISABLED",
        "Waste composition and environmental impact analytics are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    const analytics = await getMunicipalAnalytics(city, parsed.data.range);

    sendData(res, 200, {
      meta: analytics.meta,
      categories: analytics.categories,
      impact: {
        totalWasteRecoveredKg: analytics.summary.totalWasteRecoveredKg,
        landfillDivertedKg: analytics.summary.landfillDivertedKg,
        avgWeightPerPickupKg: analytics.summary.avgWeightPerPickupKg,
        completedPickups: analytics.summary.completedPickups,
        inFlightPickups: analytics.summary.inFlightPickups,
        cancelledPickups: analytics.summary.cancelledPickups,
        completionRatePercent: analytics.summary.completionRatePercent,
      },
    });
  }),
);

// Neighborhood Demand & Recovery Hotspots
governmentRouter.get(
  "/hotspots",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    if (!settings.showHotspotsAndTrends) {
      sendError(
        res,
        403,
        "TRENDS_SHARING_DISABLED",
        "Trends and hotspot analytics are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    const analytics = await getMunicipalAnalytics(city, parsed.data.range);

    const category = Object.values(WasteCategory).includes(req.query.category as WasteCategory)
      ? (req.query.category as WasteCategory)
      : null;
    if (category && settings.showWasteAnalysisReport) {
      // Same jurisdiction and period, only pickups that included this material.
      const { currentStart, currentEnd } = buildAnalyticsWindows(parsed.data.range);
      const rows = await prisma.$queryRaw<{ area: string; completed: number; kg: number }[]>`
        SELECT COALESCE(NULLIF(TRIM(p."serviceArea"), ''), 'Unknown') AS area,
               COUNT(DISTINCT p.id)::int AS completed,
               COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS kg
        FROM "PickupRequest" p
        JOIN "PickupRequestItem" i ON i."pickupRequestId" = p.id
        LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
        WHERE p.status = 'COMPLETED'
          AND i.category = ${category}::"WasteCategory"
          AND c."cityCorporation"::text = ${city}
          AND (${currentStart}::timestamptz IS NULL OR p."updatedAt" >= ${currentStart})
          AND p."updatedAt" < ${currentEnd}
        GROUP BY 1
        ORDER BY kg DESC
        LIMIT 50`;
      sendData(res, 200, {
        meta: analytics.meta,
        category,
        hotspots: rows.map((r) => ({
          area: r.area,
          totalRequests: r.completed,
          completedRequests: r.completed,
          cancelledRequests: 0,
          inFlightRequests: 0,
          recoveredKg: Math.round(r.kg * 100) / 100,
          completionRatePercent: 100,
        })),
      });
      return;
    }

    sendData(res, 200, {
      meta: analytics.meta,
      hotspots: settings.showWasteAnalysisReport
        ? analytics.hotspots
        : analytics.hotspots.map(({ recoveredKg: _omitted, ...rest }) => ({
            ...rest,
            recoveredKg: null,
          })),
    });
  }),
);

// Automated Insights filtered strictly against active permissions
governmentRouter.get(
  "/insights",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    if (!settings.showOverviewSummary) {
      sendError(
        res,
        403,
        "OVERVIEW_SHARING_DISABLED",
        "Municipal overview insights are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    const analytics = await getMunicipalAnalytics(city, parsed.data.range);

    const filteredInsights = analytics.insights.filter((item) => {
      if (
        (item.code === "WEIGHT_INCREASED" ||
          item.code === "WEIGHT_DECREASED" ||
          item.code === "TOP_CATEGORY") &&
        !settings.showWasteAnalysisReport
      ) {
        return false;
      }
      if (item.code === "TOP_HOTSPOT" && !settings.showHotspotsAndTrends) {
        return false;
      }
      if (item.code === "HANDOVER_BACKLOG" && !settings.showHandovers) {
        return false;
      }
      return true;
    });

    sendData(res, 200, {
      insightItems: filteredInsights.length > 0 ? filteredInsights : [{ code: "DATA_ONGOING" as const }],
    });
  }),
);

// Structured Official Municipal Report (strictly respects timeframe & every sharing flag)
governmentRouter.get(
  "/reports",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = governmentAnalyticsRangeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const settings = await getDataSharingSettings();
    const permissions = pickPermissionFlags(settings);

    if (!settings.showReportsExport) {
      sendError(
        res,
        403,
        "REPORTS_SHARING_DISABLED",
        "Municipal report exports are currently disabled by the platform administrator.",
      );
      return;
    }

    const city = getGovCityScope(req);
    const analytics = await getMunicipalAnalytics(city, parsed.data.range);

    sendData(res, 200, {
      meta: analytics.meta,
      permissions,
      ...(settings.showOverviewSummary
        ? {
            participation: {
              participatingHouseholds: analytics.summary.participatingHouseholds,
              registeredCityHouseholds: analytics.summary.registeredCityHouseholds,
              avgPickupsPerHousehold: analytics.summary.avgPickupsPerHousehold,
            },
            operations: {
              totalPickupsRequested: analytics.summary.totalPickupsRequested,
              completedPickups: analytics.summary.completedPickups,
              cancelledPickups: analytics.summary.cancelledPickups,
              inFlightPickups: analytics.summary.inFlightPickups,
              completionRatePercent: analytics.summary.completionRatePercent,
              avgCompletionHours: analytics.summary.avgCompletionHours,
            },
            thisMonth: {
              completedPickups: analytics.thisMonth.completedPickups,
              participatingHouseholds: analytics.thisMonth.participatingHouseholds,
              ...(settings.showWasteAnalysisReport && {
                totalWasteRecoveredKg: analytics.thisMonth.totalWasteRecoveredKg,
              }),
              ...(settings.showHandovers && {
                acceptedHandoversKg: analytics.thisMonth.acceptedHandoversKg,
              }),
            },
            allTime: {
              completedPickups: analytics.allTime.completedPickups,
              participatingHouseholds: analytics.allTime.participatingHouseholds,
              ...(settings.showWasteAnalysisReport && {
                totalWasteRecoveredKg: analytics.allTime.totalWasteRecoveredKg,
              }),
              ...(settings.showHandovers && {
                acceptedHandoversKg: analytics.allTime.acceptedHandoversKg,
              }),
            },
          }
        : {}),
      ...(settings.showWasteAnalysisReport
        ? {
            recovery: {
              totalWasteRecoveredKg: analytics.summary.totalWasteRecoveredKg,
              avgWeightPerPickupKg: analytics.summary.avgWeightPerPickupKg,
                    landfillDivertedKg: analytics.summary.landfillDivertedKg,
            },
            categories: analytics.categories,
          }
        : {}),
      ...(settings.showCollectorDetails
        ? {
            collectors: {
              approvedCollectors: analytics.summary.approvedCollectors,
              avgCollectorRating: analytics.summary.avgCollectorRating,
              collectorRatingCount: analytics.summary.collectorRatingCount,
              collectorStockOnHandKg: analytics.summary.collectorStockOnHandKg,
            },
          }
        : {}),
      ...(settings.showHandovers
        ? {
            handovers: {
              pendingHandoversCount: analytics.summary.pendingHandoversCount,
              pendingHandoversKg: analytics.summary.pendingHandoversKg,
              acceptedHandoversCount: analytics.summary.acceptedHandoversCount,
              acceptedHandoversKg: analytics.summary.acceptedHandoversKg,
              rejectedHandoversCount: analytics.summary.rejectedHandoversCount,
              dealerTransfersAcceptedCount: analytics.summary.dealerTransfersAcceptedCount,
              dealerTransfersAcceptedKg: analytics.summary.dealerTransfersAcceptedKg,
              verifiedRecycledKg: analytics.summary.verifiedRecycledKg,
              aggregatedTradedKg: analytics.summary.aggregatedTradedKg,
              totalVerifiedTransfersCount: analytics.summary.totalVerifiedTransfersCount,
              totalVerifiedTransfersKg: analytics.summary.totalVerifiedTransfersKg,
            },
          }
        : {}),
      ...(settings.showHotspotsAndTrends
        ? {
            hotspots: settings.showWasteAnalysisReport
              ? analytics.hotspots
              : analytics.hotspots.map(({ recoveredKg: _omitted, ...rest }) => ({
                  ...rest,
                  recoveredKg: null,
                })),
          }
        : {}),
    });
  }),
);

const govCollectorsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(200).optional(),
});

// Verified collector fleet directory (cursor-paginated, strictly gated by showCollectorDetails)
governmentRouter.get(
  "/collectors",
  asyncHandler(async (req: Request, res: Response) => {
    const settings = await getDataSharingSettings();
    if (!settings.showCollectorDetails) {
      sendError(
        res,
        403,
        "COLLECTOR_DETAILS_DISABLED",
        "Collector details sharing is currently disabled by the platform administrator.",
      );
      return;
    }

    const parsed = govCollectorsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const query = parsed.data;

    const cityCorporation = req.user?.cityCorporation;
    const andClauses: Prisma.UserWhereInput[] = [
      { role: Role.COLLECTOR },
      { OR: [{ email: null }, { email: { not: { endsWith: DELETED_EMAIL_SUFFIX } } }] },
      { collectorProfile: { verificationStatus: VerificationStatus.APPROVED } },
    ];
    if (cityCorporation) {
      andClauses.push({ cityCorporation });
    }
    if (query.search) {
      const phoneVariants = buildPhoneSearchVariants(query.search);
      andClauses.push({
        OR: [
          { id: query.search },
          { fullName: { contains: query.search, mode: "insensitive" } },
          { collectorProfile: { serviceArea: { contains: query.search, mode: "insensitive" } } },
          ...phoneVariants.map((prefix) => ({ phone: { startsWith: prefix } })),
        ],
      });
    }

    const collectors = await prisma.user.findMany({
      where: { AND: andClauses },
      include: {
        collectorProfile: true,
        collectorStocks: { select: { weightKg: true } },
        _count: { select: { pickupRequestsAssigned: { where: { status: PickupStatus.COMPLETED } } } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...paginationArgs(query),
    });

    const { items: paginatedCollectors, nextCursor } = paginateResults(collectors, query.limit);

    const handoverCounts =
      paginatedCollectors.length > 0 && settings.showHandovers
        ? await prisma.handoverRequest.groupBy({
            by: ["collectorId", "status"],
            where: {
              collectorId: { in: paginatedCollectors.map((c) => c.id) },
              status: { in: ["PENDING", "ACCEPTED"] },
            },
            _count: { _all: true },
          })
        : [];
    const handoverCount = (id: string, status: string) =>
      handoverCounts.find((h) => h.collectorId === id && h.status === status)?._count._all ?? 0;

    const formattedCollectors = paginatedCollectors.map((c) => {
      const currentStock =
        Math.round(c.collectorStocks.reduce((sum, stock) => sum + stock.weightKg, 0) * 100) / 100;

      return {
        id: c.id,
        name: c.fullName,
        phone: c.phone ?? null,
        vehicleType: c.collectorProfile?.vehicleType ?? null,
        vehicleNumber: c.collectorProfile?.vehicleNumber || null,
        licenseNumber: c.collectorProfile?.licenseNumber || null,
        cityCorporation: c.cityCorporation,
        assignedArea: c.collectorProfile?.serviceArea || null,
        serviceAreaRadiusKm: c.collectorProfile?.serviceAreaRadiusKm ?? null,
        totalCompletedPickups: c._count.pickupRequestsAssigned,
        currentStock,
        pendingHandovers: settings.showHandovers ? handoverCount(c.id, "PENDING") : null,
        acceptedHandovers: settings.showHandovers ? handoverCount(c.id, "ACCEPTED") : null,
        status: c.isBanned ? ("BANNED" as const) : ("ACTIVE" as const),
      };
    });

    sendData(res, 200, {
      collectors: formattedCollectors,
      nextCursor,
      handoversShared: settings.showHandovers,
    });
  }),
);

async function ensureDefaultGovernmentPrograms() {
  // Demo data only: officials must never see made-up programmes as real figures.
  if (env.NODE_ENV === "production") return;
  const count = await prisma.governmentProgram.count();
  if (count > 0) return;

  const now = new Date();
  const oneMonthAgo = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const twoMonthsAhead = new Date(now.getFullYear(), now.getMonth() + 2, 28);

  try {
    await prisma.governmentProgram.createMany({
      data: [
        {
          title: "Plastic Bottle Collection Drive — Mirpur",
          description: "Source-segregated PET & HDPE recovery campaign in Ward 6, 7 & 11 under Solid Waste Management Rules 2021.",
          agency: "Dhaka North City Corporation (DNCC)",
          cityCorporation: "DNCC",
          targetArea: "Mirpur",
          targetWeightKg: 500,
          collectedWeightKg: 342,
          status: "ONGOING",
          startDate: oneMonthAgo,
          endDate: twoMonthsAhead,
        },
        {
          title: "E-Waste Recovery Campaign — Gulshan / Banani",
          description: "Authorized collection of household electronics, circuit boards, and batteries for certified dismantling.",
          agency: "Department of Environment (DoE)",
          cityCorporation: "DNCC",
          targetArea: "Gulshan / Banani",
          targetWeightKg: 200,
          collectedWeightKg: 89,
          status: "ONGOING",
          startDate: oneMonthAgo,
          endDate: twoMonthsAhead,
        },
        {
          title: "Paper & Cardboard Drive — Dhanmondi",
          description: "Municipal paper, carton, and book recovery program in partnership with verified local collectors.",
          agency: "Dhaka South City Corporation (DSCC)",
          cityCorporation: "DSCC",
          targetArea: "Dhanmondi",
          targetWeightKg: 400,
          collectedWeightKg: 412,
          status: "COMPLETED",
          startDate: new Date(now.getFullYear(), now.getMonth() - 3, 1),
          endDate: oneMonthAgo,
        },
      ],
    });
  } catch {
    // Ignore concurrent seed race
  }
}

governmentRouter.get(
  "/programs",
  asyncHandler(async (req: Request, res: Response) => {
    await ensureDefaultGovernmentPrograms();
    const cityCorporation = req.user?.cityCorporation ?? undefined;

    const programs = await prisma.governmentProgram.findMany({
      where: cityCorporation ? { OR: [{ cityCorporation }, { cityCorporation: null }] } : {},
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
    });

    sendData(res, 200, { programs });
  }),
);

const createProgramSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional(),
  agency: z.string().trim().min(2).max(120),
  targetArea: z.string().trim().min(2).max(120),
  targetWeightKg: z.number().positive().max(100000),
  status: z.enum(["PLANNED", "ONGOING", "COMPLETED"]).default("ONGOING"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  categories: z.array(z.nativeEnum(WasteCategory)).max(7).optional(),
  partnerIds: z.array(z.string().max(64)).max(20).optional(),
});

/** Partners must be active and belong to this city (or be national). */
async function cityPartnerIds(ids: string[] | undefined, city: CityCorporation): Promise<string[] | null> {
  if (!ids?.length) return [];
  const rows = await prisma.institutionalPartner.findMany({
    where: { id: { in: ids }, status: "ACTIVE", OR: [{ cityCorporation: city }, { cityCorporation: null }] },
    select: { id: true },
  });
  return rows.length === new Set(ids).size ? rows.map((r) => r.id) : null;
}

governmentRouter.post(
  "/programs",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = createProgramSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const now = new Date();
    const start = parsed.data.startDate ? new Date(parsed.data.startDate) : now;
    const end = parsed.data.endDate
      ? new Date(parsed.data.endDate)
      : new Date(now.getFullYear(), now.getMonth() + 2, 28);

    const partnerIds = await cityPartnerIds(parsed.data.partnerIds, req.user!.cityCorporation!);
    if (!partnerIds) {
      sendError(res, 400, "PARTNER_NOT_FOUND", "Choose active partners from your city.");
      return;
    }
    const program = await prisma.governmentProgram.create({
      data: {
        categories: parsed.data.categories ?? [],
        partners: { connect: partnerIds.map((id) => ({ id })) },
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        agency: parsed.data.agency,
        cityCorporation: req.user?.cityCorporation ?? null,
        targetArea: parsed.data.targetArea,
        targetWeightKg: parsed.data.targetWeightKg,
        collectedWeightKg: 0,
        status: parsed.data.status,
        startDate: start,
        endDate: end,
      },
    });
    void recordActorAudit(req.user!, { action: "PROGRAM_CREATE", entityType: "PROGRAM", entityId: program.id, metadata: { title: program.title } });

    sendData(res, 201, { program });
  }),
);

governmentRouter.get(
  "/facilities",
  asyncHandler(async (req: Request, res: Response) => {
    const cityCorporation = req.user?.cityCorporation ?? undefined;

    const dealers = await prisma.user.findMany({
      where: {
        role: "DEALER",
        isBanned: false,
        dealerProfile: { is: { verificationStatus: "APPROVED" } },
        ...(cityCorporation ? { OR: [{ cityCorporation }, { cityCorporation: null }] } : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        cityCorporation: true,
        formattedAddress: true,
        dealerProfile: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const facilities = dealers
      .filter((d) => d.dealerProfile)
      .map((d) => ({
        id: d.id,
        name: d.dealerProfile!.businessName || d.fullName,
        type: d.dealerProfile!.businessType,
        tradeLicenseNumber: d.dealerProfile!.tradeLicenseNumber,
        serviceArea: d.dealerProfile!.serviceArea || "Dhaka",
        address: d.dealerProfile!.formattedAddress || d.formattedAddress || "Dhaka",
        cityCorporation: d.cityCorporation,
        acceptedCategories: d.dealerProfile!.acceptedCategories,
        verificationStatus: d.dealerProfile!.verificationStatus,
      }));

    sendData(res, 200, { facilities });
  }),
);

// --- Programme detail and updates -------------------------------------------------

governmentRouter.get(
  "/programs/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const city = req.user!.cityCorporation!;
    const program = await prisma.governmentProgram.findFirst({
      where: { id: req.params.id, OR: [{ cityCorporation: city }, { cityCorporation: null }] },
      include: {
        partners: { select: { id: true, name: true, partnerType: true, status: true } },
        handovers: {
          where: { status: "ACCEPTED" },
          select: { id: true, receivedWeightKg: true, totalWeightKg: true, reviewedAt: true, facility: { select: { name: true } } },
          orderBy: { reviewedAt: "desc" },
          take: 50,
        },
      },
    });
    if (!program) {
      sendError(res, 404, "NOT_FOUND", "Programme not found.");
      return;
    }
    const verifiedKg = program.handovers.reduce((a, h) => a + (h.receivedWeightKg ?? h.totalWeightKg), 0);
    sendData(res, 200, { program, verifiedHandoverKg: Math.round(verifiedKg * 100) / 100, editable: program.cityCorporation === city });
  }),
);

const updateProgramSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  targetArea: z.string().trim().min(2).max(120).optional(),
  targetWeightKg: z.number().positive().max(100000).optional(),
  status: z.enum(["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"]).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  categories: z.array(z.nativeEnum(WasteCategory)).max(7).optional(),
  partnerIds: z.array(z.string().max(64)).max(20).optional(),
});

governmentRouter.patch(
  "/programs/:id",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateProgramSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const city = req.user!.cityCorporation!;
    const existing = await prisma.governmentProgram.findFirst({ where: { id: req.params.id, cityCorporation: city }, select: { id: true } });
    if (!existing) {
      sendError(res, 404, "NOT_FOUND", "Programme not found in your city.");
      return;
    }
    const { partnerIds, startDate, endDate, ...rest } = parsed.data;
    const partners = partnerIds === undefined ? undefined : await cityPartnerIds(partnerIds, city);
    if (partners === null) {
      sendError(res, 400, "PARTNER_NOT_FOUND", "Choose active partners from your city.");
      return;
    }
    const program = await prisma.governmentProgram.update({
      where: { id: existing.id },
      data: {
        ...rest,
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(endDate ? { endDate: new Date(endDate) } : {}),
        ...(partners ? { partners: { set: partners.map((id) => ({ id })) } } : {}),
      },
    });
    void recordActorAudit(req.user!, { action: "PROGRAM_UPDATE", entityType: "PROGRAM", entityId: program.id, metadata: { fields: Object.keys(parsed.data) } });
    sendData(res, 200, { program });
  }),
);

// --- Authorised collection facilities (Pathway B receiving points) -----------------

const facilitySchema = z.object({
  name: z.string().trim().min(2).max(160),
  facilityType: z.enum(["COLLECTION_POINT", "TRANSFER_STATION", "CONTRACTOR_YARD", "PROCESSOR"]),
  ward: z.string().trim().max(60).nullable().optional(),
  address: z.string().trim().min(3).max(300),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  acceptedCategories: z.array(z.nativeEnum(WasteCategory)).max(7).default([]),
  contactName: z.string().trim().max(120).nullable().optional(),
  contactPhone: z.string().trim().max(30).nullable().optional(),
  agreementReference: z.string().trim().max(160).nullable().optional(),
  agreementDocumentUrl: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

governmentRouter.get(
  "/authorized-facilities",
  asyncHandler(async (req: Request, res: Response) => {
    const facilities = await prisma.governmentFacility.findMany({
      where: { cityCorporation: req.user!.cityCorporation! },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { _count: { select: { handovers: true } } },
    });
    sendData(res, 200, { facilities });
  }),
);

governmentRouter.post(
  "/authorized-facilities",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = facilitySchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const facility = await prisma.governmentFacility.create({
      data: { ...parsed.data, cityCorporation: req.user!.cityCorporation!, createdById: req.user!.id },
    });
    void recordActorAudit(req.user!, { action: "FACILITY_CREATE", entityType: "FACILITY", entityId: facility.id, metadata: { name: facility.name } });
    sendData(res, 201, { facility });
  }),
);

governmentRouter.patch(
  "/authorized-facilities/:id",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = facilitySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { count } = await prisma.governmentFacility.updateMany({
      where: { id: req.params.id, cityCorporation: req.user!.cityCorporation! },
      data: parsed.data,
    });
    if (count === 0) {
      sendError(res, 404, "NOT_FOUND", "Facility not found in your city.");
      return;
    }
    void recordActorAudit(req.user!, { action: "FACILITY_UPDATE", entityType: "FACILITY", entityId: req.params.id, metadata: { fields: Object.keys(parsed.data) } });
    sendData(res, 200, { facility: await prisma.governmentFacility.findUnique({ where: { id: req.params.id } }) });
  }),
);

// --- Institutional partners -----------------------------------------------------

const partnerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  partnerType: z.enum(["NGO", "RECYCLER", "CONTRACTOR", "AGENCY", "CORPORATE", "COMMUNITY"]),
  contactName: z.string().trim().max(120).nullable().optional(),
  contactEmail: z.string().trim().toLowerCase().email().max(200).nullable().optional(),
  contactPhone: z.string().trim().max(30).nullable().optional(),
  agreementReference: z.string().trim().max(160).nullable().optional(),
  agreementDocumentUrl: z.string().trim().url().startsWith("https://").max(500).nullable().optional(),
  status: z.enum(["PENDING", "ACTIVE", "ENDED"]).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

governmentRouter.get(
  "/partners",
  asyncHandler(async (req: Request, res: Response) => {
    const partners = await prisma.institutionalPartner.findMany({
      where: { OR: [{ cityCorporation: req.user!.cityCorporation! }, { cityCorporation: null }] },
      orderBy: [{ status: "asc" }, { name: "asc" }],
      include: { programs: { select: { id: true, title: true, status: true } } },
    });
    sendData(res, 200, { partners });
  }),
);

governmentRouter.post(
  "/partners",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = partnerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const partner = await prisma.institutionalPartner.create({
      data: { ...parsed.data, cityCorporation: req.user!.cityCorporation!, createdById: req.user!.id },
    });
    void recordActorAudit(req.user!, { action: "PARTNER_CREATE", entityType: "PARTNER", entityId: partner.id, metadata: { name: partner.name } });
    sendData(res, 201, { partner });
  }),
);

governmentRouter.patch(
  "/partners/:id",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = partnerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { count } = await prisma.institutionalPartner.updateMany({
      where: { id: req.params.id, cityCorporation: req.user!.cityCorporation! },
      data: parsed.data,
    });
    if (count === 0) {
      sendError(res, 404, "NOT_FOUND", "Partner not found in your city.");
      return;
    }
    void recordActorAudit(req.user!, { action: "PARTNER_UPDATE", entityType: "PARTNER", entityId: req.params.id, metadata: { fields: Object.keys(parsed.data) } });
    sendData(res, 200, { partner: await prisma.institutionalPartner.findUnique({ where: { id: req.params.id } }) });
  }),
);

// --- Report exports: logged for accountability, listed as report history ---------

governmentRouter.post(
  "/reports/exports",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = z
      .object({ format: z.enum(["CSV", "PDF"]), range: z.string().trim().max(20), category: z.nativeEnum(WasteCategory).optional() })
      .safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    await recordActorAudit(req.user!, {
      action: "REPORT_EXPORT",
      entityType: "REPORT",
      entityId: req.user!.cityCorporation!,
      metadata: parsed.data,
    });
    sendData(res, 201, { ok: true });
  }),
);

governmentRouter.get(
  "/reports/exports",
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.adminAuditLog.findMany({
      where: { action: "REPORT_EXPORT", entityType: "REPORT", entityId: req.user!.cityCorporation! },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, metadata: true, createdAt: true, admin: { select: { fullName: true } } },
    });
    sendData(res, 200, {
      exports: rows.map((r) => ({ id: r.id, ...(r.metadata as object), exportedBy: r.admin.fullName, createdAt: r.createdAt })),
    });
  }),
);

