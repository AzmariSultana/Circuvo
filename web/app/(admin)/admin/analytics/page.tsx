"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Download,
  FileText,
  Leaf,
  MapPin,
  PieChart as PieChartIcon,
  RefreshCw,
  Scale,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getAdminMunicipalAnalytics,
  type AdminMunicipalAnalyticsResponse,
  type AnalyticsRange,
  type MunicipalInsightItem,
  type OverviewCity,
  type TrendDays,
} from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import {
  BangladeshMapArtwork,
  MaterialCategorySticker,
} from "@/components/illustrations/EcoIllustrations";
import { formatAdminDate, formatAdminDateTime, formatAdminNumber } from "../_lib/format";

const CITIES: OverviewCity[] = ["ALL", "DNCC", "DSCC"];
const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const TREND_WINDOWS: TrendDays[] = [7, 30, 90];
const CATEGORY_PALETTE = ["#7E22CE", "#00734D", "#2563EB", "#D97706", "#0D9488", "#64748B", "#DB2777", "#4F46E5"];
const FOCUS_REFRESH_THROTTLE_MS = 10_000;

function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function deltaBadgeText(
  deltaPercent: number | null,
  previousValue: number,
  formatNum: (value: number, decimals?: number) => string,
  t: ReturnType<typeof useTranslations<"adminAnalytics">>,
): string {
  if (deltaPercent === null) {
    return previousValue === 0 ? t("delta.newActivity") : t("delta.noPrevious");
  }
  const sign = deltaPercent > 0 ? "+" : deltaPercent < 0 ? "-" : "";
  return t("delta.vsPrev", {
    sign,
    percent: formatNum(Math.abs(deltaPercent), 1),
  });
}

function AdminAnalyticsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-[148px] rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="h-4 w-[128px] rounded bg-neutral-100" />
            <div className="h-8 w-[96px] rounded bg-neutral-100 mt-4" />
            <div className="h-4 w-[160px] rounded bg-neutral-100 mt-4" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="h-[320px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-[320px] rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>
    </div>
  );
}

