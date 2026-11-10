import { WasteCategory } from "@prisma/client";
import { z } from "zod";
import { cached, invalidateCache } from "./cache";
import { DAY_MS, dhakaDayKey, startOfMonthInDhaka, startOfTomorrowInDhaka } from "./dhakaTime";
import { prisma } from "./prisma";

/** Industry standard factor: ~1.2 kg CO2 avoided per 1 kg of mixed scrap recycled. */
export const CO2_SAVED_KG_PER_KG_SCRAP = 1.2;

export const ANALYTICS_RANGES = ["7d", "30d", "month", "all"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const ANALYTICS_CITIES = ["ALL", "DNCC", "DSCC"] as const;
export type AnalyticsCity = (typeof ANALYTICS_CITIES)[number];

export const TREND_WINDOWS = [7, 30, 90] as const;
export type TrendDays = (typeof TREND_WINDOWS)[number];

export const municipalAnalyticsQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default("30d"),
  city: z.enum(ANALYTICS_CITIES).default("ALL"),
  trendDays: z.coerce
    .number()
    .refine((v): v is TrendDays => v === 7 || v === 30 || v === 90, {
      message: "trendDays must be 7, 30, or 90",
    })
    .default(30),
});

export const governmentAnalyticsRangeQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default("all"),
  trendDays: z.coerce
    .number()
    .refine((v): v is TrendDays => v === 7 || v === 30 || v === 90, {
      message: "trendDays must be 7, 30, or 90",
    })
    .default(30),
});

const ANALYTICS_TTL_SECONDS = 120;
const DELETED_EMAIL_PATTERN = "%@deleted.circuvo.invalid";

export interface AnalyticsWindows {
  range: AnalyticsRange;
  currentStart: Date | null;
  currentEnd: Date;
  previousStart: Date | null;
  previousEnd: Date | null;
  comparisonStart: Date;
  comparisonEnd: Date;
  priorComparisonStart: Date;
  priorComparisonEnd: Date;
  monthStart: Date;
}

export interface AnalyticsCategoryRow {
  category: WasteCategory;
  itemCount: number;
  totalWeightKg: number;
  sharePercent: number;
}

export interface AnalyticsHotspotRow {
  area: string;
  totalRequests: number;
  completedRequests: number;
  cancelledRequests: number;
  inFlightRequests: number;
  recoveredKg: number;
  completionRatePercent: number;
}

export interface AnalyticsTrendPoint {
  date: string;
  completedCount: number;
  requestedCount: number;
  weightKg: number;
}

export type MunicipalInsightCode =
  | "PICKUPS_INCREASED"
  | "PICKUPS_DECREASED"
  | "WEIGHT_INCREASED"
  | "WEIGHT_DECREASED"
  | "TOP_CATEGORY"
  | "TOP_HOTSPOT"
  | "HANDOVER_BACKLOG"
  | "DATA_ONGOING";

export interface MunicipalInsightItem {
  code: MunicipalInsightCode;
  percent?: number;
  category?: WasteCategory;
  area?: string;
  count?: number;
  weightKg?: number;
}

