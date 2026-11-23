"use client";

import { useMaterialName } from "@/lib/materials";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Printer, RefreshCw, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Area,
  AreaChart,
  CartesianGrid,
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
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { useL } from "@/lib/useL";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { formatAdminDate, formatAdminDateTime, formatAdminNumber } from "../_lib/format";

const CITIES: OverviewCity[] = ["ALL", "DNCC", "DSCC", "NONE"];
const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const TREND_WINDOWS: TrendDays[] = [7, 30, 90];
const HOTSPOT_PREVIEW = 8;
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
      <div className="h-[118px] rounded-3xl border border-[#DFECE5] bg-white" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[300px] rounded-3xl border border-[#DFECE5] bg-white" />
        <div className="h-[300px] rounded-3xl border border-[#DFECE5] bg-white" />
      </div>
    </div>
  );
}

function AdminAnalyticsContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const t = useTranslations("adminAnalytics");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawCity = searchParams.get("city");
  const city: OverviewCity = rawCity === "DNCC" || rawCity === "DSCC" || rawCity === "NONE" ? rawCity : "ALL";

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const rawTrendDays = Number(searchParams.get("trendDays"));
  const trendDays: TrendDays = rawTrendDays === 7 || rawTrendDays === 90 ? rawTrendDays : 30;

  const [trendMetric, setTrendMetric] = React.useState<"pickups" | "weight">("pickups");
  const [categoryMode, setCategoryMode] = React.useState<"weight" | "count">("weight");
  const [showAllHotspots, setShowAllHotspots] = React.useState(false);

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

  const formatCategoryName = useMaterialName();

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
      [t("csv.sections.summary"), t("csv.metrics.approvedCollectors"), data.summary.approvedCollectors],
      [
        t("csv.sections.summary"),
        t("csv.metrics.avgCollectorRating"),
        data.summary.avgCollectorRating !== null ? formatNum(data.summary.avgCollectorRating, 2) : t("notAvailable"),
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
        L(
          `${formatNum(c.totalWeightKg, 1)} কেজি (${formatNum(c.itemCount)}টি জিনিস, ${formatNum(c.sharePercent, 1)}%)`,
          `${c.totalWeightKg.toFixed(1)} kg (${c.itemCount} items, ${c.sharePercent.toFixed(1)}%)`,
        ),
      ]),
      ...data.hotspots.map((h) => [
        t("csv.sections.hotspots"),
        h.area,
        L(
          `${formatNum(h.totalRequests)}টি অনুরোধ (${formatNum(h.completionRatePercent, 1)}% সম্পন্ন, ${h.recoveredKg !== null ? `${formatNum(h.recoveredKg, 1)} কেজি` : t("notAvailable")})`,
          `${h.totalRequests} requests (${h.completionRatePercent.toFixed(1)}% completed, ${h.recoveredKg !== null ? `${h.recoveredKg.toFixed(1)} kg` : t("notAvailable")})`,
        ),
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
    // Revoking in the same tick can cancel the download in Firefox/Safari.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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

  const totalCatWeight = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.totalWeightKg, 0),
    [data],
  );
  const totalCatItems = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.itemCount, 0),
    [data],
  );


  const SECTION = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const pillGroup = "inline-flex flex-wrap rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] rounded-full px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );
  const deltaTone = (p: number | null | undefined) => ((p ?? 0) > 0 ? "text-success-700" : (p ?? 0) < 0 ? "text-error-700" : "text-neutral-500");
  const hotspots = data?.hotspots ?? [];
  const maxRequests = Math.max(1, ...hotspots.map((h) => h.totalRequests));
  const shownHotspots = showAllHotspots ? hotspots : hotspots.slice(0, HOTSPOT_PREVIEW);

  return (
    <PageContainer className="py-6 lg:py-8 max-w-7xl space-y-6">
      <section className={cn(portalType.headerCard, "print:hidden")}>
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#C5E3D4] bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-[#F4FBF7] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
              {t("controls.exportCsv")}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!data}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {t("controls.printPdf")}
            </button>
          </div>
        </div>
        <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
          <div className={pillGroup} role="group" aria-label={t("controls.cityLabel")}>
            {CITIES.map((item) => (
              <button key={item} type="button" aria-pressed={city === item} onClick={() => updateUrlParams({ city: item === "ALL" ? null : item })} className={pillBtn(city === item)}>
                {t(`cities.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>
          <div className={pillGroup} role="group" aria-label={t("controls.rangeLabel")}>
            {RANGES.map((item) => (
              <button key={item} type="button" aria-pressed={range === item} onClick={() => updateUrlParams({ range: item })} className={pillBtn(range === item)}>
                {t(`ranges.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void loadAnalytics({ silent: true })}
            disabled={isRefreshing}
            aria-label={isRefreshing ? t("controls.refreshing") : t("controls.refresh")}
            title={t("controls.refresh")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
          </button>
          {data?.meta.periodStart && (
            <span className="text-caption tabular-nums text-neutral-500">
              {t("periodStrip.activeWindow", { start: formatAdminDate(data.meta.periodStart, locale), end: formatAdminDate(data.meta.periodEnd, locale) })}
            </span>
          )}
        </div>
      </section>

      {/* Print-only heading */}
      {data && (
        <div className="mb-6 hidden border-b-2 border-neutral-900 pb-4 print:block">
          <h1 className="text-h2 font-bold text-neutral-900">{t("print.heading")}</h1>
          <div className="mt-2 flex flex-wrap gap-6 text-body-sm text-neutral-700">
            <span>{t("print.cityScope", { city: t(`cities.${data.meta.city}` as Parameters<typeof t>[0]) })}</span>
            <span>{t("print.rangeScope", { range: t(`ranges.${data.meta.range}` as Parameters<typeof t>[0]) })}</span>
            <span>{t("print.generatedOn", { date: formatAdminDateTime(data.meta.generatedAt, locale) })}</span>
          </div>
        </div>
      )}

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => void loadAnalytics()} className="min-h-[40px] bg-white">
              {t("controls.retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !data ? (
        <AdminAnalyticsSkeleton />
      ) : data ? (
        <div className="space-y-6">
          {/* Headline numbers */}
          <section aria-label={L("মূল হিসাব", "Key numbers")} className={cn(SECTION, "grid grid-cols-2 overflow-hidden lg:grid-cols-5")}>
            {[
              {
                key: "homes",
                label: t("kpis.households.title"),
                value: formatNum(data.summary.participatingHouseholds),
                sub: t("kpis.households.registered", { count: formatNum(data.summary.registeredCityHouseholds) }),
                subTone: "text-[#147D64]",
              },
              {
                key: "pickups",
                label: t("kpis.pickups.title"),
                value: formatNum(data.summary.completedPickups),
                sub:
                  range !== "all"
                    ? deltaBadgeText(data.comparison.completedPickupsDeltaPercent, data.comparison.completedPickupsPrevious, formatNum, t)
                    : t("kpis.pickups.completionRate", { rate: formatNum(data.summary.completionRatePercent, 1) }),
                subTone: range !== "all" ? deltaTone(data.comparison.completedPickupsDeltaPercent) : "text-[#147D64]",
              },
              {
                key: "waste",
                label: t("kpis.waste.title"),
                value: t("units.kg", { value: formatNum(data.summary.totalWasteRecoveredKg, 1) }),
                sub:
                  range !== "all"
                    ? deltaBadgeText(data.comparison.wasteKgDeltaPercent, data.comparison.wasteKgPrevious, formatNum, t)
                    : t("kpis.waste.avgPerPickup", { kg: formatNum(data.summary.avgWeightPerPickupKg, 1) }),
                subTone: range !== "all" ? deltaTone(data.comparison.wasteKgDeltaPercent) : "text-[#147D64]",
              },
              {
                key: "collectors",
                label: t("kpis.collectors.title"),
                value: formatNum(data.summary.approvedCollectors),
                sub: t("kpis.collectors.stock", { kg: formatNum(data.summary.collectorStockOnHandKg, 1) }),
                subTone: "text-[#147D64]",
              },
              {
                key: "handovers",
                label: t("kpis.handovers.title"),
                value: formatNum(data.summary.pendingHandoversCount),
                sub: t("units.kg", { value: formatNum(data.summary.pendingHandoversKg, 1) }),
                subTone: data.summary.pendingHandoversCount > 0 ? "text-warning-700" : "text-[#147D64]",
              },
            ].map((k, i) => (
              <div
                key={k.key}
                className={cn(
                  "border-neutral-100 px-5 py-5 sm:px-6",
                  i % 2 === 0 && "border-r",
                  i < 4 && "border-b lg:border-b-0",
                  i % 2 === 1 && i < 4 && "lg:border-r",
                  i === 4 && "col-span-2 lg:col-span-1",
                )}
              >
                <p className="truncate text-caption font-medium text-neutral-500">{k.label}</p>
                <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
                <p className={cn("mt-0.5 truncate text-caption font-semibold", k.subTone)}>{k.sub}</p>
              </div>
            ))}
          </section>

          {/* Detail rows for the strip, plus this month vs all time */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className={SECTION}>
              <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                <h2 className={portalType.sectionTitle}>{L("পিকআপ ও কালেক্টর", "Pickups and collectors")}</h2>
                <p className={portalType.sectionIntro}>{t(`ranges.${data.meta.range}` as Parameters<typeof t>[0])}</p>
              </div>
              <dl className="mt-2 divide-y divide-neutral-100 px-5 pb-2 sm:px-6">
                {[
                  [L("সম্পন্ন হওয়ার হার", "Completion rate"), `${formatNum(data.summary.completionRatePercent, 1)}%`],
                  [L("অনুরোধ · চলমান · বাতিল", "Requested · in progress · cancelled"), `${formatNum(data.summary.totalPickupsRequested)} · ${formatNum(data.summary.inFlightPickups)} · ${formatNum(data.summary.cancelledPickups)}`],
                  [L("পিকআপপ্রতি গড় ওজন", "Average per pickup"), t("units.kg", { value: formatNum(data.summary.avgWeightPerPickupKg, 1) })],
                  [L("গড় সম্পন্ন হওয়ার সময়", "Average completion time"), data.summary.avgCompletionHours !== null ? t("kpis.waste.avgHours", { hours: formatNum(data.summary.avgCompletionHours, 1) }) : t("kpis.waste.noHours")],
                  [L("প্রতি পরিবারে পিকআপ", "Pickups per household"), formatNum(data.summary.avgPickupsPerHousehold, 1)],
                  [
                    L("কালেক্টরের রেটিং", "Collector rating"),
                    data.summary.avgCollectorRating !== null
                      ? t("kpis.collectors.rating", { rating: formatNum(data.summary.avgCollectorRating, 2), count: formatNum(data.summary.collectorRatingCount) })
                      : t("kpis.collectors.noRating"),
                  ],
                  [
                    L("হস্তান্তর · গৃহীত / বাতিল", "Handovers · accepted / rejected"),
                    L(
                      `${formatNum(data.summary.acceptedHandoversKg, 1)} কেজি (${formatNum(data.summary.acceptedHandoversCount)}) / ${formatNum(data.summary.rejectedHandoversCount)}`,
                      `${formatNum(data.summary.acceptedHandoversKg, 1)} kg (${formatNum(data.summary.acceptedHandoversCount)}) / ${formatNum(data.summary.rejectedHandoversCount)}`,
                    ),
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-body-sm text-neutral-600">{k}</dt>
                    <dd className="shrink-0 text-body-sm font-semibold tabular-nums text-neutral-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={cn(SECTION, "overflow-hidden")}>
              <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                <h2 className={portalType.sectionTitle}>{t("periodStrip.title")}</h2>
                <p className={portalType.sectionIntro}>{L("এই মাস বনাম শুরু থেকে", "This month against all time")}</p>
              </div>
              <table className="mt-3 w-full table-fixed text-body-sm">
                <thead>
                  <tr className="border-y border-neutral-100 bg-neutral-50 text-left text-caption font-semibold text-neutral-500">
                    <th scope="col" className="w-1/2 px-5 py-2 sm:px-6">{L("হিসাব", "Measure")}</th>
                    <th scope="col" className="px-3 py-2 text-right">{t("periodStrip.thisMonth")}</th>
                    <th scope="col" className="px-5 py-2 text-right sm:px-6">{t("periodStrip.allTime")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {[
                    [t("periodStrip.pickups"), formatNum(data.thisMonth.completedPickups), formatNum(data.allTime.completedPickups)],
                    [t("periodStrip.households"), formatNum(data.thisMonth.participatingHouseholds), formatNum(data.allTime.participatingHouseholds)],
                    [t("periodStrip.wasteKg"), formatNum(data.thisMonth.totalWasteRecoveredKg, 1), formatNum(data.allTime.totalWasteRecoveredKg, 1)],
                    [t("periodStrip.handoversKg"), formatNum(data.thisMonth.acceptedHandoversKg, 1), formatNum(data.allTime.acceptedHandoversKg, 1)],
                  ].map(([k, a, b]) => (
                    <tr key={k}>
                      <td className="px-5 py-2.5 text-neutral-700 sm:px-6">{k}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-neutral-900">{a}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums text-neutral-600 sm:px-6">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="h-2" />
            </section>
          </div>

          {/* Trend + highlights */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className={cn(SECTION, "flex flex-col xl:col-span-8")}>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{t("trends.title")}</h2>
                  <p className={portalType.sectionIntro}>{trendMetric === "pickups" ? t("trends.metricPickups") : t("trends.metricWeight")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <div className={pillGroup}>
                    {TREND_WINDOWS.map((win) => (
                      <button key={win} type="button" aria-pressed={trendDays === win} onClick={() => updateUrlParams({ trendDays: String(win) })} className={pillBtn(trendDays === win)}>
                        {t("trends.windowLabel", { days: formatNum(win) })}
                      </button>
                    ))}
                  </div>
                  <div className={pillGroup}>
                    <button type="button" aria-pressed={trendMetric === "pickups"} onClick={() => setTrendMetric("pickups")} className={pillBtn(trendMetric === "pickups")}>
                      {L("পিকআপ", "Pickups")}
                    </button>
                    <button type="button" aria-pressed={trendMetric === "weight"} onClick={() => setTrendMetric("weight")} className={pillBtn(trendMetric === "weight")}>
                      {L("ওজন", "Weight")}
                    </button>
                  </div>
                </div>
              </div>
              <div className="h-[260px] px-3 pb-4 pt-4 sm:px-4 xl:h-auto xl:min-h-[260px] xl:flex-1">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#147D64" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F0EC" />
                      <XAxis dataKey="date" tickFormatter={formatTrendAxisDate} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} dy={8} minTickGap={16} />
                      <YAxis
                        tickFormatter={(val: number) => formatNum(val, trendMetric === "weight" ? 1 : 0)}
                        allowDecimals={trendMetric === "weight"}
                        tick={{ fontSize: 12, fill: "#64748B" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{ borderRadius: "12px", border: "1px solid #D4ECE0", fontSize: "13px" }}
                        formatter={(value: unknown) => [
                          trendMetric === "pickups" ? formatNum(Number(value ?? 0)) : t("units.kg", { value: formatNum(Number(value ?? 0), 1) }),
                          trendMetric === "pickups" ? L("পিকআপ", "Pickups") : L("ওজন", "Weight"),
                        ]}
                        labelFormatter={formatTrendTooltipDate}
                      />
                      <Area type="monotone" dataKey="metricValue" stroke="#147D64" strokeWidth={2} fillOpacity={1} fill="url(#adminTrendFill)" dot={false} activeDot={{ r: 4, fill: "#147D64", stroke: "#FFFFFF", strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-body-sm text-neutral-500">{t("trends.empty")}</div>
                )}
              </div>
            </section>

            <section className={cn(SECTION, "xl:col-span-4")}>
              <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                <h2 className={portalType.sectionTitle}>{t("insights.title")}</h2>
                <p className={portalType.sectionIntro}>{L("তথ্য থেকে নিজে থেকে তৈরি", "Generated from the figures")}</p>
              </div>
              <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
                {(data.insights.length > 0 ? data.insights.map((item) => formatInsightText(item)) : [t("insights.codes.DATA_ONGOING")]).map((text, idx) => (
                  <li key={idx} className="flex items-start gap-2 py-3 text-body-sm text-neutral-700">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                    {text}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Areas + materials */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className={cn(SECTION, "overflow-hidden")}>
              <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                <h2 className={portalType.sectionTitle}>{t("hotspots.title")}</h2>
                <p className={portalType.sectionIntro}>{t("hotspots.subtitle")}</p>
              </div>
              {hotspots.length > 0 ? (
                <>
                  <ol className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
                    {shownHotspots.map((h, i) => (
                      <li key={h.area} className="px-5 py-3 sm:px-6">
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4FBF7] text-caption font-bold text-[#147D64]">{formatNum(i + 1)}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-body-sm font-semibold text-neutral-900">{h.area}</p>
                            <p className="truncate text-caption tabular-nums text-neutral-500">
                              {t("hotspots.rowMeta", { total: formatNum(h.totalRequests), rate: formatNum(h.completionRatePercent, 1), inFlight: formatNum(h.inFlightRequests) })}
                            </p>
                          </div>
                          <span className="shrink-0 text-body-sm font-bold tabular-nums text-neutral-900">
                            {h.recoveredKg !== null ? t("units.kg", { value: formatNum(h.recoveredKg, 1) }) : "–"}
                          </span>
                        </div>
                        <div className="ml-10 mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                          <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(3, (h.totalRequests / maxRequests) * 100)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ol>
                  {hotspots.length > HOTSPOT_PREVIEW ? (
                    <div className="flex justify-center border-t border-neutral-100 py-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => setShowAllHotspots((v) => !v)}
                        className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
                      >
                        {showAllHotspots ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
                      </button>
                    </div>
                  ) : (
                    <div className="h-2" />
                  )}
                </>
              ) : (
                <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{t("hotspots.empty")}</p>
              )}
            </section>

            <section className={cn(SECTION, "overflow-hidden")}>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{t("categories.title")}</h2>
                  <p className={portalType.sectionIntro}>{t("categories.subtitle")}</p>
                </div>
                <div className={cn(pillGroup, "print:hidden")}>
                  <button type="button" aria-pressed={categoryMode === "weight"} onClick={() => setCategoryMode("weight")} className={pillBtn(categoryMode === "weight")}>
                    {t("categories.byWeight")}
                  </button>
                  <button type="button" aria-pressed={categoryMode === "count"} onClick={() => setCategoryMode("count")} className={pillBtn(categoryMode === "count")}>
                    {t("categories.byItems")}
                  </button>
                </div>
              </div>
              {sortedCategories.length > 0 ? (
                <>
                  <div className="mt-3 grid grid-cols-[minmax(0,1fr)_64px_96px_64px] gap-3 border-y border-neutral-100 bg-neutral-50 px-5 py-2 text-caption font-semibold text-neutral-500 sm:px-6">
                    <span>{t("categories.columns.category")}</span>
                    <span className="text-right">{t("categories.columns.items")}</span>
                    <span className="text-right">{t("categories.columns.weight")}</span>
                    <span className="text-right">{t("categories.columns.share")}</span>
                  </div>
                  <ul className="divide-y divide-neutral-100">
                    {sortedCategories.map((cat) => {
                      const val = categoryMode === "weight" ? cat.totalWeightKg : cat.itemCount;
                      const base = categoryMode === "weight" ? totalCatWeight : totalCatItems;
                      const share = base > 0 ? (val / base) * 100 : 0;
                      return (
                        <li key={cat.category} className="px-5 py-3 sm:px-6">
                          <div className="grid grid-cols-[minmax(0,1fr)_64px_96px_64px] items-center gap-3 text-body-sm">
                            <span className="flex min-w-0 items-center gap-2.5">
                              <MaterialCategorySticker category={cat.category} className="h-6 w-7 shrink-0" />
                              <span className="truncate text-neutral-900">{formatCategoryName(cat.category)}</span>
                            </span>
                            <span className={cn("text-right tabular-nums", categoryMode === "count" ? "font-bold text-neutral-900" : "text-neutral-600")}>{formatNum(cat.itemCount)}</span>
                            <span className={cn("text-right tabular-nums", categoryMode === "weight" ? "font-bold text-neutral-900" : "text-neutral-600")}>{t("units.kg", { value: formatNum(cat.totalWeightKg, 1) })}</span>
                            <span className="text-right tabular-nums text-neutral-600">{formatNum(share, 1)}%</span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                            <div className="h-full rounded-full bg-[#147D64] transition-all duration-300" style={{ width: `${Math.max(2, share)}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="h-2" />
                </>
              ) : (
                <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{t("categories.empty")}</p>
              )}
            </section>
          </div>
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
