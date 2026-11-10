"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Leaf,
  Map,
  PieChart as PieChartIcon,
  RefreshCw,
  Scale,
  Settings,
  ShieldOff,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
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
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentCategories,
  getGovernmentInsights,
  getGovernmentOverview,
  getGovernmentSharingStatus,
  getGovernmentTrends,
  type AnalyticsRange,
  type DataSharingPermissions,
  type GovernmentOverview,
  type MunicipalCategoryRow,
  type MunicipalInsightItem,
  type MunicipalTrendPoint,
  type TrendDays,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const TREND_WINDOWS: TrendDays[] = [7, 30, 90];

function KpiCard({
  title,
  value,
  subValue,
  icon: Icon,
  iconClassName,
  href,
  linkLabel,
}: {
  title: string;
  value: string;
  subValue?: string;
  icon: LucideIcon;
  iconClassName: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">{title}</p>
          <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900 mt-2">{value}</p>
        </div>
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconClassName)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      {(subValue || href) && (
        <div className="border-t border-neutral-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
          {subValue && <span>{subValue}</span>}
          {href && linkLabel && (
            <Link
              href={href}
              className="inline-flex items-center gap-1 font-semibold text-primary-700 hover:underline ml-auto"
            >
              <span>{linkLabel}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-[144px] rounded-2xl border border-neutral-200 bg-white p-5" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>
    </div>
  );
}

function GovernmentDashboardContent() {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentDashboard");
  const tWaste = useTranslations("wasteCategories");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const rawTrendDays = Number(searchParams.get("trendDays"));
  const trendDays: TrendDays = rawTrendDays === 7 || rawTrendDays === 90 ? rawTrendDays : 30;

  const [trendMetric, setTrendMetric] = React.useState<"pickups" | "weight">("pickups");
  const [cityCorporation, setCityCorporation] = React.useState<"DNCC" | "DSCC" | null>(null);
  const [permissions, setPermissions] = React.useState<DataSharingPermissions | null>(null);
  const [overview, setOverview] = React.useState<GovernmentOverview | null>(null);
  const [trends, setTrends] = React.useState<MunicipalTrendPoint[]>([]);
  const [categories, setCategories] = React.useState<MunicipalCategoryRow[]>([]);
  const [insights, setInsights] = React.useState<MunicipalInsightItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const requestCounterRef = React.useRef(0);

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

  const loadData = React.useCallback(
    async (opts?: { silent?: boolean }) => {
      const requestId = ++requestCounterRef.current;
      if (!opts?.silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);

      try {
        const sharingStatus = await getGovernmentSharingStatus();
        if (requestId !== requestCounterRef.current) return;

        const perms = sharingStatus.permissions;
        setCityCorporation(sharingStatus.cityCorporation);
        setPermissions(perms);

        const [overviewRes, insightsRes, trendsRes, categoriesRes] = await Promise.all([
          perms.showOverviewSummary
            ? getGovernmentOverview(range).catch((err: unknown) => {
                if (err instanceof AuthApiError && err.code === "OVERVIEW_SHARING_DISABLED") {
                  return null;
                }
                throw err;
              })
            : Promise.resolve(null),
          perms.showOverviewSummary
            ? getGovernmentInsights(range)
                .then((r) => r.insightItems)
                .catch(() => [] as MunicipalInsightItem[])
            : Promise.resolve([] as MunicipalInsightItem[]),
          perms.showHotspotsAndTrends
            ? getGovernmentTrends(trendDays)
                .then((r) => r.trends)
                .catch(() => [] as MunicipalTrendPoint[])
            : Promise.resolve([] as MunicipalTrendPoint[]),
          perms.showWasteAnalysisReport
            ? getGovernmentCategories(range)
                .then((r) => r.categories)
                .catch(() => [] as MunicipalCategoryRow[])
            : Promise.resolve([] as MunicipalCategoryRow[]),
        ]);

        if (requestId !== requestCounterRef.current) return;
        setOverview(overviewRes);
        setInsights(insightsRes);
        setTrends(trendsRes);
        setCategories(categoriesRes);
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) return;
        setError(resolveApiError(err, tErrors, tFields, t("loadError")));
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [range, trendDays, t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadData({ silent: Boolean(permissions) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, trendDays]);

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );
  const nf2 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [intlLocale],
  );

  const formatCategoryName = (cat: string) => (isWasteCategory(cat) ? tWaste(`${cat}.label`) : cat);

  const formatTrendAxisDate = (val: string) => {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(val) ? new Date(`${val}T00:00:00+06:00`) : new Date(val);
    if (Number.isNaN(parsed.getTime())) return val;
    return new Intl.DateTimeFormat(intlLocale, {
      month: "short",
      day: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(parsed);
  };

  const formatTrendTooltipDate = (val: unknown) => {
    const raw = String(val ?? "");
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00+06:00`) : new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return new Intl.DateTimeFormat(intlLocale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(parsed);
  };

  const formatInsightText = (item: MunicipalInsightItem): string => {
    switch (item.code) {
      case "PICKUPS_INCREASED":
        return t("insights.codes.PICKUPS_INCREASED", { percent: nf1.format(item.percent ?? 0) });
      case "PICKUPS_DECREASED":
        return t("insights.codes.PICKUPS_DECREASED", { percent: nf1.format(item.percent ?? 0) });
      case "WEIGHT_INCREASED":
        return t("insights.codes.WEIGHT_INCREASED", { percent: nf1.format(item.percent ?? 0) });
      case "WEIGHT_DECREASED":
        return t("insights.codes.WEIGHT_DECREASED", { percent: nf1.format(item.percent ?? 0) });
      case "TOP_CATEGORY":
        return t("insights.codes.TOP_CATEGORY", {
          category: item.category ? formatCategoryName(item.category) : "",
          percent: nf1.format(item.percent ?? 0),
        });
      case "TOP_HOTSPOT":
        return t("insights.codes.TOP_HOTSPOT", {
          area: item.area ?? "",
          count: nf.format(item.count ?? 0),
          weight: nf1.format(item.weightKg ?? 0),
        });
      case "HANDOVER_BACKLOG":
        return t("insights.codes.HANDOVER_BACKLOG", {
          count: nf.format(item.count ?? 0),
          weight: nf1.format(item.weightKg ?? 0),
        });
      case "DATA_ONGOING":
      default:
        return t("insights.codes.DATA_ONGOING");
    }
  };

  const canPlotWeight = Boolean(permissions?.showWasteAnalysisReport);
  const activeTrendMetric = canPlotWeight && trendMetric === "weight" ? "weight" : "pickups";

  const chartData = React.useMemo(
    () =>
      trends.map((pt) => ({
        ...pt,
        metricValue: activeTrendMetric === "pickups" ? pt.completedCount : Number(pt.weightKg ?? 0),
      })),
    [trends, activeTrendMetric],
  );

  const topCategories = React.useMemo(() => categories.slice(0, 4), [categories]);

  const quickLinks = React.useMemo(() => {
    if (!permissions) return [];
    const links: { href: string; label: string; description: string; icon: LucideIcon }[] = [];
    if (permissions.showWasteAnalysisReport) {
      links.push({
        href: "/government/categories",
        label: t("quickLinks.categories.label"),
        description: t("quickLinks.categories.description"),
        icon: PieChartIcon,
      });
    }
    if (permissions.showHotspotsAndTrends) {
      links.push({
        href: "/government/hotspots",
        label: t("quickLinks.hotspots.label"),
        description: t("quickLinks.hotspots.description"),
        icon: Map,
      });
    }
    if (permissions.showCollectorDetails) {
      links.push({
        href: "/government/collectors",
        label: t("quickLinks.collectors.label"),
        description: t("quickLinks.collectors.description"),
        icon: Truck,
      });
    }
    if (permissions.showHandovers) {
      links.push({
        href: "/government/handovers",
        label: t("quickLinks.handovers.label"),
        description: t("quickLinks.handovers.description"),
        icon: Archive,
      });
    }
    if (permissions.showReportsExport) {
      links.push({
        href: "/government/reports",
        label: t("quickLinks.reports.label"),
        description: t("quickLinks.reports.description"),
        icon: FileText,
      });
    }
    return links;
  }, [permissions, t]);

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-h2 font-bold text-neutral-900">{t("title")}</h1>
              {cityCorporation && (
                <StatusPill tone="info">
                  <Building2 className="h-4 w-4 mr-1" aria-hidden="true" />
                  {t(`cityBadges.${cityCorporation}` as Parameters<typeof t>[0])}
                </StatusPill>
              )}
            </div>
            <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-xl border border-neutral-200 bg-neutral-50 p-1" role="group" aria-label={t("ranges.label")}>
              {RANGES.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={range === item}
                  onClick={() => updateUrlParams({ range: item })}
                  className={cn(
                    "min-h-[40px] rounded-lg px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                    range === item
                      ? "bg-primary-700 text-white shadow-sm"
                      : "text-neutral-700 hover:bg-white",
                  )}
                >
                  {t(`ranges.${item}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>

            <Button
              variant="secondary"
              onClick={() => void loadData({ silent: true })}
              disabled={isRefreshing || isLoading}
              className="min-h-[48px] bg-white gap-2"
            >
              <RefreshCw className={cn("h-4 w-4", (isRefreshing || isLoading) && "animate-spin")} aria-hidden="true" />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[48px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !permissions ? (
        <DashboardSkeleton />
      ) : permissions ? (
        <div className="space-y-6">
          {/* Overview Paused Banner vs Overview KPIs */}
          {!permissions.showOverviewSummary || !overview ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm text-center flex flex-col items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
                <ShieldOff className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-h4 font-bold text-neutral-900">{t("pausedOverview.title")}</h2>
              <p className="text-body-sm text-neutral-600 max-w-lg">{t("pausedOverview.description")}</p>
              <Button href="/government/settings" variant="secondary" className="min-h-[48px] mt-2 gap-2">
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>{t("pausedOverview.settingsLink")}</span>
              </Button>
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                <KpiCard
                  title={t("kpis.households.title")}
                  value={nf.format(overview.participatingHouseholds)}
                  subValue={t("kpis.households.sub", {
                    registered: nf.format(overview.registeredCityHouseholds),
                    avg: nf1.format(overview.avgPickupsPerHousehold),
                  })}
                  icon={Users}
                  iconClassName="bg-info-50 text-info-700"
                />

                <KpiCard
                  title={t("kpis.pickups.title")}
                  value={nf.format(overview.completedPickups)}
                  subValue={t("kpis.pickups.sub", {
                    rate: nf1.format(overview.completionRatePercent),
                    requested: nf.format(overview.totalPickupsRequested),
                    inFlight: nf.format(overview.inFlightPickups),
                  })}
                  icon={CheckCircle2}
                  iconClassName="bg-success-50 text-success-700"
                />

                <KpiCard
                  title={t("kpis.speed.title")}
                  value={
                    overview.avgCompletionHours !== null
                      ? t("units.hrsValue", { value: nf1.format(overview.avgCompletionHours) })
                      : t("noData")
                  }
                  subValue={t("kpis.speed.sub", {
                    pending: nf.format(overview.pendingPickups),
                    cancelled: nf.format(overview.cancelledPickups),
                  })}
                  icon={Clock}
                  iconClassName="bg-warning-50 text-warning-700"
                />

                {overview.totalWasteRecoveredKg !== undefined && (
                  <KpiCard
                    title={t("kpis.waste.title")}
                    value={t("units.kgValue", { value: nf1.format(overview.totalWasteRecoveredKg) })}
                    subValue={t("kpis.waste.sub", {
                      avgKg: nf1.format(overview.avgWeightPerPickupKg ?? 0),
                    })}
                    icon={Scale}
                    iconClassName="bg-primary-50 text-primary-700"
                    href="/government/categories"
                    linkLabel={t("kpis.waste.link")}
                  />
                )}

                {overview.co2AvoidedKg !== undefined && (
                  <KpiCard
                    title={t("kpis.impact.title")}
                    value={t("units.kgValue", { value: nf1.format(overview.co2AvoidedKg) })}
                    subValue={t("kpis.impact.sub", {
                      landfillKg: nf1.format(overview.landfillDivertedKg ?? 0),
                    })}
                    icon={Leaf}
                    iconClassName="bg-success-50 text-success-700"
                    href="/government/categories"
                    linkLabel={t("kpis.impact.link")}
                  />
                )}

                {permissions.showCollectorDetails && overview.approvedCollectors !== undefined && (
                  <KpiCard
                    title={t("kpis.collectors.title")}
                    value={nf.format(overview.approvedCollectors)}
                    subValue={
                      overview.avgCollectorRating != null
                        ? t("kpis.collectors.subWithRating", {
                            rating: nf2.format(overview.avgCollectorRating),
                            stockKg: nf1.format(overview.collectorStockOnHandKg ?? 0),
                          })
                        : t("kpis.collectors.subNoRating", {
                            stockKg: nf1.format(overview.collectorStockOnHandKg ?? 0),
                          })
                    }
                    icon={Truck}
                    iconClassName="bg-neutral-100 text-neutral-800"
                    href="/government/collectors"
                    linkLabel={t("kpis.collectors.link")}
                  />
                )}

                {permissions.showHandovers && overview.pendingHandoversCount !== undefined && (
                  <KpiCard
                    title={t("kpis.handovers.title")}
                    value={t("kpis.handovers.headline", {
                      count: nf.format(overview.pendingHandoversCount),
                      kg: nf1.format(overview.pendingHandoversKg ?? 0),
                    })}
                    subValue={t("kpis.handovers.sub", {
                      acceptedKg: nf1.format(overview.acceptedHandoversKg ?? 0),
                      acceptedCount: nf.format(overview.acceptedHandoversCount ?? 0),
                    })}
                    icon={Archive}
                    iconClassName="bg-warning-50 text-warning-700"
                    href="/government/handovers"
                    linkLabel={t("kpis.handovers.link")}
                  />
                )}

                {permissions.showCollectorDetails && overview.avgCollectorRating != null && (
                  <KpiCard
                    title={t("kpis.rating.title")}
                    value={t("kpis.rating.headline", { value: nf2.format(overview.avgCollectorRating) })}
                    subValue={t("kpis.rating.sub", {
                      count: nf.format(overview.collectorRatingCount ?? 0),
                    })}
                    icon={Award}
                    iconClassName="bg-info-50 text-info-700"
                  />
                )}
              </section>
            </>
          )}

          {/* Trends & Insights */}
          {(permissions.showHotspotsAndTrends || (permissions.showOverviewSummary && insights.length > 0)) && (
            <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {permissions.showHotspotsAndTrends && (
                <div
                  className={cn(
                    "rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col",
                    permissions.showOverviewSummary && insights.length > 0 ? "xl:col-span-2" : "xl:col-span-3",
                  )}
                >
                  <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-primary-700" aria-hidden="true" />
                      <h2 className="text-h4 font-semibold text-neutral-900">{t("chart.title")}</h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                        {TREND_WINDOWS.map((win) => (
                          <button
                            key={win}
                            type="button"
                            onClick={() => updateUrlParams({ trendDays: String(win) })}
                            className={cn(
                              "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                              trendDays === win
                                ? "bg-primary-700 text-white"
                                : "text-neutral-700 hover:bg-neutral-50",
                            )}
                          >
                            {t("chart.windowLabel", { days: nf.format(win) })}
                          </button>
                        ))}
                      </div>

                      {canPlotWeight && (
                        <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                          <button
                            type="button"
                            onClick={() => setTrendMetric("pickups")}
                            className={cn(
                              "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                              activeTrendMetric === "pickups"
                                ? "bg-neutral-900 text-white"
                                : "text-neutral-700 hover:bg-neutral-50",
                            )}
                          >
                            {t("chart.legendPickups")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTrendMetric("weight")}
                            className={cn(
                              "min-h-[36px] rounded-lg px-3 text-caption font-semibold transition-colors",
                              activeTrendMetric === "weight"
                                ? "bg-neutral-900 text-white"
                                : "text-neutral-700 hover:bg-neutral-50",
                            )}
                          >
                            {t("chart.legendWeight")}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-5 h-[280px]">
                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                          <defs>
                            <linearGradient id="govTrendFill" x1="0" y1="0" x2="0" y2="1">
                              <stop
                                offset="5%"
                                stopColor={activeTrendMetric === "pickups" ? "#1E4E7D" : "#00734D"}
                                stopOpacity={0.22}
                              />
                              <stop
                                offset="95%"
                                stopColor={activeTrendMetric === "pickups" ? "#1E4E7D" : "#00734D"}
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
                            tickFormatter={(val: number) =>
                              activeTrendMetric === "weight" ? nf1.format(val) : nf.format(val)
                            }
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
                              activeTrendMetric === "pickups"
                                ? nf.format(Number(value ?? 0))
                                : t("units.kgValue", { value: nf1.format(Number(value ?? 0)) }),
                              activeTrendMetric === "pickups"
                                ? t("chart.legendPickups")
                                : t("chart.legendWeight"),
                            ]}
                            labelFormatter={formatTrendTooltipDate}
                          />
                          <Area
                            type="monotone"
                            dataKey="metricValue"
                            stroke={activeTrendMetric === "pickups" ? "#1E4E7D" : "#00734D"}
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#govTrendFill)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-body-sm text-neutral-600">
                        {t("chart.noData")}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {permissions.showOverviewSummary && insights.length > 0 && (
                <div
                  className={cn(
                    "rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col",
                    !permissions.showHotspotsAndTrends && "xl:col-span-3",
                  )}
                >
                  <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary-700" aria-hidden="true" />
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("insights.title")}</h2>
                  </div>
                  <div className="p-4 flex-1">
                    <ul className="space-y-3">
                      {insights.map((item, idx) => (
                        <li
                          key={`${item.code}-${idx}`}
                          className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-body-sm font-medium text-neutral-800 leading-relaxed"
                        >
                          {formatInsightText(item)}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Top Material Streams Preview + Enabled Portal Sections */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {permissions.showWasteAnalysisReport && topCategories.length > 0 && (
              <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
                <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PieChartIcon className="h-5 w-5 text-primary-700" aria-hidden="true" />
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("topCategories.title")}</h2>
                  </div>
                  <Link
                    href="/government/categories"
                    className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:underline"
                  >
                    <span>{t("topCategories.viewAll")}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
                <div className="p-5 space-y-4">
                  {topCategories.map((cat) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-body-sm">
                        <span className="font-semibold text-neutral-900">
                          {formatCategoryName(cat.category)}
                        </span>
                        <span className="font-data tabular-nums text-neutral-700">
                          {t("units.kgValue", { value: nf1.format(cat.totalWeightKg) })} ({nf1.format(cat.sharePercent)}%)
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary-700"
                          style={{ width: `${Math.max(3, cat.sharePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {quickLinks.length > 0 && (
              <div
                className={cn(
                  "rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm",
                  (!permissions.showWasteAnalysisReport || topCategories.length === 0) && "xl:col-span-2",
                )}
              >
                <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex items-center justify-between gap-2">
                  <h2 className="text-h4 font-semibold text-neutral-900">{t("quickLinks.title")}</h2>
                  <Link
                    href="/government/settings"
                    className="inline-flex items-center gap-1 text-caption font-semibold text-neutral-700 hover:underline"
                  >
                    <span>{t("quickLinks.permissionsLink")}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {quickLinks.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 hover:bg-white hover:border-primary-500 transition-colors flex items-start gap-3"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-neutral-200 text-primary-700">
                          <ItemIcon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-body-sm font-semibold text-neutral-900">{item.label}</p>
                          <p className="text-caption text-neutral-600 mt-1">{item.description}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default function GovernmentDashboardPage() {
  const t = useTranslations("governmentDashboard");
  return (
    <React.Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      }
    >
      <GovernmentDashboardContent />
    </React.Suspense>
  );
}