export interface MunicipalAnalyticsData {
  meta: {
    city: AnalyticsCity;
    range: AnalyticsRange;
    periodStart: string | null;
    periodEnd: string;
    generatedAt: string;
  };
  summary: {
    participatingHouseholds: number;
    registeredCityHouseholds: number;
    registeredHouseholdsScopedToCity: boolean;
    totalPickupsRequested: number;
    completedPickups: number;
    cancelledPickups: number;
    inFlightPickups: number;
    pendingPickups: number;
    completionRatePercent: number;
    avgCompletionHours: number | null;
    avgPickupsPerHousehold: number;
    totalWasteRecoveredKg: number;
    avgWeightPerPickupKg: number;
    co2AvoidedKg: number;
    landfillDivertedKg: number;
    approvedCollectors: number;
    avgCollectorRating: number | null;
    collectorRatingCount: number;
    collectorStockOnHandKg: number;
    pendingHandoversCount: number;
    pendingHandoversKg: number;
    acceptedHandoversCount: number;
    acceptedHandoversKg: number;
    rejectedHandoversCount: number;
  };
  comparison: {
    completedPickupsCurrent: number;
    completedPickupsPrevious: number;
    completedPickupsDeltaPercent: number | null;
    wasteKgCurrent: number;
    wasteKgPrevious: number;
    wasteKgDeltaPercent: number | null;
  };
  thisMonth: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg: number;
    acceptedHandoversKg: number;
  };
  allTime: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg: number;
    acceptedHandoversKg: number;
  };
  categories: AnalyticsCategoryRow[];
  hotspots: AnalyticsHotspotRow[];
  insights: MunicipalInsightItem[];
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function buildAnalyticsWindows(range: AnalyticsRange, nowMs: number = Date.now()): AnalyticsWindows {
  const currentEnd = startOfTomorrowInDhaka(nowMs);
  const monthStart = startOfMonthInDhaka(nowMs);

  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const spanMs = days * DAY_MS;
    const currentStart = new Date(currentEnd.getTime() - spanMs);
    const previousEnd = currentStart;
    const previousStart = new Date(previousEnd.getTime() - spanMs);
    return {
      range,
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      comparisonStart: currentStart,
      comparisonEnd: currentEnd,
      priorComparisonStart: previousStart,
      priorComparisonEnd: previousEnd,
      monthStart,
    };
  }

  if (range === "month") {
    const currentStart = monthStart;
    const elapsedMs = Math.max(DAY_MS, currentEnd.getTime() - monthStart.getTime());
    // Compare against the same number of calendar days in the preceding month window.
    const previousMonthMidMs = monthStart.getTime() - DAY_MS;
    const previousMonthStart = startOfMonthInDhaka(previousMonthMidMs);
    const previousEnd = new Date(Math.min(monthStart.getTime(), previousMonthStart.getTime() + elapsedMs));
    return {
      range,
      currentStart,
      currentEnd,
      previousStart: previousMonthStart,
      previousEnd,
      comparisonStart: currentStart,
      comparisonEnd: currentEnd,
      priorComparisonStart: previousMonthStart,
      priorComparisonEnd: previousEnd,
      monthStart,
    };
  }

  // "all": cumulative totals + trailing 30d vs prior 30d for trend insights.
  const comparisonStart = new Date(currentEnd.getTime() - 30 * DAY_MS);
  const priorComparisonStart = new Date(comparisonStart.getTime() - 30 * DAY_MS);
  return {
    range: "all",
    currentStart: null,
    currentEnd,
    previousStart: null,
    previousEnd: null,
    comparisonStart,
    comparisonEnd: currentEnd,
    priorComparisonStart,
    priorComparisonEnd: comparisonStart,
    monthStart,
  };
}

export function computeCompletionRate(completed: number, cancelled: number): number {
  const resolved = completed + cancelled;
  if (resolved <= 0) return 0;
  return roundTo((completed / resolved) * 100, 1);
}

export function computePercentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return roundTo(((current - previous) / previous) * 100, 1);
}