function AdminAnalyticsContent() {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const t = useTranslations("adminAnalytics");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawCity = searchParams.get("city");
  const city: OverviewCity = rawCity === "DNCC" || rawCity === "DSCC" ? rawCity : "ALL";

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const rawTrendDays = Number(searchParams.get("trendDays"));
  const trendDays: TrendDays = rawTrendDays === 7 || rawTrendDays === 90 ? rawTrendDays : 30;

  const [trendMetric, setTrendMetric] = React.useState<"pickups" | "weight">("pickups");
  const [categoryMode, setCategoryMode] = React.useState<"weight" | "count">("weight");

  const [data, setData] = React.useState<AdminMunicipalAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const requestCounterRef = React.useRef(0);
  const lastFetchedAtRef = React.useRef(0);

  const updateUrlParams = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(patch)) {
        if (!val) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const loadAnalytics = React.useCallback(
    async (opts?: { silent?: boolean }) => {
      const requestId = ++requestCounterRef.current;
      if (!opts?.silent && !data) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      try {
        const res = await getAdminMunicipalAnalytics({ city, range, trendDays });
        if (requestId !== requestCounterRef.current) return;
        setData(res);
        setError(null);
        lastFetchedAtRef.current = Date.now();
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) return;
        setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [city, range, trendDays, data, t, tErrors, tFields],
  );

  React.useEffect(() => {
    let cancelled = false;
    const requestId = ++requestCounterRef.current;
    setIsRefreshing(true);

    getAdminMunicipalAnalytics({ city, range, trendDays })
      .then((res) => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setData(res);
        setError(null);
        lastFetchedAtRef.current = Date.now();
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
      })
      .finally(() => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setIsLoading(false);
        setIsRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, range, trendDays, t, tErrors, tFields]);

  React.useEffect(() => {
    const refreshIfStale = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      if (Date.now() - lastFetchedAtRef.current < FOCUS_REFRESH_THROTTLE_MS) return;
      void loadAnalytics({ silent: true });
    };
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [loadAnalytics]);

  const formatNum = React.useCallback(
    (value: number, decimals = 0) => formatAdminNumber(value, locale, decimals),
    [locale],
  );

  const formatCategoryName = React.useCallback(
    (cat: string) => (isWasteCategory(cat) ? tWaste(`${cat}.label`) : cat),
    [tWaste],
  );

  const formatTrendAxisDate = React.useCallback(
    (val: string) => {
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(val) ? new Date(`${val}T00:00:00+06:00`) : new Date(val);
      if (Number.isNaN(parsed.getTime())) return val;
      return new Intl.DateTimeFormat(intlLocale, {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Dhaka",
      }).format(parsed);
    },
    [intlLocale],
  );

  const formatTrendTooltipDate = React.useCallback(
    (val: unknown) => {
      const raw = String(val ?? "");
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00+06:00`) : new Date(raw);
      if (Number.isNaN(parsed.getTime())) return raw;
      return new Intl.DateTimeFormat(intlLocale, {
        weekday: "short",
        month: "short",
        day: "numeric",
        timeZone: "Asia/Dhaka",
      }).format(parsed);
    },
    [intlLocale],
  );

  const formatInsightText = (item: MunicipalInsightItem): string => {
    switch (item.code) {
      case "PICKUPS_INCREASED":
        return t("insights.codes.PICKUPS_INCREASED", { percent: formatNum(item.percent ?? 0, 1) });
      case "PICKUPS_DECREASED":
        return t("insights.codes.PICKUPS_DECREASED", { percent: formatNum(item.percent ?? 0, 1) });
      case "WEIGHT_INCREASED":
        return t("insights.codes.WEIGHT_INCREASED", { percent: formatNum(item.percent ?? 0, 1) });
      case "WEIGHT_DECREASED":
        return t("insights.codes.WEIGHT_DECREASED", { percent: formatNum(item.percent ?? 0, 1) });
      case "TOP_CATEGORY":
        return t("insights.codes.TOP_CATEGORY", {
          category: item.category ? formatCategoryName(item.category) : "",
          percent: formatNum(item.percent ?? 0, 1),
        });
      case "TOP_HOTSPOT":
        return t("insights.codes.TOP_HOTSPOT", {
          area: item.area ?? "",
          count: formatNum(item.count ?? 0),
          weight: formatNum(item.weightKg ?? 0, 1),
        });
      case "HANDOVER_BACKLOG":
        return t("insights.codes.HANDOVER_BACKLOG", {
          count: formatNum(item.count ?? 0),
          weight: formatNum(item.weightKg ?? 0, 1),
        });
      case "DATA_ONGOING":
      default:
        return t("insights.codes.DATA_ONGOING");
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      [t("csv.headers.section"), t("csv.headers.metric"), t("csv.headers.value")],
      [t("csv.sections.meta"), t("csv.metrics.city"), t(`cities.${data.meta.city}` as Parameters<typeof t>[0])],
      [t("csv.sections.meta"), t("csv.metrics.range"), t(`ranges.${data.meta.range}` as Parameters<typeof t>[0])],
      [t("csv.sections.meta"), t("csv.metrics.generatedAt"), formatAdminDateTime(data.meta.generatedAt, locale)],
      [t("csv.sections.summary"), t("csv.metrics.participatingHouseholds"), data.summary.participatingHouseholds],
      [t("csv.sections.summary"), t("csv.metrics.registeredHouseholds"), data.summary.registeredCityHouseholds],
      [t("csv.sections.summary"), t("csv.metrics.completedPickups"), data.summary.completedPickups],
      [t("csv.sections.summary"), t("csv.metrics.totalPickupsRequested"), data.summary.totalPickupsRequested],
      [t("csv.sections.summary"), t("csv.metrics.inFlightPickups"), data.summary.inFlightPickups],
      [t("csv.sections.summary"), t("csv.metrics.cancelledPickups"), data.summary.cancelledPickups],
      [t("csv.sections.summary"), t("csv.metrics.completionRatePercent"), data.summary.completionRatePercent],
      [t("csv.sections.summary"), t("csv.metrics.totalWasteRecoveredKg"), data.summary.totalWasteRecoveredKg],
      [t("csv.sections.summary"), t("csv.metrics.avgWeightPerPickupKg"), data.summary.avgWeightPerPickupKg],
      [t("csv.sections.summary"), t("csv.metrics.co2AvoidedKg"), data.summary.co2AvoidedKg],
      [t("csv.sections.summary"), t("csv.metrics.landfillDivertedKg"), data.summary.landfillDivertedKg],
      [t("csv.sections.summary"), t("csv.metrics.approvedCollectors"), data.summary.approvedCollectors],
      [
        t("csv.sections.summary"),
        t("csv.metrics.avgCollectorRating"),
        data.summary.avgCollectorRating !== null ? data.summary.avgCollectorRating.toFixed(2) : t("notAvailable"),
      ],
      [t("csv.sections.summary"), t("csv.metrics.collectorStockOnHandKg"), data.summary.collectorStockOnHandKg],
      [t("csv.sections.summary"), t("csv.metrics.pendingHandoversCount"), data.summary.pendingHandoversCount],
      [t("csv.sections.summary"), t("csv.metrics.pendingHandoversKg"), data.summary.pendingHandoversKg],
      [t("csv.sections.summary"), t("csv.metrics.acceptedHandoversCount"), data.summary.acceptedHandoversCount],
      [t("csv.sections.summary"), t("csv.metrics.acceptedHandoversKg"), data.summary.acceptedHandoversKg],
      [t("csv.sections.summary"), t("csv.metrics.rejectedHandoversCount"), data.summary.rejectedHandoversCount],
      [t("csv.sections.comparison"), t("csv.metrics.thisMonthPickups"), data.thisMonth.completedPickups],
      [t("csv.sections.comparison"), t("csv.metrics.thisMonthWasteKg"), data.thisMonth.totalWasteRecoveredKg],
      [t("csv.sections.comparison"), t("csv.metrics.thisMonthHandoversKg"), data.thisMonth.acceptedHandoversKg],
      [t("csv.sections.comparison"), t("csv.metrics.allTimePickups"), data.allTime.completedPickups],
      [t("csv.sections.comparison"), t("csv.metrics.allTimeWasteKg"), data.allTime.totalWasteRecoveredKg],
      [t("csv.sections.comparison"), t("csv.metrics.allTimeHandoversKg"), data.allTime.acceptedHandoversKg],
      ...data.categories.map((c) => [
        t("csv.sections.categories"),
        formatCategoryName(c.category),
        `${c.totalWeightKg.toFixed(1)} kg (${c.itemCount} items, ${c.sharePercent.toFixed(1)}%)`,
      ]),
      ...data.hotspots.map((h) => [
        t("csv.sections.hotspots"),
        h.area,
        `${h.totalRequests} requests (${h.completionRatePercent.toFixed(1)}% completed, ${
          h.recoveredKg !== null ? `${h.recoveredKg.toFixed(1)} kg` : t("notAvailable")
        })`,
      ]),
    ];

    const csvText = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([`\uFEFF${csvText}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Circuvo_Municipal_Analytics_${data.meta.city}_${data.meta.range}_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const chartData = React.useMemo(
    () =>
      (data?.trends ?? []).map((pt) => ({
        ...pt,
        metricValue: trendMetric === "pickups" ? pt.completedCount : Number(pt.weightKg ?? 0),
      })),
    [data, trendMetric],
  );

  const sortedCategories = React.useMemo(() => {
    const list = [...(data?.categories ?? [])];
    return list.sort((a, b) =>
      categoryMode === "weight" ? b.totalWeightKg - a.totalWeightKg : b.itemCount - a.itemCount,
    );
  }, [data, categoryMode]);

  const maxCategoryVal = React.useMemo(() => {
    if (sortedCategories.length === 0) return 1;
    const top = sortedCategories[0];
    return Math.max(1, categoryMode === "weight" ? top.totalWeightKg : top.itemCount);
  }, [sortedCategories, categoryMode]);

  const totalCatWeight = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.totalWeightKg, 0),
    [data],
  );
  const totalCatItems = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.itemCount, 0),
    [data],
  );

  const topHotspotsChart = React.useMemo(() => (data?.hotspots ?? []).slice(0, 10), [data]);

  return (
    <PageContainer className="py-6 lg:py-8 max-w-7xl space-y-6">
      {/* Header + Actions */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-col gap-5 print:hidden">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between relative z-10">
          <div className="max-w-2xl">
            <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void loadAnalytics({ silent: true })}
              disabled={isRefreshing}
              className="min-h-[48px] bg-white gap-2"
            >
              <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
              <span>{isRefreshing ? t("controls.refreshing") : t("controls.refresh")}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              disabled={!data}
              className="min-h-[48px] bg-white gap-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t("controls.exportCsv")}</span>
            </Button>
            <Button
              onClick={() => window.print()}
              disabled={!data}
              className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900 text-white border-transparent gap-2"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{t("controls.printPdf")}</span>
            </Button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-t border-[#D4ECE0]/80 pt-4 relative z-10">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("controls.cityLabel")}>
            {CITIES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={city === item}
                onClick={() => updateUrlParams({ city: item === "ALL" ? null : item })}
                className={cn(
                  "min-h-[48px] rounded-xl border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  city === item
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                )}
              >
                {t(`cities.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("controls.rangeLabel")}>
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={range === item}
                onClick={() => updateUrlParams({ range: item })}
                className={cn(
                  "min-h-[48px] rounded-xl border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  range === item
                    ? "border-role-admin-700 bg-role-admin-700 text-white"
                    : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                )}
              >
                {t(`ranges.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Print-Only Municipal Briefing Header */}
      {data && (
        <div className="hidden print:block border-b-2 border-neutral-900 pb-4 mb-6">
          <h1 className="text-h2 font-bold text-neutral-900">{t("print.heading")}</h1>
          <div className="mt-2 flex flex-wrap gap-6 text-body-sm text-neutral-700">
            <span>
              {t("print.cityScope", {
                city: t(`cities.${data.meta.city}` as Parameters<typeof t>[0]),
              })}
            </span>
            <span>
              {t("print.rangeScope", {
                range: t(`ranges.${data.meta.range}` as Parameters<typeof t>[0]),
              })}
            </span>
            <span>
              {t("print.generatedOn", {
                date: formatAdminDateTime(data.meta.generatedAt, locale),
              })}
            </span>
          </div>
        </div>
      )}

      {error && (
        <ErrorBanner className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => void loadAnalytics()} className="min-h-[48px] bg-white">
              {t("controls.retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !data ? (
        <AdminAnalyticsSkeleton />
      ) : data ? (
        <div className="space-y-6">
          {/* 6 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* 1. Participating Households */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.households.title")}
                  </p>
                  <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900 mt-2">
                    {formatNum(data.summary.participatingHouseholds)}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-role-admin-50 text-role-admin-700">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span>
                  {t("kpis.households.registered", {
                    count: formatNum(data.summary.registeredCityHouseholds),
                  })}
                  {!data.summary.registeredHouseholdsScopedToCity && (
                    <span className="ml-1 font-semibold text-neutral-700">({t("kpis.allAreasTag")})</span>
                  )}
                </span>
                <span className="font-data tabular-nums font-semibold text-neutral-800">
                  {t("kpis.households.avgPerHome", {
                    avg: formatNum(data.summary.avgPickupsPerHousehold, 1),
                  })}
                </span>
              </div>
            </div>

            {/* 2. Completed Pickups */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.pickups.title")}
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900">
                      {formatNum(data.summary.completedPickups)}
                    </p>
                    {range !== "all" && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0 text-caption font-semibold",
                          (data.comparison.completedPickupsDeltaPercent ?? 0) > 0
                            ? "bg-success-50 text-success-700"
                            : (data.comparison.completedPickupsDeltaPercent ?? 0) < 0
                              ? "bg-error-50 text-error-700"
                              : "bg-neutral-100 text-neutral-700",
                        )}
                      >
                        {deltaBadgeText(
                          data.comparison.completedPickupsDeltaPercent,
                          data.comparison.completedPickupsPrevious,
                          formatNum,
                          t,
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-50 text-success-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span>
                  {t("kpis.pickups.completionRate", {
                    rate: formatNum(data.summary.completionRatePercent, 1),
                  })}
                </span>
                <span className="font-data tabular-nums">
                  {t("kpis.pickups.breakdown", {
                    requested: formatNum(data.summary.totalPickupsRequested),
                    inFlight: formatNum(data.summary.inFlightPickups),
                    cancelled: formatNum(data.summary.cancelledPickups),
                  })}
                </span>
              </div>
            </div>

            {/* 3. Waste Recovered */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.waste.title")}
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900">
                      {t("units.kg", { value: formatNum(data.summary.totalWasteRecoveredKg, 1) })}
                    </p>
                    {range !== "all" && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0 text-caption font-semibold",
                          (data.comparison.wasteKgDeltaPercent ?? 0) > 0
                            ? "bg-success-50 text-success-700"
                            : (data.comparison.wasteKgDeltaPercent ?? 0) < 0
                              ? "bg-error-50 text-error-700"
                              : "bg-neutral-100 text-neutral-700",
                        )}
                      >
                        {deltaBadgeText(
                          data.comparison.wasteKgDeltaPercent,
                          data.comparison.wasteKgPrevious,
                          formatNum,
                          t,
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span>
                  {t("kpis.waste.avgPerPickup", {
                    kg: formatNum(data.summary.avgWeightPerPickupKg, 1),
                  })}
                </span>
                <span className="font-data tabular-nums">
                  {data.summary.avgCompletionHours !== null
                    ? t("kpis.waste.avgHours", {
                        hours: formatNum(data.summary.avgCompletionHours, 1),
                      })
                    : t("kpis.waste.noHours")}
                </span>
              </div>
            </div>

            {/* 4. Environmental Impact */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.impact.title")}
                  </p>
                  <p className="text-data-xl font-bold font-data tabular-nums text-success-700 mt-2">
                    {t("units.kg", { value: formatNum(data.summary.co2AvoidedKg, 1) })}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-50 text-success-700">
                  <Leaf className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span>{t("kpis.impact.co2Sub")}</span>
                <span className="font-data tabular-nums font-semibold text-neutral-800">
                  {t("kpis.impact.landfillDiverted", {
                    kg: formatNum(data.summary.landfillDivertedKg, 1),
                  })}
                </span>
              </div>
            </div>

            {/* 5. Approved Collectors */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.collectors.title")}
                  </p>
                  <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900 mt-2">
                    {formatNum(data.summary.approvedCollectors)}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-50 text-info-700">
                  <Truck className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span className="inline-flex items-center gap-1">
                  <Award className="h-4 w-4 text-warning-700" aria-hidden="true" />
                  {data.summary.avgCollectorRating !== null
                    ? t("kpis.collectors.rating", {
                        rating: formatNum(data.summary.avgCollectorRating, 2),
                        count: formatNum(data.summary.collectorRatingCount),
                      })
                    : t("kpis.collectors.noRating")}
                  {" / "}
                  {t("kpis.collectors.stock", {
                    kg: formatNum(data.summary.collectorStockOnHandKg, 1),
                  })}
                </span>
                <Link
                  href="/admin/people?tab=collectors"
                  className="inline-flex items-center gap-1 font-semibold text-role-admin-700 hover:underline print:hidden"
                >
                  <span>{t("kpis.collectors.link")}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* 6. Material Handovers */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                    {t("kpis.handovers.title")}
                  </p>
                  <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900 mt-2">
                    {t("kpis.handovers.pendingHeadline", {
                      count: formatNum(data.summary.pendingHandoversCount),
                      kg: formatNum(data.summary.pendingHandoversKg, 1),
                    })}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
                  <Archive className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                <span className="font-data tabular-nums">
                  {t("kpis.handovers.acceptedRejected", {
                    acceptedKg: formatNum(data.summary.acceptedHandoversKg, 1),
                    acceptedCount: formatNum(data.summary.acceptedHandoversCount),
                    rejectedCount: formatNum(data.summary.rejectedHandoversCount),
                  })}
                </span>
                <Link
                  href={city === "ALL" ? "/admin/pickups?view=handovers" : `/admin/pickups?view=handovers&city=${city}`}
                  className="inline-flex items-center gap-1 font-semibold text-role-admin-700 hover:underline print:hidden"
                >
                  <span>{t("kpis.handovers.link")}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          {/* This Month vs All-Time Comparison Strip */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-h4 font-semibold text-neutral-900">{t("periodStrip.title")}</h2>
              {data.meta.periodStart && (
                <span className="text-caption text-neutral-600 font-data tabular-nums">
                  {t("periodStrip.activeWindow", {
                    start: formatAdminDate(data.meta.periodStart, locale),
                    end: formatAdminDate(data.meta.periodEnd, locale),
                  })}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-role-admin-700 mb-3">
                  {t("periodStrip.thisMonth")}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.pickups")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.thisMonth.completedPickups)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.households")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.thisMonth.participatingHouseholds)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.wasteKg")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.thisMonth.totalWasteRecoveredKg, 1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.handoversKg")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.thisMonth.acceptedHandoversKg, 1)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-neutral-700 mb-3">
                  {t("periodStrip.allTime")}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.pickups")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.allTime.completedPickups)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.households")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.allTime.participatingHouseholds)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.wasteKg")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.allTime.totalWasteRecoveredKg, 1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-neutral-600">{t("periodStrip.handoversKg")}</p>
                    <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                      {formatNum(data.allTime.acceptedHandoversKg, 1)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Trend Chart + Operational Insights */}
          <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-role-admin-700" aria-hidden="true" />
                  <h2 className="text-h4 font-semibold text-neutral-900">{t("trends.title")}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                    {TREND_WINDOWS.map((win) => (
                      <button
                        key={win}
                        type="button"
                        onClick={() => updateUrlParams({ trendDays: String(win) })}
                        className={cn(
                          "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                          trendDays === win
                            ? "bg-role-admin-700 text-white"
                            : "text-neutral-700 hover:bg-neutral-50",
                        )}
                      >
                        {t("trends.windowLabel", { days: formatNum(win) })}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setTrendMetric("pickups")}
                      className={cn(
                        "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                        trendMetric === "pickups"
                          ? "bg-neutral-900 text-white"
                          : "text-neutral-700 hover:bg-neutral-50",
                      )}
                    >
                      {t("trends.metricPickups")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendMetric("weight")}
                      className={cn(
                        "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                        trendMetric === "weight"
                          ? "bg-neutral-900 text-white"
                          : "text-neutral-700 hover:bg-neutral-50",
                      )}
                    >
                      {t("trends.metricWeight")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-5 h-[280px]">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="5%"
                            stopColor={trendMetric === "pickups" ? "#7E22CE" : "#00734D"}
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="95%"
                            stopColor={trendMetric === "pickups" ? "#7E22CE" : "#00734D"}
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatTrendAxisDate}
                        tick={{ fontSize: 12, fill: "#475569", fontWeight: 500 }}
                        axisLine={false}
                        tickLine={false}
                        dy={8}
                      />
                      <YAxis
                        tickFormatter={(val: number) => formatNum(val, trendMetric === "weight" ? 1 : 0)}
                        tick={{ fontSize: 12, fill: "#475569", fontWeight: 500 }}
                        axisLine={false}
                        tickLine={false}
                        dx={-4}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 4px 12px rgba(22,21,18,0.08)",
                          fontSize: "13px",
                        }}
                        formatter={(value: unknown) => [
                          trendMetric === "pickups"
                            ? formatNum(Number(value ?? 0))
                            : t("units.kg", { value: formatNum(Number(value ?? 0), 1) }),
                          trendMetric === "pickups" ? t("trends.metricPickups") : t("trends.metricWeight"),
                        ]}
                        labelFormatter={formatTrendTooltipDate}
                      />
                      <Area
                        type="monotone"
                        dataKey="metricValue"
                        stroke={trendMetric === "pickups" ? "#7E22CE" : "#00734D"}
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#adminTrendFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-body-sm text-neutral-600">
                    {t("trends.empty")}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-role-admin-700" aria-hidden="true" />
                <h2 className="text-h4 font-semibold text-neutral-900">{t("insights.title")}</h2>
              </div>
              <div className="p-4 flex-1">
                {data.insights.length > 0 ? (
                  <ul className="space-y-3">
                    {data.insights.map((item, idx) => (
                      <li
                        key={`${item.code}-${idx}`}
                        className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-body-sm font-medium text-neutral-800 leading-relaxed"
                      >
                        {formatInsightText(item)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body-sm text-neutral-600">{t("insights.codes.DATA_ONGOING")}</p>
                )}
              </div>
            </div>
          </section>

          {/* Neighborhood Hotspots & Waste Category Composition */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Hotspots */}
            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-role-admin-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("hotspots.title")}</h2>
                    <p className="text-caption text-neutral-600">{t("hotspots.subtitle")}</p>
                  </div>
                </div>
              </div>

              {data.hotspots.length > 0 ? (
                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-5 flex items-center justify-center rounded-2xl border border-[#DCEFE4] bg-gradient-to-br from-[#F7FCF9] to-[#EBF7F0] p-3">
                      <BangladeshMapArtwork className="w-full max-w-[180px] h-auto" />
                    </div>
                    <div className="md:col-span-7 h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={topHotspotsChart}
                          layout="vertical"
                          margin={{ top: 0, right: 16, left: 16, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                          <XAxis
                            type="number"
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(val: number) => formatNum(val)}
                            tick={{ fontSize: 12, fill: "#475569" }}
                          />
                          <YAxis
                            dataKey="area"
                            type="category"
                            width={100}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 12, fill: "#1E1B2E", fontWeight: 500 }}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: "1px solid #E2E8F0",
                              fontSize: "13px",
                            }}
                            formatter={(value: unknown) => [formatNum(Number(value ?? 0)), t("hotspots.requests")]}
                          />
                          <Bar dataKey="totalRequests" radius={[0, 6, 6, 0]} barSize={20}>
                            {topHotspotsChart.map((entry, idx) => (
                              <Cell key={entry.area} fill={idx === 0 ? "#7E22CE" : "#A855F7"} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[280px] overflow-y-auto">
                    {data.hotspots.map((hotspot, index) => (
                      <div
                        key={hotspot.area}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-neutral-200 font-data text-caption font-bold text-role-admin-700">
                            #{formatNum(index + 1)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-body-sm font-semibold text-neutral-900 truncate">{hotspot.area}</p>
                            <p className="text-caption text-neutral-600 font-data tabular-nums">
                              {t("hotspots.rowMeta", {
                                total: formatNum(hotspot.totalRequests),
                                rate: formatNum(hotspot.completionRatePercent, 1),
                                inFlight: formatNum(hotspot.inFlightRequests),
                              })}
                            </p>
                          </div>
                        </div>
                        {hotspot.recoveredKg !== null && (
                          <span className="font-data tabular-nums text-body-sm font-semibold text-success-700">
                            {t("units.kg", { value: formatNum(hotspot.recoveredKg, 1) })}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-10 text-center text-body-sm text-neutral-600">{t("hotspots.empty")}</div>
              )}
            </div>

            {/* Categories */}
            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-5 w-5 text-role-admin-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("categories.title")}</h2>
                    <p className="text-caption text-neutral-600">{t("categories.subtitle")}</p>
                  </div>
                </div>
                <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 print:hidden">
                  <button
                    type="button"
                    onClick={() => setCategoryMode("weight")}
                    className={cn(
                      "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                      categoryMode === "weight"
                        ? "bg-role-admin-700 text-white"
                        : "text-neutral-700 hover:bg-neutral-50",
                    )}
                  >
                    {t("categories.byWeight")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryMode("count")}
                    className={cn(
                      "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                      categoryMode === "count"
                        ? "bg-role-admin-700 text-white"
                        : "text-neutral-700 hover:bg-neutral-50",
                    )}
                  >
                    {t("categories.byItems")}
                  </button>
                </div>
              </div>

              {sortedCategories.length > 0 ? (
                <div className="p-5 space-y-5">
                  <div className="space-y-3">
                    {sortedCategories.map((cat, idx) => {
                      const val = categoryMode === "weight" ? cat.totalWeightKg : cat.itemCount;
                      const pctWidth = Math.max(2, (val / maxCategoryVal) * 100);
                      const base = categoryMode === "weight" ? totalCatWeight : totalCatItems;
                      const share = base > 0 ? (val / base) * 100 : 0;
                      const color = CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
                      return (
                        <div key={cat.category} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-body-sm">
                            <span className="font-semibold text-neutral-900 flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F2FAF6] border border-[#D4ECE0] p-1">
                                <MaterialCategorySticker category={cat.category} className="h-6 w-6" />
                              </span>
                              <span>{formatCategoryName(cat.category)}</span>
                            </span>
                            <span className="font-data tabular-nums text-neutral-700">
                              {categoryMode === "weight"
                                ? t("units.kg", { value: formatNum(cat.totalWeightKg, 1) })
                                : t("categories.itemsCount", { count: formatNum(cat.itemCount) })}{" "}
                              ({formatNum(share, 1)}%)
                            </span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-neutral-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${pctWidth}%`, backgroundColor: color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="overflow-x-auto border-t border-neutral-100 pt-4">
                    <table className="w-full text-left border-collapse text-body-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                          <th scope="col" className="py-2 pr-3">{t("categories.columns.category")}</th>
                          <th scope="col" className="py-2 px-3 text-right">{t("categories.columns.items")}</th>
                          <th scope="col" className="py-2 px-3 text-right">{t("categories.columns.weight")}</th>
                          <th scope="col" className="py-2 pl-3 text-right">{t("categories.columns.share")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {sortedCategories.map((cat) => (
                          <tr key={cat.category}>
                            <td className="py-2.5 pr-3 font-medium text-neutral-900">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2FAF6] border border-[#D4ECE0] p-1">
                                  <MaterialCategorySticker category={cat.category} className="h-5 w-5" />
                                </div>
                                <span>{formatCategoryName(cat.category)}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-data tabular-nums text-neutral-700">
                              {formatNum(cat.itemCount)}
                            </td>
                            <td className="py-2 px-3 text-right font-data tabular-nums font-semibold text-neutral-900">
                              {t("units.kg", { value: formatNum(cat.totalWeightKg, 1) })}
                            </td>
                            <td className="py-2 pl-3 text-right font-data tabular-nums text-neutral-700">
                              {formatNum(cat.sharePercent, 1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="p-10 text-center text-body-sm text-neutral-600">{t("categories.empty")}</div>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}

export default function AdminAnalyticsPage() {
  const { user, isLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminAnalytics");

  if (isLoading || !user || user.role !== "ADMIN") {
    return null;
  }

  return (
    <React.Suspense
      fallback={
        <PageContainer className="py-8 max-w-7xl">
          <p className="text-body-sm text-neutral-600">{t("loading")}</p>
        </PageContainer>
      }
    >
      <AdminAnalyticsContent />
    </React.Suspense>
  );
}
