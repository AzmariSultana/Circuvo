import { SupportThreadStatus, WasteAnalysisReviewStatus, WasteCategory } from "@prisma/client";
import { OPEN_HANDOVER_SQL } from "./handoverStatus";
import { z } from "zod";
import { cached, invalidateCache } from "./cache";
import { DAY_MS, dhakaDayKey, startOfMonthInDhaka, startOfTodayInDhaka, startOfTomorrowInDhaka } from "./dhakaTime";
import { invalidateMunicipalAnalyticsCache } from "./municipalAnalytics";
import { prisma } from "./prisma";

export const OVERVIEW_RANGES = ["today", "7d", "30d"] as const;
export type OverviewRange = (typeof OVERVIEW_RANGES)[number];

/** NONE = records with no city corporation yet, so ALL always equals DNCC + DSCC + NONE. */
export const OVERVIEW_CITIES = ["ALL", "DNCC", "DSCC", "NONE"] as const;
export type OverviewCity = (typeof OVERVIEW_CITIES)[number];

export const adminOverviewQuerySchema = z.object({
  range: z.enum(OVERVIEW_RANGES).default("7d"),
  city: z.enum(OVERVIEW_CITIES).default("ALL"),
});

export interface PeriodDelta {
  value: number;
  previous: number;
  delta: number;
  deltaPercent: number | null;
}

export interface NullablePeriodDelta {
  value: number | null;
  previous: number | null;
  delta: number | null;
  deltaPercent: number | null;
}

export interface OverviewCategoryRow {
  category: WasteCategory;
  kg: number;
  previousKg: number;
  percent: number;
}

export interface OverviewWindows {
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
  todayStart: Date;
  tomorrowStart: Date;
  monthStart: Date;
}

export interface AdminOverviewResponse {
  meta: {
    range: OverviewRange;
    city: OverviewCity;
    periodStart: string;
    periodEnd: string;
    previousPeriodStart: string;
    previousPeriodEnd: string;
    generatedAt: string;
  };
  people: {
    households: {
      total: number;
      newInPeriod: PeriodDelta;
      scopedToCity: boolean;
    };
    collectorsApproved: {
      total: number;
      newInPeriod: PeriodDelta;
    };
    collectorsWaitingApproval: number;
    dealersApproved: {
      total: number;
      newInPeriod: PeriodDelta;
      recyclersCount: number;
      scrapDealersCount: number;
    };
    dealersWaitingApproval: number;
    governmentAccounts: {
      total: number;
    };
  };
  pickups: {
    requested: PeriodDelta;
    completed: PeriodDelta;
    cancelled: PeriodDelta;
    completionRatePercent: PeriodDelta;
    waitingNoOffer24h: {
      count: number;
      scopedToCity: boolean;
    };
    pastDateIncomplete: number;
  };
  scrap: {
    totalKg: PeriodDelta;
    byCategory: OverviewCategoryRow[];
  };
  money: {
    paidBdt: PeriodDelta;
    paidCount: PeriodDelta;
    avgBdtPerPickup: PeriodDelta;
    onlineVsCash: {
      onlineBdt: number;
      cashBdt: number;
      onlineCount: number;
      cashCount: number;
      onlinePercent: number;
      cashPercent: number;
    };
    pendingPayments: {
      count: number;
      amountBdt: number;
    };
    cashDisputes: {
      openCount: number;
      inPeriod: PeriodDelta;
    };
  };
  quality: {
    averageRating: NullablePeriodDelta & {
      countInPeriod: number;
      overall: number | null;
      overallCount: number;
    };
    openComplaints: number;
    complaintsFiledInPeriod: PeriodDelta;
    averageCompletionHours: NullablePeriodDelta;
  };
  platformCost: {
    aiScansInPeriod: PeriodDelta;
    aiScansToday: number;
    aiScansThisMonth: number;
    photoUploadsInPeriod: PeriodDelta;
    photoUploadsThisMonth: number;
    scopedToCity: boolean;
  };
  needsAttention: {
    waitingNoOffer24h: number;
    pastDateIncomplete: number;
    pendingCollectors: number;
    pendingDealers: number;
    openComplaints: number;
    cashDisputes: number;
    pendingWasteReviews: number;
    supportOpen: number;
    supportUnread: number;
  };
  operations: {
    inFlightPickups: {
      total: number;
      pending: number;
      assigned: number;
      enRoute: number;
      arrived: number;
      verifyingWeights: number;
      stoppedCount: number;
    };
    collectorStock: {
      totalKg: number;
      collectorsWithStock: number;
    };
    handovers: {
      pendingCount: number;
      pendingKg: number;
      acceptedKgInPeriod: PeriodDelta;
    };
    dealerTransactions: {
      pendingCount: number;
      pendingKg: number;
      acceptedCountInPeriod: PeriodDelta;
      acceptedKgInPeriod: PeriodDelta;
      acceptedValueBdtInPeriod: PeriodDelta;
      verifiedRecycledKg: number;
      aggregatedTradedKg: number;
    };
    governmentPrograms: {
      activeCount: number;
      completedCount: number;
      totalTargetKg: number;
      totalCollectedKg: number;
    };
  };
  trends: {
    date: string;
    completedCount: number;
    weightKg: number;
  }[];
}