export function buildMunicipalInsights(input: {
  completedCurrent: number;
  completedPrevious: number;
  weightCurrentKg: number;
  weightPreviousKg: number;
  topCategory: AnalyticsCategoryRow | null;
  topHotspot: AnalyticsHotspotRow | null;
  pendingHandoversCount: number;
  pendingHandoversKg: number;
}): MunicipalInsightItem[] {
  const items: MunicipalInsightItem[] = [];

  const pickupPct = computePercentChange(input.completedCurrent, input.completedPrevious);
  if (pickupPct !== null && pickupPct > 0) {
    items.push({ code: "PICKUPS_INCREASED", percent: pickupPct });
  } else if (pickupPct !== null && pickupPct < 0) {
    items.push({ code: "PICKUPS_DECREASED", percent: Math.abs(pickupPct) });
  }

  const weightPct = computePercentChange(input.weightCurrentKg, input.weightPreviousKg);
  if (weightPct !== null && weightPct > 0) {
    items.push({ code: "WEIGHT_INCREASED", percent: weightPct });
  } else if (weightPct !== null && weightPct < 0) {
    items.push({ code: "WEIGHT_DECREASED", percent: Math.abs(weightPct) });
  }

  if (input.topCategory && input.topCategory.totalWeightKg > 0) {
    items.push({
      code: "TOP_CATEGORY",
      category: input.topCategory.category,
      weightKg: input.topCategory.totalWeightKg,
    });
  }

  if (input.topHotspot && input.topHotspot.totalRequests > 0) {
    items.push({
      code: "TOP_HOTSPOT",
      area: input.topHotspot.area,
      count: input.topHotspot.totalRequests,
    });
  }

  if (input.pendingHandoversCount > 0) {
    items.push({
      code: "HANDOVER_BACKLOG",
      count: input.pendingHandoversCount,
      weightKg: input.pendingHandoversKg,
    });
  }

  if (items.length === 0) {
    items.push({ code: "DATA_ONGOING" });
  }

  return items;
}

export function getMunicipalAnalytics(
  city: AnalyticsCity,
  range: AnalyticsRange,
): Promise<MunicipalAnalyticsData> {
  return cached(`municipal:analytics:${city}:${range}`, ANALYTICS_TTL_SECONDS, () =>
    computeMunicipalAnalytics(city, range),
  );
}

export function getMunicipalTrends(
  city: AnalyticsCity,
  trendDays: TrendDays,
): Promise<AnalyticsTrendPoint[]> {
  return cached(`municipal:trends:${city}:${trendDays}`, ANALYTICS_TTL_SECONDS, () =>
    computeMunicipalTrends(city, trendDays),
  );
}

export async function invalidateMunicipalAnalyticsCache(): Promise<void> {
  await Promise.all([
    ...ANALYTICS_CITIES.flatMap((city) =>
      ANALYTICS_RANGES.map((range) => invalidateCache(`municipal:analytics:${city}:${range}`)),
    ),
    ...ANALYTICS_CITIES.flatMap((city) =>
      TREND_WINDOWS.map((days) => invalidateCache(`municipal:trends:${city}:${days}`)),
    ),
  ]);
}

async function computeMunicipalTrends(city: AnalyticsCity, trendDays: TrendDays): Promise<AnalyticsTrendPoint[]> {
  const nowMs = Date.now();
  const endDay = startOfTomorrowInDhaka(nowMs);
  const startDay = new Date(endDay.getTime() - trendDays * DAY_MS);
  const cityParam: string | null = city === "ALL" ? null : city;

  const [completedRows, requestedRows] = await Promise.all([
    prisma.$queryRaw<{ date: string; count: number; weightKg: number }[]>`
      SELECT to_char((p."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS date,
             COUNT(DISTINCT p.id)::int AS count,
             COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS "weightKg"
      FROM "PickupRequest" p
      LEFT JOIN "PickupRequestItem" i ON i."pickupRequestId" = p.id
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" >= ${startDay}
        AND p."completedAt" < ${endDay}
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
      GROUP BY 1
      ORDER BY 1
    `,
    prisma.$queryRaw<{ date: string; count: number }[]>`
      SELECT to_char((p."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS date,
             COUNT(*)::int AS count
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p."createdAt" >= ${startDay}
        AND p."createdAt" < ${endDay}
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
      GROUP BY 1
      ORDER BY 1
    `,
  ]);

  const completedMap = new Map(completedRows.map((row) => [row.date, row]));
  const requestedMap = new Map(requestedRows.map((row) => [row.date, row.count]));

  const series: AnalyticsTrendPoint[] = [];
  for (let i = 0; i < trendDays; i++) {
    const dayKey = dhakaDayKey(new Date(startDay.getTime() + i * DAY_MS));
    const comp = completedMap.get(dayKey);
    series.push({
      date: dayKey,
      completedCount: comp?.count ?? 0,
      requestedCount: requestedMap.get(dayKey) ?? 0,
      weightKg: roundTo(comp?.weightKg ?? 0, 2),
    });
  }
  return series;
}

async function computeMunicipalAnalytics(
  city: AnalyticsCity,
  range: AnalyticsRange,
): Promise<MunicipalAnalyticsData> {
  const nowMs = Date.now();
  const windows = buildAnalyticsWindows(range, nowMs);
  const cityParam: string | null = city === "ALL" ? null : city;
  const startBoundary = windows.currentStart;
  const endBoundary = windows.currentEnd;

  const [
    registeredHouseholdsRows,
    pickupLifecycleRows,
    inFlightRows,
    completedSummaryRows,
    categoryRows,
    hotspotRows,
    collectorFleetRows,
    ratingRows,
    collectorStockRows,
    handoverSummaryRows,
    comparisonCompletedRows,
    comparisonWeightRows,
    monthSnapshotRows,
    allTimeSnapshotRows,
  ] = await Promise.all([
    prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM "User" u
      WHERE u.role = 'USER'
        AND u."isBanned" = false
        AND (u.email IS NULL OR u.email NOT LIKE ${DELETED_EMAIL_PATTERN})
        AND (${cityParam}::text IS NULL OR u."cityCorporation"::text = ${cityParam})
    `,
    prisma.$queryRaw<{ requested: number; cancelled: number }[]>`
      SELECT
        COUNT(*) FILTER (
          WHERE (${startBoundary}::timestamptz IS NULL OR p."createdAt" >= ${startBoundary})
            AND p."createdAt" < ${endBoundary}
        )::int AS requested,
        COUNT(*) FILTER (
          WHERE p.status = 'CANCELLED'
            AND (${startBoundary}::timestamptz IS NULL OR p."updatedAt" >= ${startBoundary})
            AND p."updatedAt" < ${endBoundary}
        )::int AS cancelled
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE ${cityParam}::text IS NULL
         OR c."cityCorporation"::text = ${cityParam}
         OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam})
    `,
    prisma.$queryRaw<{ inFlight: number; pending: number }[]>`
      SELECT
        COUNT(*)::int AS "inFlight",
        COUNT(*) FILTER (WHERE p.status = 'PENDING')::int AS pending
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status IN ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'VERIFYING_WEIGHTS')
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
    `,
    prisma.$queryRaw<{
      completedCount: number;
      participatingHouseholds: number;
      avgCompletionHours: number | null;
      totalWeightKg: number;
    }[]>`
      SELECT
        COUNT(DISTINCT p.id)::int AS "completedCount",
        COUNT(DISTINCT p."requesterId")::int AS "participatingHouseholds",
        AVG(EXTRACT(EPOCH FROM (p."completedAt" - p."createdAt")) / 3600.0)::float8 AS "avgCompletionHours",
        COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS "totalWeightKg"
      FROM "PickupRequest" p
      LEFT JOIN "PickupRequestItem" i ON i."pickupRequestId" = p.id
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" < ${endBoundary}
        AND (${startBoundary}::timestamptz IS NULL OR p."completedAt" >= ${startBoundary})
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
    `,
    prisma.$queryRaw<{ category: string; itemCount: number; totalWeightKg: number }[]>`
      SELECT
        i.category::text AS category,
        COUNT(*)::int AS "itemCount",
        COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS "totalWeightKg"
      FROM "PickupRequestItem" i
      JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" < ${endBoundary}
        AND (${startBoundary}::timestamptz IS NULL OR p."completedAt" >= ${startBoundary})
        AND i."exactWeightKg" IS NOT NULL
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
      GROUP BY i.category
      ORDER BY "totalWeightKg" DESC, "itemCount" DESC
    `,
    prisma.$queryRaw<{
      area: string;
      totalRequests: number;
      completedRequests: number;
      cancelledRequests: number;
      inFlightRequests: number;
      recoveredKg: number;
    }[]>`
      WITH scoped_pickups AS (
        SELECT
          p.id,
          TRIM(p."serviceArea") AS area,
          p.status,
          p."createdAt",
          p."completedAt"
        FROM "PickupRequest" p
        LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
        LEFT JOIN "User" r ON r.id = p."requesterId"
        WHERE p."serviceArea" IS NOT NULL
          AND TRIM(p."serviceArea") <> ''
          AND (${startBoundary}::timestamptz IS NULL OR p."createdAt" >= ${startBoundary})
          AND p."createdAt" < ${endBoundary}
          AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
      ),
      item_weights AS (
        SELECT i."pickupRequestId" AS id, COALESCE(SUM(i."exactWeightKg"), 0)::float8 AS kg
        FROM "PickupRequestItem" i
        WHERE i."exactWeightKg" IS NOT NULL
        GROUP BY i."pickupRequestId"
      )
      SELECT
        sp.area,
        COUNT(*)::int AS "totalRequests",
        COUNT(*) FILTER (WHERE sp.status = 'COMPLETED')::int AS "completedRequests",
        COUNT(*) FILTER (WHERE sp.status = 'CANCELLED')::int AS "cancelledRequests",
        COUNT(*) FILTER (WHERE sp.status IN ('PENDING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'VERIFYING_WEIGHTS'))::int AS "inFlightRequests",
        COALESCE(SUM(CASE WHEN sp.status = 'COMPLETED' THEN COALESCE(iw.kg, 0) ELSE 0 END), 0)::float8 AS "recoveredKg"
      FROM scoped_pickups sp
      LEFT JOIN item_weights iw ON iw.id = sp.id
      GROUP BY sp.area
      ORDER BY "totalRequests" DESC, "recoveredKg" DESC, sp.area ASC
      LIMIT 12
    `,
    prisma.$queryRaw<{ approvedCollectors: number }[]>`
      SELECT COUNT(*)::int AS "approvedCollectors"
      FROM "CollectorProfile" cp
      JOIN "User" u ON u.id = cp."userId"
      WHERE u.role = 'COLLECTOR'
        AND u."isBanned" = false
        AND cp."verificationStatus" = 'APPROVED'
        AND (u.email IS NULL OR u.email NOT LIKE ${DELETED_EMAIL_PATTERN})
        AND (${cityParam}::text IS NULL OR u."cityCorporation"::text = ${cityParam})
    `,
    prisma.$queryRaw<{ avgRating: number | null; ratingCount: number }[]>`
      SELECT
        AVG(rat.score)::float8 AS "avgRating",
        COUNT(*)::int AS "ratingCount"
      FROM "Rating" rat
      JOIN "User" c ON c.id = rat."collectorId"
      WHERE c.role = 'COLLECTOR'
        AND (${startBoundary}::timestamptz IS NULL OR rat."createdAt" >= ${startBoundary})
        AND rat."createdAt" < ${endBoundary}
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam})
    `,
    prisma.$queryRaw<{ stockKg: number }[]>`
      SELECT COALESCE(SUM(cs."weightKg"), 0)::float8 AS "stockKg"
      FROM "CollectorStock" cs
      JOIN "User" u ON u.id = cs."collectorId"
      WHERE cs."weightKg" > 0.001
        AND (${cityParam}::text IS NULL OR u."cityCorporation"::text = ${cityParam})
    `,
    prisma.$queryRaw<{
      pendingCount: number;
      pendingKg: number;
      acceptedCount: number;
      acceptedKg: number;
      rejectedCount: number;
    }[]>`
      SELECT
        COUNT(*) FILTER (WHERE h.status = 'PENDING')::int AS "pendingCount",
        COALESCE(SUM(h."totalWeightKg") FILTER (WHERE h.status = 'PENDING'), 0)::float8 AS "pendingKg",
        COUNT(*) FILTER (
          WHERE h.status = 'ACCEPTED'
            AND h."reviewedAt" < ${endBoundary}
            AND (${startBoundary}::timestamptz IS NULL OR h."reviewedAt" >= ${startBoundary})
        )::int AS "acceptedCount",
        COALESCE(SUM(h."totalWeightKg") FILTER (
          WHERE h.status = 'ACCEPTED'
            AND h."reviewedAt" < ${endBoundary}
            AND (${startBoundary}::timestamptz IS NULL OR h."reviewedAt" >= ${startBoundary})
        ), 0)::float8 AS "acceptedKg",
        COUNT(*) FILTER (
          WHERE h.status = 'REJECTED'
            AND h."reviewedAt" < ${endBoundary}
            AND (${startBoundary}::timestamptz IS NULL OR h."reviewedAt" >= ${startBoundary})
        )::int AS "rejectedCount"
      FROM "HandoverRequest" h
      JOIN "User" c ON c.id = h."collectorId"
      WHERE ${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam}
    `,
    prisma.$queryRaw<{ currentCount: number; previousCount: number }[]>`
      SELECT
        COUNT(*) FILTER (WHERE p."completedAt" >= ${windows.comparisonStart} AND p."completedAt" < ${windows.comparisonEnd})::int AS "currentCount",
        COUNT(*) FILTER (WHERE p."completedAt" >= ${windows.priorComparisonStart} AND p."completedAt" < ${windows.priorComparisonEnd})::int AS "previousCount"
      FROM "PickupRequest" p
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'COMPLETED'
        AND p."completedAt" >= ${windows.priorComparisonStart}
        AND p."completedAt" < ${windows.comparisonEnd}
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
    `,
    prisma.$queryRaw<{ currentKg: number; previousKg: number }[]>`
      SELECT
        COALESCE(SUM(i."exactWeightKg") FILTER (WHERE p."completedAt" >= ${windows.comparisonStart} AND p."completedAt" < ${windows.comparisonEnd}), 0)::float8 AS "currentKg",
        COALESCE(SUM(i."exactWeightKg") FILTER (WHERE p."completedAt" >= ${windows.priorComparisonStart} AND p."completedAt" < ${windows.priorComparisonEnd}), 0)::float8 AS "previousKg"
      FROM "PickupRequestItem" i
      JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
      LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
      LEFT JOIN "User" r ON r.id = p."requesterId"
      WHERE p.status = 'COMPLETED'
        AND i."exactWeightKg" IS NOT NULL
        AND p."completedAt" >= ${windows.priorComparisonStart}
        AND p."completedAt" < ${windows.comparisonEnd}
        AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
    `,
    prisma.$queryRaw<{ completedPickups: number; participatingHouseholds: number; totalWasteKg: number; acceptedHandoversKg: number }[]>`
      SELECT
        (
          SELECT COUNT(DISTINCT p.id)::int
          FROM "PickupRequest" p
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND p."completedAt" >= ${windows.monthStart}
            AND p."completedAt" < ${endBoundary}
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "completedPickups",
        (
          SELECT COUNT(DISTINCT p."requesterId")::int
          FROM "PickupRequest" p
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND p."completedAt" >= ${windows.monthStart}
            AND p."completedAt" < ${endBoundary}
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "participatingHouseholds",
        (
          SELECT COALESCE(SUM(i."exactWeightKg"), 0)::float8
          FROM "PickupRequestItem" i
          JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND i."exactWeightKg" IS NOT NULL
            AND p."completedAt" >= ${windows.monthStart}
            AND p."completedAt" < ${endBoundary}
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "totalWasteKg",
        (
          SELECT COALESCE(SUM(h."totalWeightKg"), 0)::float8
          FROM "HandoverRequest" h
          JOIN "User" c ON c.id = h."collectorId"
          WHERE h.status = 'ACCEPTED'
            AND h."reviewedAt" >= ${windows.monthStart}
            AND h."reviewedAt" < ${endBoundary}
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam})
        ) AS "acceptedHandoversKg"
    `,
    prisma.$queryRaw<{ completedPickups: number; participatingHouseholds: number; totalWasteKg: number; acceptedHandoversKg: number }[]>`
      SELECT
        (
          SELECT COUNT(DISTINCT p.id)::int
          FROM "PickupRequest" p
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "completedPickups",
        (
          SELECT COUNT(DISTINCT p."requesterId")::int
          FROM "PickupRequest" p
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "participatingHouseholds",
        (
          SELECT COALESCE(SUM(i."exactWeightKg"), 0)::float8
          FROM "PickupRequestItem" i
          JOIN "PickupRequest" p ON p.id = i."pickupRequestId"
          LEFT JOIN "User" c ON c.id = p."assignedCollectorId"
          LEFT JOIN "User" r ON r.id = p."requesterId"
          WHERE p.status = 'COMPLETED'
            AND i."exactWeightKg" IS NOT NULL
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam} OR (p."assignedCollectorId" IS NULL AND r."cityCorporation"::text = ${cityParam}))
        ) AS "totalWasteKg",
        (
          SELECT COALESCE(SUM(h."totalWeightKg"), 0)::float8
          FROM "HandoverRequest" h
          JOIN "User" c ON c.id = h."collectorId"
          WHERE h.status = 'ACCEPTED'
            AND (${cityParam}::text IS NULL OR c."cityCorporation"::text = ${cityParam})
        ) AS "acceptedHandoversKg"
    `,
  ]);

  const registeredCityHouseholds = registeredHouseholdsRows[0]?.count ?? 0;
  const totalPickupsRequested = pickupLifecycleRows[0]?.requested ?? 0;
  const cancelledPickups = pickupLifecycleRows[0]?.cancelled ?? 0;
  const inFlightPickups = inFlightRows[0]?.inFlight ?? 0;
  const pendingPickups = inFlightRows[0]?.pending ?? 0;

  const compRow = completedSummaryRows[0];
  const completedPickups = compRow?.completedCount ?? 0;
  const participatingHouseholds = compRow?.participatingHouseholds ?? 0;
  const avgCompletionHours =
    compRow?.avgCompletionHours != null ? roundTo(compRow.avgCompletionHours, 1) : null;
  const totalWasteRecoveredKg = roundTo(compRow?.totalWeightKg ?? 0, 2);

  const avgWeightPerPickupKg =
    completedPickups > 0 ? roundTo(totalWasteRecoveredKg / completedPickups, 2) : 0;
  const avgPickupsPerHousehold =
    participatingHouseholds > 0 ? roundTo(completedPickups / participatingHouseholds, 2) : 0;
  const co2AvoidedKg = roundTo(totalWasteRecoveredKg * CO2_SAVED_KG_PER_KG_SCRAP, 2);
  const landfillDivertedKg = totalWasteRecoveredKg;

  const knownCategories = new Set<string>(Object.values(WasteCategory));
  const totalCatWeight = categoryRows.reduce((sum, r) => sum + r.totalWeightKg, 0);
  const categories: AnalyticsCategoryRow[] = categoryRows
    .filter((row) => knownCategories.has(row.category))
    .map((row) => {
      const weight = roundTo(row.totalWeightKg, 2);
      return {
        category: row.category as WasteCategory,
        itemCount: row.itemCount,
        totalWeightKg: weight,
        sharePercent: totalCatWeight > 0 ? roundTo((weight / totalCatWeight) * 100, 1) : 0,
      };
    });

  const hotspots: AnalyticsHotspotRow[] = hotspotRows.map((row) => ({
    area: row.area,
    totalRequests: row.totalRequests,
    completedRequests: row.completedRequests,
    cancelledRequests: row.cancelledRequests,
    inFlightRequests: row.inFlightRequests,
    recoveredKg: roundTo(row.recoveredKg, 2),
    completionRatePercent: computeCompletionRate(row.completedRequests, row.cancelledRequests),
  }));

  const handoverRow = handoverSummaryRows[0];
  const pendingHandoversCount = handoverRow?.pendingCount ?? 0;
  const pendingHandoversKg = roundTo(handoverRow?.pendingKg ?? 0, 2);

  const compCurrent = comparisonCompletedRows[0]?.currentCount ?? 0;
  const compPrev = comparisonCompletedRows[0]?.previousCount ?? 0;
  const weightCurrent = roundTo(comparisonWeightRows[0]?.currentKg ?? 0, 2);
  const weightPrev = roundTo(comparisonWeightRows[0]?.previousKg ?? 0, 2);

  const insights = buildMunicipalInsights({
    completedCurrent: compCurrent,
    completedPrevious: compPrev,
    weightCurrentKg: weightCurrent,
    weightPreviousKg: weightPrev,
    topCategory: categories[0] ?? null,
    topHotspot: hotspots[0] ?? null,
    pendingHandoversCount,
    pendingHandoversKg,
  });

  const monthRow = monthSnapshotRows[0];
  const allRow = allTimeSnapshotRows[0];

  return {
    meta: {
      city,
      range,
      periodStart: windows.currentStart ? windows.currentStart.toISOString() : null,
      periodEnd: windows.currentEnd.toISOString(),
      generatedAt: new Date(nowMs).toISOString(),
    },
    summary: {
      participatingHouseholds,
      registeredCityHouseholds,
      registeredHouseholdsScopedToCity: true,
      totalPickupsRequested,
      completedPickups,
      cancelledPickups,
      inFlightPickups,
      pendingPickups,
      completionRatePercent: computeCompletionRate(completedPickups, cancelledPickups),
      avgCompletionHours,
      avgPickupsPerHousehold,
      totalWasteRecoveredKg,
      avgWeightPerPickupKg,
      co2AvoidedKg,
      landfillDivertedKg,
      approvedCollectors: collectorFleetRows[0]?.approvedCollectors ?? 0,
      avgCollectorRating:
        ratingRows[0]?.avgRating != null ? roundTo(ratingRows[0].avgRating, 2) : null,
      collectorRatingCount: ratingRows[0]?.ratingCount ?? 0,
      collectorStockOnHandKg: roundTo(collectorStockRows[0]?.stockKg ?? 0, 2),
      pendingHandoversCount,
      pendingHandoversKg,
      acceptedHandoversCount: handoverRow?.acceptedCount ?? 0,
      acceptedHandoversKg: roundTo(handoverRow?.acceptedKg ?? 0, 2),
      rejectedHandoversCount: handoverRow?.rejectedCount ?? 0,
    },
    comparison: {
      completedPickupsCurrent: compCurrent,
      completedPickupsPrevious: compPrev,
      completedPickupsDeltaPercent: computePercentChange(compCurrent, compPrev),
      wasteKgCurrent: weightCurrent,
      wasteKgPrevious: weightPrev,
      wasteKgDeltaPercent: computePercentChange(weightCurrent, weightPrev),
    },
    thisMonth: {
      completedPickups: monthRow?.completedPickups ?? 0,
      participatingHouseholds: monthRow?.participatingHouseholds ?? 0,
      totalWasteRecoveredKg: roundTo(monthRow?.totalWasteKg ?? 0, 2),
      acceptedHandoversKg: roundTo(monthRow?.acceptedHandoversKg ?? 0, 2),
    },
    allTime: {
      completedPickups: allRow?.completedPickups ?? 0,
      participatingHouseholds: allRow?.participatingHouseholds ?? 0,
      totalWasteRecoveredKg: roundTo(allRow?.totalWasteKg ?? 0, 2),
      acceptedHandoversKg: roundTo(allRow?.acceptedHandoversKg ?? 0, 2),
    },
    categories,
    hotspots,
    insights,
  };
}