const OVERVIEW_TTL_SECONDS = 60;
const DELETED_EMAIL_PATTERN = "%@deleted.circuvo.invalid";

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function buildOverviewWindows(range: OverviewRange, nowMs: number = Date.now()): OverviewWindows {
  const todayStart = startOfTodayInDhaka(nowMs);
  const tomorrowStart = startOfTomorrowInDhaka(nowMs);
  const monthStart = startOfMonthInDhaka(nowMs);
  const days = range === "today" ? 1 : range === "7d" ? 7 : 30;
  const spanMs = days * DAY_MS;

  const currentEnd = tomorrowStart;
  const currentStart = new Date(currentEnd.getTime() - spanMs);
  const previousEnd = currentStart;
  const previousStart = new Date(previousEnd.getTime() - spanMs);

  return {
    currentStart,
    currentEnd,
    previousStart,
    previousEnd,
    todayStart,
    tomorrowStart,
    monthStart,
  };
}

export function metricDelta(value: number, previous: number, decimals: number = 0): PeriodDelta {
  const v = roundTo(value, decimals);
  const p = roundTo(previous, decimals);
  const delta = roundTo(v - p, decimals);
  const deltaPercent = p > 0 ? roundTo(((v - p) / p) * 100, 1) : null;
  return { value: v, previous: p, delta, deltaPercent };
}

export function nullableMetricDelta(
  value: number | null,
  previous: number | null,
  decimals: number = 1,
): NullablePeriodDelta {
  if (value === null) {
    return {
      value: null,
      previous: previous === null ? null : roundTo(previous, decimals),
      delta: null,
      deltaPercent: null,
    };
  }
  const v = roundTo(value, decimals);
  if (previous === null) {
    return { value: v, previous: null, delta: null, deltaPercent: null };
  }
  const p = roundTo(previous, decimals);
  const delta = roundTo(v - p, decimals);
  const deltaPercent = p > 0 ? roundTo(((v - p) / p) * 100, 1) : null;
  return { value: v, previous: p, delta, deltaPercent };
}

export function completionRatePercent(completed: number, cancelled: number): number {
  const resolved = completed + cancelled;
  if (resolved <= 0) return 0;
  return roundTo((completed / resolved) * 100, 1);
}

export function buildCategoryBreakdown(
  rows: { category: string; kgCurrent: number; kgPrev: number }[],
  totalKg: number,
): OverviewCategoryRow[] {
  const knownCategories = new Set<string>(Object.values(WasteCategory));
  return rows
    .filter((row) => knownCategories.has(row.category) && (row.kgCurrent > 0 || row.kgPrev > 0))
    .map((row) => {
      const kg = roundTo(row.kgCurrent, 2);
      const previousKg = roundTo(row.kgPrev, 2);
      const percent = totalKg > 0 ? roundTo((kg / totalKg) * 100, 1) : 0;
      return {
        category: row.category as WasteCategory,
        kg,
        previousKg,
        percent,
      };
    })
    .sort((a, b) => b.kg - a.kg || b.previousKg - a.previousKg || a.category.localeCompare(b.category));
}

export function getAdminOverview(range: OverviewRange, city: OverviewCity): Promise<AdminOverviewResponse> {
  return cached(`admin:overview:${range}:${city}`, OVERVIEW_TTL_SECONDS, () => computeAdminOverview(range, city));
}

export async function invalidateAdminOverviewCache(): Promise<void> {
  await Promise.all([
    ...OVERVIEW_RANGES.flatMap((range) =>
      OVERVIEW_CITIES.map((city) => invalidateCache(`admin:overview:${range}:${city}`)),
    ),
    invalidateMunicipalAnalyticsCache(),
  ]);
}

async function computeAdminOverview(range: OverviewRange, city: OverviewCity): Promise<AdminOverviewResponse> {
  const nowMs = Date.now();
  const windows = buildOverviewWindows(range, nowMs);
  const { currentStart, currentEnd, previousStart, previousEnd, todayStart, tomorrowStart, monthStart } = windows;
  const cutoff24h = new Date(nowMs - DAY_MS);
  const aiFloor = previousStart.getTime() < monthStart.getTime() ? previousStart : monthStart;
  const cityParam: string | null = city === "ALL" ? null : city;

  const [
    householdRows,
    collectorRows,
    requestedRows,
    completedRows,
    cancelledRows,
    waitingNoOfferRows,
    pastDateRows,
    scrapCategoryRows,
    completedPaymentRows,
    pendingPaymentRows,
    cashDisputePeriodRows,
    ratingPeriodRows,
    ratingOverallRows,
    openComplaintRows,
    complaintPeriodRows,
    aiScanRows,
    pendingWasteReviewCount,
    photoUploadRows,
    supportOpenCount,
    supportUnreadCount,
    inFlightRows,
    collectorStockRows,
    pendingHandoverRows,
    acceptedHandoverPeriodRows,
    dealerRows,
    govAccountCount,
    dealerTxSummaryRows,
    govProgramSummaryRows,
    dailyTrendRows,
  ] = await Promise.all([
    prisma.$queryRaw<{ total: number; newCurrent: number; newPrev: number }[]>`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE u."createdAt" >= ${currentStart} AND u."createdAt" < ${currentEnd})::int AS "newCurrent",
        COUNT(*) FILTER (WHERE u."createdAt" >= ${previousStart} AND u."createdAt" < ${previousEnd})::int AS "newPrev"
      FROM "User" u
      WHERE u.role = 'USER'
        AND u."isBanned" = false
        AND (u.email IS NULL OR u.email NOT LIKE ${DELETED_EMAIL_PATTERN})
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      approvedTotal: number;
      approvedNewCurrent: number;
      approvedNewPrev: number;
      waitingApproval: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE cp."verificationStatus" = 'APPROVED')::int AS "approvedTotal",
        COUNT(*) FILTER (
          WHERE cp."verificationStatus" = 'APPROVED'
            AND COALESCE(cp."verificationReviewedAt", cp."createdAt") >= ${currentStart}
            AND COALESCE(cp."verificationReviewedAt", cp."createdAt") < ${currentEnd}
        )::int AS "approvedNewCurrent",
        COUNT(*) FILTER (
          WHERE cp."verificationStatus" = 'APPROVED'
            AND COALESCE(cp."verificationReviewedAt", cp."createdAt") >= ${previousStart}
            AND COALESCE(cp."verificationReviewedAt", cp."createdAt") < ${previousEnd}
        )::int AS "approvedNewPrev",
        COUNT(*) FILTER (WHERE cp."verificationStatus" = 'PENDING')::int AS "waitingApproval"
      FROM "CollectorProfile" cp
      JOIN "User" u ON u.id = cp."userId"
      WHERE u.role = 'COLLECTOR'
        AND u."isBanned" = false
        AND (u.email IS NULL OR u.email NOT LIKE ${DELETED_EMAIL_PATTERN})
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ reqCurrent: number; reqPrev: number }[]>`
      SELECT
        COUNT(*) FILTER (WHERE p."createdAt" >= ${currentStart} AND p."createdAt" < ${currentEnd})::int AS "reqCurrent",
        COUNT(*) FILTER (WHERE p."createdAt" >= ${previousStart} AND p."createdAt" < ${previousEnd})::int AS "reqPrev"
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p."createdAt" >= ${previousStart} AND p."createdAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(p."cityCorporation", r."cityCorporation", c."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      compCurrent: number;
      compPrev: number;
      avgHoursCurrent: number | null;
      avgHoursPrev: number | null;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE p."completedAt" >= ${currentStart} AND p."completedAt" < ${currentEnd})::int AS "compCurrent",
        COUNT(*) FILTER (WHERE p."completedAt" >= ${previousStart} AND p."completedAt" < ${previousEnd})::int AS "compPrev",
        AVG(EXTRACT(EPOCH FROM (p."completedAt" - p."createdAt")) / 3600.0)
          FILTER (WHERE p."completedAt" >= ${currentStart} AND p."completedAt" < ${currentEnd})::float8 AS "avgHoursCurrent",
        AVG(EXTRACT(EPOCH FROM (p."completedAt" - p."createdAt")) / 3600.0)
          FILTER (WHERE p."completedAt" >= ${previousStart} AND p."completedAt" < ${previousEnd})::float8 AS "avgHoursPrev"
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" >= ${previousStart} AND p."completedAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ cancCurrent: number; cancPrev: number }[]>`
      SELECT
        COUNT(*) FILTER (WHERE p."updatedAt" >= ${currentStart} AND p."updatedAt" < ${currentEnd})::int AS "cancCurrent",
        COUNT(*) FILTER (WHERE p."updatedAt" >= ${previousStart} AND p."updatedAt" < ${previousEnd})::int AS "cancPrev"
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'CANCELLED'
        AND p."updatedAt" >= ${previousStart} AND p."updatedAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(p."cityCorporation", r."cityCorporation", c."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM "PickupRequest" p
      WHERE p.status = 'PENDING'
        AND p."createdAt" <= ${cutoff24h}
        AND NOT EXISTS (
          SELECT 1 FROM "Offer" o
          WHERE o."pickupRequestId" = p.id
            AND o.status <> 'WITHDRAWN'
        )
    `,
    prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status IN ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'VERIFYING_WEIGHTS')
        AND p."timeSlotStart" < ${todayStart}
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(p."cityCorporation", r."cityCorporation", c."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ category: string; kgCurrent: number; kgPrev: number }[]>`
      SELECT
        i.category::text AS category,
        COALESCE(SUM(i."exactWeightKg") FILTER (WHERE p."completedAt" >= ${currentStart} AND p."completedAt" < ${currentEnd}), 0)::float8 AS "kgCurrent",
        COALESCE(SUM(i."exactWeightKg") FILTER (WHERE p."completedAt" >= ${previousStart} AND p."completedAt" < ${previousEnd}), 0)::float8 AS "kgPrev"
      FROM "PickupRequestItem" i
      JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" >= ${previousStart} AND p."completedAt" < ${currentEnd}
        AND i."exactWeightKg" IS NOT NULL
        AND (${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam})
      GROUP BY i.category
    `,
    prisma.$queryRaw<{
      paidCurrent: number;
      countCurrent: number;
      paidPrev: number;
      countPrev: number;
      onlineBdt: number;
      onlineCount: number;
      cashBdt: number;
      cashCount: number;
    }[]>`
      SELECT
        COALESCE(SUM(pay.amount) FILTER (WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd}), 0)::float8 AS "paidCurrent",
        COUNT(*) FILTER (WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd})::int AS "countCurrent",
        COALESCE(SUM(pay.amount) FILTER (WHERE pay."updatedAt" >= ${previousStart} AND pay."updatedAt" < ${previousEnd}), 0)::float8 AS "paidPrev",
        COUNT(*) FILTER (WHERE pay."updatedAt" >= ${previousStart} AND pay."updatedAt" < ${previousEnd})::int AS "countPrev",
        COALESCE(SUM(pay.amount) FILTER (
          WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd}
            AND pay."paymentMethod" IN ('SSLCOMMERZ', 'CARD', 'MOBILE_BANKING')
        ), 0)::float8 AS "onlineBdt",
        COUNT(*) FILTER (
          WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd}
            AND pay."paymentMethod" IN ('SSLCOMMERZ', 'CARD', 'MOBILE_BANKING')
        )::int AS "onlineCount",
        COALESCE(SUM(pay.amount) FILTER (
          WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd}
            AND pay."paymentMethod" IN ('COD', 'CASH')
        ), 0)::float8 AS "cashBdt",
        COUNT(*) FILTER (
          WHERE pay."updatedAt" >= ${currentStart} AND pay."updatedAt" < ${currentEnd}
            AND pay."paymentMethod" IN ('COD', 'CASH')
        )::int AS "cashCount"
      FROM "Payment" pay
      JOIN "User" payer ON payer.id = pay."payerId"
      LEFT JOIN "PickupRequest" pk ON pk.id = pay."pickupId"
      WHERE pay.status = 'COMPLETED'
        AND pay."updatedAt" >= ${previousStart} AND pay."updatedAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(pk."cityCorporation", payer."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      pendingCount: number;
      pendingAmountBdt: number;
      openCashDisputes: number;
    }[]>`
      SELECT
        COUNT(*)::int AS "pendingCount",
        COALESCE(SUM(pay.amount), 0)::float8 AS "pendingAmountBdt",
        COUNT(*) FILTER (WHERE pay."cashDisputedAt" IS NOT NULL)::int AS "openCashDisputes"
      FROM "Payment" pay
      JOIN "User" payer ON payer.id = pay."payerId"
      LEFT JOIN "PickupRequest" pk ON pk.id = pay."pickupId"
      WHERE pay.status IN ('PENDING', 'FAILED', 'CANCELLED')
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(pk."cityCorporation", payer."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ disputesCurrent: number; disputesPrev: number }[]>`
      SELECT
        COUNT(*) FILTER (WHERE pay."cashDisputedAt" >= ${currentStart} AND pay."cashDisputedAt" < ${currentEnd})::int AS "disputesCurrent",
        COUNT(*) FILTER (WHERE pay."cashDisputedAt" >= ${previousStart} AND pay."cashDisputedAt" < ${previousEnd})::int AS "disputesPrev"
      FROM "Payment" pay
      JOIN "User" payer ON payer.id = pay."payerId"
      LEFT JOIN "PickupRequest" pk ON pk.id = pay."pickupId"
      WHERE pay."cashDisputedAt" >= ${previousStart} AND pay."cashDisputedAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(pk."cityCorporation", payer."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      avgCurrent: number | null;
      countCurrent: number;
      avgPrev: number | null;
      countPrev: number;
    }[]>`
      SELECT
        AVG(r.score) FILTER (WHERE r."createdAt" >= ${currentStart} AND r."createdAt" < ${currentEnd})::float8 AS "avgCurrent",
        COUNT(*) FILTER (WHERE r."createdAt" >= ${currentStart} AND r."createdAt" < ${currentEnd})::int AS "countCurrent",
        AVG(r.score) FILTER (WHERE r."createdAt" >= ${previousStart} AND r."createdAt" < ${previousEnd})::float8 AS "avgPrev",
        COUNT(*) FILTER (WHERE r."createdAt" >= ${previousStart} AND r."createdAt" < ${previousEnd})::int AS "countPrev"
      FROM "Rating" r
      JOIN "User" c ON c.id = r."collectorId"
      WHERE r."createdAt" >= ${previousStart} AND r."createdAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ overallAvg: number | null; overallCount: number }[]>`
      SELECT
        (SUM(cp."averageRating" * cp."totalRatings") / NULLIF(SUM(cp."totalRatings"), 0))::float8 AS "overallAvg",
        COALESCE(SUM(cp."totalRatings"), 0)::int AS "overallCount"
      FROM "CollectorProfile" cp
      JOIN "User" u ON u.id = cp."userId"
      WHERE cp."totalRatings" > 0
        AND cp."averageRating" IS NOT NULL
        AND u."isBanned" = false
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ openCount: number }[]>`
      SELECT COUNT(*)::int AS "openCount"
      FROM "Complaint" comp
      LEFT JOIN "PickupRequest" p ON p.id = comp."pickupRequestId"
      LEFT JOIN "User" pc ON pc.id = p."assignedCollectorId"
      LEFT JOIN "User" au ON au.id = comp."againstUserId"
      WHERE comp.status IN ('OPEN', 'IN_REVIEW')
        AND (${cityParam}::text IS NULL OR COALESCE(p."cityCorporation"::text, pc."cityCorporation"::text, au."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ filedCurrent: number; filedPrev: number }[]>`
      SELECT
        COUNT(*) FILTER (WHERE comp."createdAt" >= ${currentStart} AND comp."createdAt" < ${currentEnd})::int AS "filedCurrent",
        COUNT(*) FILTER (WHERE comp."createdAt" >= ${previousStart} AND comp."createdAt" < ${previousEnd})::int AS "filedPrev"
      FROM "Complaint" comp
      LEFT JOIN "PickupRequest" p ON p.id = comp."pickupRequestId"
      LEFT JOIN "User" pc ON pc.id = p."assignedCollectorId"
      LEFT JOIN "User" au ON au.id = comp."againstUserId"
      WHERE comp."createdAt" >= ${previousStart} AND comp."createdAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(p."cityCorporation"::text, pc."cityCorporation"::text, au."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      scansCurrent: number;
      scansPrev: number;
      scansToday: number;
      scansThisMonth: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE w."createdAt" >= ${currentStart} AND w."createdAt" < ${currentEnd})::int AS "scansCurrent",
        COUNT(*) FILTER (WHERE w."createdAt" >= ${previousStart} AND w."createdAt" < ${previousEnd})::int AS "scansPrev",
        COUNT(*) FILTER (WHERE w."createdAt" >= ${todayStart} AND w."createdAt" < ${tomorrowStart})::int AS "scansToday",
        COUNT(*) FILTER (WHERE w."createdAt" >= ${monthStart} AND w."createdAt" < ${tomorrowStart})::int AS "scansThisMonth"
      FROM "WasteAnalysisReport" w
      JOIN "User" wu ON wu.id = w."requesterId"
      WHERE w."createdAt" >= ${aiFloor} AND w."createdAt" < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(wu."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.wasteAnalysisReport.count({
      where: {
        needsAdminReview: true,
        reviewStatus: WasteAnalysisReviewStatus.PENDING,
        ...(cityParam ? { requester: { cityCorporation: cityParam === "NONE" ? null : (cityParam as "DNCC" | "DSCC") } } : {}),
      },
    }),
    prisma.$queryRaw<{
      photosCurrent: number;
      photosPrev: number;
      photosThisMonth: number;
    }[]>`
      WITH period_urls AS (
        SELECT url, MIN("createdAt") AS first_seen
        FROM (
          SELECT unnest("photoUrls") AS url, "createdAt"
          FROM "PickupRequest"
          WHERE "createdAt" >= ${aiFloor} AND "createdAt" < ${currentEnd}
            AND cardinality("photoUrls") > 0
          UNION ALL
          SELECT unnest("photoUrls") AS url, "createdAt"
          FROM "WasteAnalysisReport"
          WHERE "createdAt" >= ${aiFloor} AND "createdAt" < ${currentEnd}
            AND cardinality("photoUrls") > 0
          UNION ALL
          SELECT unnest(photos) AS url, "createdAt"
          FROM "Complaint"
          WHERE "createdAt" >= ${aiFloor} AND "createdAt" < ${currentEnd}
            AND cardinality(photos) > 0
        ) raw
        GROUP BY url
      )
      SELECT
        COUNT(*) FILTER (WHERE first_seen >= ${currentStart} AND first_seen < ${currentEnd})::int AS "photosCurrent",
        COUNT(*) FILTER (WHERE first_seen >= ${previousStart} AND first_seen < ${previousEnd})::int AS "photosPrev",
        COUNT(*) FILTER (WHERE first_seen >= ${monthStart} AND first_seen < ${tomorrowStart})::int AS "photosThisMonth"
      FROM period_urls
    `,
    prisma.supportThread.count({ where: { status: SupportThreadStatus.OPEN } }),
    prisma.supportThread.count({ where: { unreadByAdmin: { gt: 0 } } }),
    prisma.$queryRaw<{
      total: number;
      pending: number;
      assigned: number;
      enRoute: number;
      arrived: number;
      verifyingWeights: number;
      stoppedCount: number;
    }[]>`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE p.status = 'PENDING')::int AS pending,
        COUNT(*) FILTER (WHERE p.status = 'ASSIGNED')::int AS assigned,
        COUNT(*) FILTER (WHERE p.status = 'EN_ROUTE')::int AS "enRoute",
        COUNT(*) FILTER (WHERE p.status = 'ARRIVED')::int AS arrived,
        COUNT(*) FILTER (WHERE p.status = 'VERIFYING_WEIGHTS')::int AS "verifyingWeights",
        COUNT(*) FILTER (WHERE p."stoppedAt" IS NOT NULL)::int AS "stoppedCount"
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status IN ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'VERIFYING_WEIGHTS')
        AND (${cityParam}::text IS NULL OR COALESCE(COALESCE(p."cityCorporation", r."cityCorporation", c."cityCorporation")::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ totalKg: number; collectorsWithStock: number }[]>`
      SELECT
        COALESCE(SUM(cs."weightKg"), 0)::float8 AS "totalKg",
        COUNT(DISTINCT cs."collectorId")::int AS "collectorsWithStock"
      FROM "CollectorStock" cs
      JOIN "User" u ON u.id = cs."collectorId"
      WHERE cs."weightKg" > 0
        AND u."isBanned" = false
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ pendingCount: number; pendingKg: number }[]>`
      SELECT
        COUNT(*)::int AS "pendingCount",
        COALESCE(SUM(h."totalWeightKg"), 0)::float8 AS "pendingKg"
      FROM "HandoverRequest" h
      JOIN "User" u ON u.id = h."collectorId"
      WHERE h.status IN ${OPEN_HANDOVER_SQL}
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{ kgCurrent: number; kgPrev: number }[]>`
      SELECT
        COALESCE(SUM(h."totalWeightKg") FILTER (WHERE COALESCE(h."reviewedAt", h."createdAt") >= ${currentStart} AND COALESCE(h."reviewedAt", h."createdAt") < ${currentEnd}), 0)::float8 AS "kgCurrent",
        COALESCE(SUM(h."totalWeightKg") FILTER (WHERE COALESCE(h."reviewedAt", h."createdAt") >= ${previousStart} AND COALESCE(h."reviewedAt", h."createdAt") < ${previousEnd}), 0)::float8 AS "kgPrev"
      FROM "HandoverRequest" h
      JOIN "User" u ON u.id = h."collectorId"
      WHERE h.status = 'ACCEPTED'
        AND COALESCE(h."reviewedAt", h."createdAt") >= ${previousStart}
        AND COALESCE(h."reviewedAt", h."createdAt") < ${currentEnd}
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.$queryRaw<{
      approvedTotal: number;
      approvedNewCurrent: number;
      approvedNewPrev: number;
      waitingApproval: number;
      recyclersCount: number;
      scrapDealersCount: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE dp."verificationStatus" = 'APPROVED')::int AS "approvedTotal",
        COUNT(*) FILTER (
          WHERE dp."verificationStatus" = 'APPROVED'
            AND COALESCE(dp."verificationReviewedAt", dp."createdAt") >= ${currentStart}
            AND COALESCE(dp."verificationReviewedAt", dp."createdAt") < ${currentEnd}
        )::int AS "approvedNewCurrent",
        COUNT(*) FILTER (
          WHERE dp."verificationStatus" = 'APPROVED'
            AND COALESCE(dp."verificationReviewedAt", dp."createdAt") >= ${previousStart}
            AND COALESCE(dp."verificationReviewedAt", dp."createdAt") < ${previousEnd}
        )::int AS "approvedNewPrev",
        COUNT(*) FILTER (WHERE dp."verificationStatus" = 'PENDING')::int AS "waitingApproval",
        COUNT(*) FILTER (WHERE dp."verificationStatus" = 'APPROVED' AND dp."businessType" = 'RECYCLER')::int AS "recyclersCount",
        COUNT(*) FILTER (WHERE dp."verificationStatus" = 'APPROVED' AND dp."businessType" <> 'RECYCLER')::int AS "scrapDealersCount"
      FROM "DealerProfile" dp
      JOIN "User" u ON u.id = dp."userId"
      WHERE u.role = 'DEALER'
        AND u."isBanned" = false
        AND (u.email IS NULL OR u.email NOT LIKE ${DELETED_EMAIL_PATTERN})
        AND (${cityParam}::text IS NULL OR COALESCE(u."cityCorporation"::text, 'NONE') = ${cityParam})
    `,
    prisma.user.count({
      where: {
        role: "GOVERNMENT",
        isBanned: false,
        ...(cityParam ? { cityCorporation: cityParam === "NONE" ? null : (cityParam as "DNCC" | "DSCC") } : {}),
      },
    }),
    prisma.$queryRaw<{
      pendingCount: number;
      pendingKg: number;
      countCurrent: number;
      countPrev: number;
      kgCurrent: number;
      kgPrev: number;
      valueCurrent: number;
      valuePrev: number;
      verifiedRecycledKg: number;
      aggregatedTradedKg: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE dt.status = 'PENDING')::int AS "pendingCount",
        COALESCE(SUM(dt."totalWeightKg") FILTER (WHERE dt.status = 'PENDING'), 0)::float8 AS "pendingKg",
        COUNT(*) FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${currentStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${currentEnd}
        )::int AS "countCurrent",
        COUNT(*) FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${previousStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${previousEnd}
        )::int AS "countPrev",
        COALESCE(SUM(dt."totalWeightKg") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${currentStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${currentEnd}
        ), 0)::float8 AS "kgCurrent",
        COALESCE(SUM(dt."totalWeightKg") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${previousStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${previousEnd}
        ), 0)::float8 AS "kgPrev",
        COALESCE(SUM(dt."totalAmountBdt") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${currentStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${currentEnd}
        ), 0)::float8 AS "valueCurrent",
        COALESCE(SUM(dt."totalAmountBdt") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${previousStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${previousEnd}
        ), 0)::float8 AS "valuePrev",
        COALESCE(SUM(dt."totalWeightKg") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND dp."businessType" = 'RECYCLER'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${currentStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${currentEnd}
        ), 0)::float8 AS "verifiedRecycledKg",
        COALESCE(SUM(dt."totalWeightKg") FILTER (
          WHERE dt.status = 'ACCEPTED'
            AND COALESCE(dp."businessType", 'SCRAP_DEALER') <> 'RECYCLER'
            AND COALESCE(dt."completedAt", dt."createdAt") >= ${currentStart}
            AND COALESCE(dt."completedAt", dt."createdAt") < ${currentEnd}
        ), 0)::float8 AS "aggregatedTradedKg"
      FROM "DealerTransaction" dt
      JOIN "User" c ON c.id = dt."collectorId"
      LEFT JOIN "DealerProfile" dp ON dp."userId" = dt."dealerId"
      WHERE ${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam}
    `,
    prisma.$queryRaw<{
      activeCount: number;
      completedCount: number;
      targetKg: number;
      collectedKg: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE gp.status = 'ONGOING')::int AS "activeCount",
        COUNT(*) FILTER (WHERE gp.status = 'COMPLETED')::int AS "completedCount",
        COALESCE(SUM(gp."targetWeightKg"), 0)::float8 AS "targetKg",
        COALESCE(SUM(gp."collectedWeightKg"), 0)::float8 AS "collectedKg"
      FROM "GovernmentProgram" gp
      WHERE ${cityParam}::text IS NULL OR COALESCE(gp."cityCorporation"::text, 'NONE') = ${cityParam} OR gp."cityCorporation" IS NULL
    `,
    prisma.$queryRaw<{ date: string; count: number; weightKg: number }[]>`
      SELECT
        to_char((p."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS date,
        COUNT(DISTINCT p.id)::int AS count,
        COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS "weightKg"
      FROM "PickupRequest" p
      LEFT JOIN "PickupRequestItem" i ON i."pickupRequestId" = p.id
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" >= ${ new Date(tomorrowStart.getTime() - 14 * DAY_MS) }
        AND p."completedAt" < ${tomorrowStart}
        AND (${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam})
      GROUP BY 1
      ORDER BY 1
    `,
  ]);

  const households = householdRows[0] ?? { total: 0, newCurrent: 0, newPrev: 0 };
  const collectors = collectorRows[0] ?? {
    approvedTotal: 0,
    approvedNewCurrent: 0,
    approvedNewPrev: 0,
    waitingApproval: 0,
  };
  const requested = requestedRows[0] ?? { reqCurrent: 0, reqPrev: 0 };
  const completed = completedRows[0] ?? {
    compCurrent: 0,
    compPrev: 0,
    avgHoursCurrent: null,
    avgHoursPrev: null,
  };
  const cancelled = cancelledRows[0] ?? { cancCurrent: 0, cancPrev: 0 };
  const waitingNoOffer24hCount = waitingNoOfferRows[0]?.count ?? 0;
  const pastDateIncompleteCount = pastDateRows[0]?.count ?? 0;

  const totalKgCurrent = scrapCategoryRows.reduce((sum, r) => sum + (r.kgCurrent ?? 0), 0);
  const totalKgPrev = scrapCategoryRows.reduce((sum, r) => sum + (r.kgPrev ?? 0), 0);
  const byCategory = buildCategoryBreakdown(scrapCategoryRows, roundTo(totalKgCurrent, 2));

  const paid = completedPaymentRows[0] ?? {
    paidCurrent: 0,
    countCurrent: 0,
    paidPrev: 0,
    countPrev: 0,
    onlineBdt: 0,
    onlineCount: 0,
    cashBdt: 0,
    cashCount: 0,
  };
  const pendingPay = pendingPaymentRows[0] ?? {
    pendingCount: 0,
    pendingAmountBdt: 0,
    openCashDisputes: 0,
  };
  const cashDisputesPeriod = cashDisputePeriodRows[0] ?? { disputesCurrent: 0, disputesPrev: 0 };
  const avgBdtCurrent = paid.countCurrent > 0 ? paid.paidCurrent / paid.countCurrent : 0;
  const avgBdtPrev = paid.countPrev > 0 ? paid.paidPrev / paid.countPrev : 0;
  const methodTotalBdt = paid.onlineBdt + paid.cashBdt;
  const onlinePercent = methodTotalBdt > 0 ? roundTo((paid.onlineBdt / methodTotalBdt) * 100, 1) : 0;
  const cashPercent = methodTotalBdt > 0 ? roundTo(100 - onlinePercent, 1) : 0;

  const ratingPeriod = ratingPeriodRows[0] ?? { avgCurrent: null, countCurrent: 0, avgPrev: null, countPrev: 0 };
  const ratingOverall = ratingOverallRows[0] ?? { overallAvg: null, overallCount: 0 };
  const openComplaintsCount = openComplaintRows[0]?.openCount ?? 0;
  const complaintPeriod = complaintPeriodRows[0] ?? { filedCurrent: 0, filedPrev: 0 };

  const aiScans = aiScanRows[0] ?? { scansCurrent: 0, scansPrev: 0, scansToday: 0, scansThisMonth: 0 };
  const photos = photoUploadRows[0] ?? { photosCurrent: 0, photosPrev: 0, photosThisMonth: 0 };
  const inFlight = inFlightRows[0] ?? {
    total: 0,
    pending: 0,
    assigned: 0,
    enRoute: 0,
    arrived: 0,
    verifyingWeights: 0,
    stoppedCount: 0,
  };
  const collectorStock = collectorStockRows[0] ?? { totalKg: 0, collectorsWithStock: 0 };
  const pendingHandovers = pendingHandoverRows[0] ?? { pendingCount: 0, pendingKg: 0 };
  const acceptedHandoversPeriod = acceptedHandoverPeriodRows[0] ?? { kgCurrent: 0, kgPrev: 0 };
  const dealers = dealerRows[0] ?? {
    approvedTotal: 0,
    approvedNewCurrent: 0,
    approvedNewPrev: 0,
    waitingApproval: 0,
    recyclersCount: 0,
    scrapDealersCount: 0,
  };
  const dealerTx = dealerTxSummaryRows[0] ?? {
    pendingCount: 0,
    pendingKg: 0,
    countCurrent: 0,
    countPrev: 0,
    kgCurrent: 0,
    kgPrev: 0,
    valueCurrent: 0,
    valuePrev: 0,
    verifiedRecycledKg: 0,
    aggregatedTradedKg: 0,
  };
  const govPrograms = govProgramSummaryRows[0] ?? {
    activeCount: 0,
    completedCount: 0,
    targetKg: 0,
    collectedKg: 0,
  };

  const trendStart = new Date(tomorrowStart.getTime() - 14 * DAY_MS);
  const dailyTrendMap = new Map(dailyTrendRows.map((r) => [r.date, r]));
  const trends: { date: string; completedCount: number; weightKg: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const dayKey = dhakaDayKey(new Date(trendStart.getTime() + i * DAY_MS));
    const entry = dailyTrendMap.get(dayKey);
    trends.push({
      date: dayKey,
      completedCount: entry?.count ?? 0,
      weightKg: roundTo(entry?.weightKg ?? 0, 2),
    });
  }

  const compRateCurrent = completionRatePercent(completed.compCurrent, cancelled.cancCurrent);
  const compRatePrev = completionRatePercent(completed.compPrev, cancelled.cancPrev);

  return {
    meta: {
      range,
      city,
      periodStart: currentStart.toISOString(),
      periodEnd: currentEnd.toISOString(),
      previousPeriodStart: previousStart.toISOString(),
      previousPeriodEnd: previousEnd.toISOString(),
      generatedAt: new Date(nowMs).toISOString(),
    },
    people: {
      households: {
        total: households.total,
        newInPeriod: metricDelta(households.newCurrent, households.newPrev, 0),
        scopedToCity: city === "ALL",
      },
      collectorsApproved: {
        total: collectors.approvedTotal,
        newInPeriod: metricDelta(collectors.approvedNewCurrent, collectors.approvedNewPrev, 0),
      },
      collectorsWaitingApproval: collectors.waitingApproval,
      dealersApproved: {
        total: dealers.approvedTotal,
        newInPeriod: metricDelta(dealers.approvedNewCurrent, dealers.approvedNewPrev, 0),
        recyclersCount: dealers.recyclersCount,
        scrapDealersCount: dealers.scrapDealersCount,
      },
      dealersWaitingApproval: dealers.waitingApproval,
      governmentAccounts: {
        total: govAccountCount,
      },
    },
    pickups: {
      requested: metricDelta(requested.reqCurrent, requested.reqPrev, 0),
      completed: metricDelta(completed.compCurrent, completed.compPrev, 0),
      cancelled: metricDelta(cancelled.cancCurrent, cancelled.cancPrev, 0),
      completionRatePercent: metricDelta(compRateCurrent, compRatePrev, 1),
      waitingNoOffer24h: {
        count: waitingNoOffer24hCount,
        scopedToCity: city === "ALL",
      },
      pastDateIncomplete: pastDateIncompleteCount,
    },
    scrap: {
      totalKg: metricDelta(totalKgCurrent, totalKgPrev, 2),
      byCategory,
    },
    money: {
      paidBdt: metricDelta(paid.paidCurrent, paid.paidPrev, 0),
      paidCount: metricDelta(paid.countCurrent, paid.countPrev, 0),
      avgBdtPerPickup: metricDelta(avgBdtCurrent, avgBdtPrev, 0),
      onlineVsCash: {
        onlineBdt: roundTo(paid.onlineBdt, 0),
        cashBdt: roundTo(paid.cashBdt, 0),
        onlineCount: paid.onlineCount,
        cashCount: paid.cashCount,
        onlinePercent,
        cashPercent,
      },
      pendingPayments: {
        count: pendingPay.pendingCount,
        amountBdt: roundTo(pendingPay.pendingAmountBdt, 0),
      },
      cashDisputes: {
        openCount: pendingPay.openCashDisputes,
        inPeriod: metricDelta(cashDisputesPeriod.disputesCurrent, cashDisputesPeriod.disputesPrev, 0),
      },
    },
    quality: {
      averageRating: {
        ...nullableMetricDelta(ratingPeriod.avgCurrent, ratingPeriod.avgPrev, 2),
        countInPeriod: ratingPeriod.countCurrent,
        overall: ratingOverall.overallAvg !== null ? roundTo(ratingOverall.overallAvg, 2) : null,
        overallCount: ratingOverall.overallCount,
      },
      openComplaints: openComplaintsCount,
      complaintsFiledInPeriod: metricDelta(complaintPeriod.filedCurrent, complaintPeriod.filedPrev, 0),
      averageCompletionHours: nullableMetricDelta(completed.avgHoursCurrent, completed.avgHoursPrev, 1),
    },
    platformCost: {
      aiScansInPeriod: metricDelta(aiScans.scansCurrent, aiScans.scansPrev, 0),
      aiScansToday: aiScans.scansToday,
      aiScansThisMonth: aiScans.scansThisMonth,
      photoUploadsInPeriod: metricDelta(photos.photosCurrent, photos.photosPrev, 0),
      photoUploadsThisMonth: photos.photosThisMonth,
      scopedToCity: city === "ALL",
    },
    needsAttention: {
      waitingNoOffer24h: waitingNoOffer24hCount,
      pastDateIncomplete: pastDateIncompleteCount,
      pendingCollectors: collectors.waitingApproval,
      pendingDealers: dealers.waitingApproval,
      openComplaints: openComplaintsCount,
      cashDisputes: pendingPay.openCashDisputes,
      pendingWasteReviews: pendingWasteReviewCount,
      supportOpen: supportOpenCount,
      supportUnread: supportUnreadCount,
    },
    operations: {
      inFlightPickups: inFlight,
      collectorStock: {
        totalKg: roundTo(collectorStock.totalKg, 2),
        collectorsWithStock: collectorStock.collectorsWithStock,
      },
      handovers: {
        pendingCount: pendingHandovers.pendingCount,
        pendingKg: roundTo(pendingHandovers.pendingKg, 2),
        acceptedKgInPeriod: metricDelta(acceptedHandoversPeriod.kgCurrent, acceptedHandoversPeriod.kgPrev, 2),
      },
      dealerTransactions: {
        pendingCount: dealerTx.pendingCount,
        pendingKg: roundTo(dealerTx.pendingKg, 2),
        acceptedCountInPeriod: metricDelta(dealerTx.countCurrent, dealerTx.countPrev, 0),
        acceptedKgInPeriod: metricDelta(dealerTx.kgCurrent, dealerTx.kgPrev, 2),
        acceptedValueBdtInPeriod: metricDelta(dealerTx.valueCurrent, dealerTx.valuePrev, 0),
        verifiedRecycledKg: roundTo(dealerTx.verifiedRecycledKg, 2),
        aggregatedTradedKg: roundTo(dealerTx.aggregatedTradedKg, 2),
      },
      governmentPrograms: {
        activeCount: govPrograms.activeCount,
        completedCount: govPrograms.completedCount,
        totalTargetKg: roundTo(govPrograms.targetKg, 2),
        totalCollectedKg: roundTo(govPrograms.collectedKg, 2),
      },
    },
    trends,
  };
}
