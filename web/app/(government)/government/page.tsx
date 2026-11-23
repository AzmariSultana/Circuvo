"use client";

import { useMaterialName } from "@/lib/materials";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronRight,
  Factory,
  RefreshCw,
  Settings,
  ShieldOff,
  Sparkles,
  Truck,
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
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import {
  getGovernmentCategories,
  getGovernmentHotspots,
  getGovernmentInsights,
  getGovernmentOverview,
  getGovernmentPrograms,
  getGovernmentSharingStatus,
  getGovernmentTrends,
  type AnalyticsRange,
  type DataSharingPermissions,
  type GovernmentOverview,
  type GovernmentProgramItem,
  type MunicipalCategoryRow,
  type MunicipalHotspotRow,
  type MunicipalInsightItem,
  type MunicipalTrendPoint,
  type TrendDays,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const TREND_WINDOWS: TrendDays[] = [7, 30, 90];

const DONUT_COLORS: Record<string, string> = {
  PAPER: "#147D64",
  PLASTIC: "#22A06B",
  METAL: "#2E90FA",
  GLASS: "#F59E0B",
  ELECTRONIC: "#7C3AED",
  ORGANIC: "#10B981",
  OTHER: "#64748B",
};

const FALLBACK_DONUT_PALETTE = ["#147D64", "#22A06B", "#2E90FA", "#F59E0B", "#7C3AED", "#10B981", "#64748B"];

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="h-[118px] rounded-3xl border border-[#DFECE5] bg-white" />
      <div className="h-[132px] rounded-3xl border border-[#DFECE5] bg-white" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="h-[340px] rounded-3xl border border-[#DFECE5] bg-white xl:col-span-8" />
        <div className="h-[340px] rounded-3xl border border-[#DFECE5] bg-white xl:col-span-4" />
      </div>
    </div>
  );
}

function GovernmentDashboardContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentDashboard");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const rawTrendDays = Number(searchParams.get("trendDays"));
  const trendDays: TrendDays = rawTrendDays === 7 || rawTrendDays === 90 ? rawTrendDays : 30;

  const [trendMetric, setTrendMetric] = React.useState<"pickups" | "weight">("weight");
  const [cityCorporation, setCityCorporation] = React.useState<"DNCC" | "DSCC" | null>(null);
  const [permissions, setPermissions] = React.useState<DataSharingPermissions | null>(null);
  const [overview, setOverview] = React.useState<GovernmentOverview | null>(null);
  const [trends, setTrends] = React.useState<MunicipalTrendPoint[]>([]);
  const [categories, setCategories] = React.useState<MunicipalCategoryRow[]>([]);
  const [hotspots, setHotspots] = React.useState<MunicipalHotspotRow[]>([]);
  const [insights, setInsights] = React.useState<MunicipalInsightItem[]>([]);
  const [programs, setPrograms] = React.useState<GovernmentProgramItem[]>([]);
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

        const [overviewRes, insightsRes, trendsRes, categoriesRes, hotspotsRes, programsRes] =
          await Promise.all([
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
            perms.showHotspotsAndTrends
              ? getGovernmentHotspots(range)
                  .then((r) => r.hotspots)
                  .catch(() => [] as MunicipalHotspotRow[])
              : Promise.resolve([] as MunicipalHotspotRow[]),
            getGovernmentPrograms()
              .then((r) => r.programs)
              .catch(() => [] as GovernmentProgramItem[]),
          ]);

        if (requestId !== requestCounterRef.current) return;
        setOverview(overviewRes);
        setInsights(insightsRes);
        setTrends(trendsRes);
        setCategories(categoriesRes);
        setHotspots(hotspotsRes);
        setPrograms(programsRes);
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

  const formatCategoryName = useMaterialName();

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

  const donutData = React.useMemo(() => {
    if (categories.length === 0) return [];
    return categories.slice(0, 6).map((c, idx) => ({
      name: formatCategoryName(c.category),
      category: c.category,
      value: Math.max(0.1, c.totalWeightKg),
      rawKg: c.totalWeightKg,
      sharePercent: c.sharePercent,
      color: DONUT_COLORS[c.category] ?? FALLBACK_DONUT_PALETTE[idx % FALLBACK_DONUT_PALETTE.length],
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, intlLocale]);

  const totalCategoryWeightKg = React.useMemo(
    () => Math.round(categories.reduce((s, c) => s + c.totalWeightKg, 0) * 10) / 10,
    [categories],
  );

  const totalProgramCollectedKg = React.useMemo(
    () =>
      overview?.programCollectedKg !== undefined
        ? overview.programCollectedKg
        : Math.round(programs.reduce((s, p) => s + p.collectedWeightKg, 0) * 10) / 10,
    [overview, programs],
  );

  const totalVerifiedTransfersKg = React.useMemo(
    () =>
      overview?.totalVerifiedTransfersKg ??
      Math.round(((overview?.acceptedHandoversKg ?? 0) + (overview?.dealerTransfersAcceptedKg ?? 0)) * 10) / 10,
    [overview],
  );

  const totalVerifiedTransfersCount = React.useMemo(
    () =>
      overview?.totalVerifiedTransfersCount ??
      (overview?.acceptedHandoversCount ?? 0) + (overview?.dealerTransfersAcceptedCount ?? 0),
    [overview],
  );

  const recentTransfers = overview?.recentTransfers ?? [];

  const kg = (v: number) => t("units.kgValue", { value: nf1.format(v) });
  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const viewAllLink = "inline-flex shrink-0 items-center gap-1 text-body-sm font-semibold text-[#147D64] hover:underline";
  const pillGroup = "inline-flex max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );
  const programStatus = (s: string) =>
    s === "COMPLETED"
      ? { text: L("সম্পন্ন", "Completed"), cls: "bg-neutral-100 text-neutral-600" }
      : s === "ONGOING"
        ? { text: L("চলমান", "Ongoing"), cls: "bg-[#EAF7F0] text-[#147D64]" }
        : { text: L("আসন্ন", "Upcoming"), cls: "bg-info-50 text-info-700" };

  return (
    <div className="space-y-6">
      {/* Header: where, what, and the time range */}
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            {cityCorporation && (
              <p className="mb-1 inline-flex items-center gap-1.5 text-caption font-semibold text-[#147D64]">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t(`cityBadges.${cityCorporation}` as Parameters<typeof t>[0])}
              </p>
            )}
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className={pillGroup} role="group" aria-label={t("ranges.label")}>
              {RANGES.map((item) => (
                <button key={item} type="button" aria-pressed={range === item} onClick={() => updateUrlParams({ range: item })} className={pillBtn(range === item)}>
                  {t(`ranges.${item}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadData({ silent: true })}
              disabled={isRefreshing || isLoading}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", (isRefreshing || isLoading) && "animate-spin")} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[40px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !permissions ? (
        <DashboardSkeleton />
      ) : permissions ? (
        <div className="space-y-6">
          {!permissions.showOverviewSummary || !overview ? (
            <section className={cn(sectionCard, "flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
              <div className="flex items-start gap-3">
                <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden="true" />
                <div>
                  <h2 className={portalType.sectionTitle}>{t("pausedOverview.title")}</h2>
                  <p className={portalType.sectionIntro}>{t("pausedOverview.description")}</p>
                </div>
              </div>
              <Link href="/government/settings" className="inline-flex min-h-[36px] shrink-0 items-center gap-2 self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 sm:self-auto">
                <Settings className="h-4 w-4" aria-hidden="true" />
                {t("pausedOverview.settingsLink")}
              </Link>
            </section>
          ) : (
            <>
              {/* Headline numbers: one plain strip, each opening its page */}
              <section aria-label={L("মূল হিসাব", "Key numbers")} className={cn(sectionCard, "grid grid-cols-2 overflow-hidden lg:grid-cols-5")}>
                {[
                  {
                    key: "waste",
                    href: "/government/categories",
                    label: t("kpis.waste.title"),
                    value: overview.totalWasteRecoveredKg !== undefined ? kg(overview.totalWasteRecoveredKg) : nf.format(overview.completedPickups),
                    sub: t("kpis.waste.sub", { avgKg: nf1.format(overview.avgWeightPerPickupKg ?? 0) }),
                  },
                  {
                    key: "pickups",
                    href: "/government/categories",
                    label: t("kpis.pickups.title"),
                    value: nf.format(overview.completedPickups),
                    sub: L(
                      `${nf.format(overview.totalPickupsRequested)}টি অনুরোধের ${nf1.format(overview.completionRatePercent)}%`,
                      `${nf1.format(overview.completionRatePercent)}% of ${nf.format(overview.totalPickupsRequested)} requests`,
                    ),
                  },
                  {
                    key: "areas",
                    href: "/government/hotspots",
                    label: L("সক্রিয় এলাকা", "Active areas"),
                    value: nf.format(overview.activeAreasCount || hotspots.length || 0),
                    sub: L(`${nf.format(overview.participatingHouseholds)}টি পরিবার`, `${nf.format(overview.participatingHouseholds)} households`),
                  },
                  {
                    key: "transfers",
                    href: "/government/handovers",
                    label: L("যাচাইকৃত হস্তান্তর", "Verified transfers"),
                    value: kg(totalVerifiedTransfersKg),
                    sub: L(`${nf.format(totalVerifiedTransfersCount)}টি যাচাই করা`, `${nf.format(totalVerifiedTransfersCount)} verified`),
                  },
                  {
                    key: "programs",
                    href: "/government/programs",
                    label: L("কার্যক্রমে সংগৃহীত", "Program collection"),
                    value: kg(totalProgramCollectedKg),
                    sub: L(
                      `${nf.format(overview.activeProgramsCount ?? programs.filter((p) => p.status === "ONGOING").length)}টি চলমান কার্যক্রম`,
                      `${nf.format(overview.activeProgramsCount ?? programs.filter((p) => p.status === "ONGOING").length)} active programs`,
                    ),
                  },
                ].map((k, i) => (
                  <Link
                    key={k.key}
                    href={k.href}
                    className={cn(
                      "group block px-5 py-5 transition-colors hover:bg-[#F8FCFA] sm:px-6",
                      "border-neutral-100",
                      i % 2 === 0 && "border-r lg:border-r",
                      i < 4 && "border-b lg:border-b-0",
                      i % 2 === 1 && i < 4 && "lg:border-r",
                      i === 4 && "col-span-2 lg:col-span-1",
                    )}
                  >
                    <p className="truncate text-caption font-medium text-neutral-500 group-hover:text-[#147D64]">{k.label}</p>
                    <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
                    <p className="mt-0.5 truncate text-caption font-semibold text-[#147D64]">{k.sub}</p>
                  </Link>
                ))}
              </section>

              {/* Where the collected scrap went: the three pathways side by side */}
              <section className={sectionCard}>
                <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                  <h2 className={portalType.sectionTitle}>{L("মাল কোথায় গেল", "Where the scrap went")}</h2>
                  <p className={portalType.sectionIntro}>{L("যাচাই করা হস্তান্তর, পথ অনুযায়ী", "Verified transfers by pathway")}</p>
                </div>
                <div className="mt-3 grid grid-cols-1 divide-y divide-neutral-100 border-t border-neutral-100 md:grid-cols-3 md:divide-x md:divide-y-0">
                  {[
                    {
                      key: "recyclers",
                      icon: Factory,
                      label: L("রিসাইক্লারের কাছে বিক্রি", "Sold to recyclers"),
                      tag: L("পথ ক", "Pathway A"),
                      value: kg(overview.verifiedRecycledKg ?? 0),
                      sub: L(`${nf.format(overview.approvedRecyclersCount ?? 0)} জন অনুমোদিত রিসাইক্লার · প্রক্রিয়াকরণ নিশ্চিত নয়`, `${nf.format(overview.approvedRecyclersCount ?? 0)} approved recyclers · processing not confirmed`),
                    },
                    {
                      key: "dealers",
                      icon: Truck,
                      label: L("ভাঙারি ডিলারের কাছে বিক্রি", "Sold to scrap dealers"),
                      tag: L("পথ ক", "Pathway A"),
                      value: kg(overview.aggregatedTradedKg ?? 0),
                      sub: L(`${nf.format(overview.approvedScrapDealersCount ?? 0)} জন ডিলার · রিসাইক্লিংয়ের আগের ধাপ`, `${nf.format(overview.approvedScrapDealersCount ?? 0)} dealers · before recycling`),
                    },
                    {
                      key: "city",
                      icon: Building2,
                      label: L("সিটি কর্পোরেশনে হস্তান্তর", "Handed to the city"),
                      tag: L("পথ খ", "Pathway B"),
                      value: kg(overview.acceptedHandoversKg ?? 0),
                      sub: L(
                        `${nf.format(overview.pendingHandoversCount ?? 0)}টি অপেক্ষমাণ (${nf1.format(overview.pendingHandoversKg ?? 0)} কেজি)`,
                        `${nf.format(overview.pendingHandoversCount ?? 0)} pending (${nf1.format(overview.pendingHandoversKg ?? 0)} kg)`,
                      ),
                    },
                  ].map((p) => (
                    <div key={p.key} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4FBF7] text-[#147D64]">
                        <p.icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-body-sm font-semibold text-neutral-900">
                          {p.label}
                          <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-500">{p.tag}</span>
                        </p>
                        <p className="mt-0.5 text-body font-bold tabular-nums text-neutral-900">{p.value}</p>
                        <p className="text-caption text-neutral-500">{p.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* Trend + material mix */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {permissions.showHotspotsAndTrends && (
              <section className={cn(sectionCard, "flex flex-col xl:col-span-8")}>
                <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                  <div className="min-w-0">
                    <h2 className={portalType.sectionTitle}>{t("chart.title")}</h2>
                    <p className={portalType.sectionIntro}>{L("প্রতিদিন উদ্ধার হওয়া মাল ও সম্পন্ন পিকআপ", "Material recovered and pickups completed each day")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className={pillGroup}>
                      {TREND_WINDOWS.map((win) => (
                        <button key={win} type="button" aria-pressed={trendDays === win} onClick={() => updateUrlParams({ trendDays: String(win) })} className={pillBtn(trendDays === win)}>
                          {t("chart.windowLabel", { days: nf.format(win) })}
                        </button>
                      ))}
                    </div>
                    {canPlotWeight && (
                      <div className={pillGroup}>
                        <button type="button" aria-pressed={activeTrendMetric === "weight"} onClick={() => setTrendMetric("weight")} className={pillBtn(activeTrendMetric === "weight")}>
                          {L("ওজন", "Weight")}
                        </button>
                        <button type="button" aria-pressed={activeTrendMetric === "pickups"} onClick={() => setTrendMetric("pickups")} className={pillBtn(activeTrendMetric === "pickups")}>
                          {L("পিকআপ", "Pickups")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="h-[260px] px-3 pb-4 pt-4 sm:px-4">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="govTrendFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#147D64" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F0EC" />
                        <XAxis dataKey="date" tickFormatter={formatTrendAxisDate} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} dy={8} minTickGap={16} />
                        <YAxis
                          tickFormatter={(val: number) => (activeTrendMetric === "weight" ? nf1.format(val) : nf.format(val))}
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={activeTrendMetric === "weight"}
                        />
                        <RechartsTooltip
                          contentStyle={{ borderRadius: "12px", border: "1px solid #D4ECE0", fontSize: "13px" }}
                          formatter={(value: unknown) => [
                            activeTrendMetric === "pickups" ? nf.format(Number(value ?? 0)) : kg(Number(value ?? 0)),
                            activeTrendMetric === "pickups" ? L("পিকআপ", "Pickups") : L("ওজন", "Weight"),
                          ]}
                          labelFormatter={formatTrendTooltipDate}
                        />
                        <Area type="monotone" dataKey="metricValue" stroke="#147D64" strokeWidth={2} fillOpacity={1} fill="url(#govTrendFill)" dot={false} activeDot={{ r: 4, fill: "#147D64", stroke: "#FFFFFF", strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-body-sm text-neutral-500">{t("chart.noData")}</div>
                  )}
                </div>
              </section>
            )}

            <section className={cn(sectionCard, permissions.showHotspotsAndTrends ? "xl:col-span-4" : "xl:col-span-12")}>
              <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{L("মাল অনুযায়ী", "By material")}</h2>
                  <p className={portalType.sectionIntro}>{L(`মোট ${nf1.format(totalCategoryWeightKg)} কেজি`, `${nf1.format(totalCategoryWeightKg)} kg in total`)}</p>
                </div>
                <Link href="/government/categories" className={viewAllLink}>
                  {L("সব দেখুন", "View all")}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {donutData.length > 0 ? (
                <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
                  {donutData.map((item) => (
                    <li key={item.category} className="py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <MaterialCategorySticker category={item.category} className="h-6 w-7 shrink-0" />
                          <span className="truncate text-body-sm font-medium text-neutral-800">{item.name}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="text-body-sm font-bold tabular-nums text-neutral-900">{nf1.format(item.sharePercent)}%</span>
                          <span className="ml-1.5 text-caption tabular-nums text-neutral-500">{kg(item.rawKg)}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(3, item.sharePercent)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">
                  {L("এই সময়ে মাল অনুযায়ী কোনো যাচাই করা হিসাব নেই।", "No verified material breakdown in this period yet.")}
                </p>
              )}
            </section>
          </div>

          {/* Areas + programs */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className={cn(sectionCard, "flex flex-col xl:col-span-5")}>
              <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{L("সবচেয়ে সক্রিয় এলাকা", "Most active areas")}</h2>
                  <p className={portalType.sectionIntro}>{L("সম্পন্ন পিকআপ ও উদ্ধার হওয়া ওজন", "Completed pickups and weight recovered")}</p>
                </div>
                <Link href="/government/hotspots" className={viewAllLink}>
                  {L("ম্যাপ", "Map")}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {hotspots.length > 0 ? (
                <ol className="mt-2 divide-y divide-neutral-100 px-5 sm:px-6">
                  {hotspots.slice(0, 5).map((spot, idx) => (
                    <li key={spot.area} className="flex items-center gap-3 py-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4FBF7] text-caption font-bold text-[#147D64]">{nf.format(idx + 1)}</span>
                      <span className="min-w-0 flex-1 truncate text-body-sm font-medium text-neutral-900">{spot.area}</span>
                      <span className="shrink-0 text-right">
                        <span className="block text-body-sm font-bold tabular-nums text-neutral-900">{spot.recoveredKg !== null ? kg(spot.recoveredKg) : "–"}</span>
                        <span className="block text-caption tabular-nums text-neutral-500">{L(`${nf.format(spot.completedRequests)}টি পিকআপ`, `${nf.format(spot.completedRequests)} pickups`)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="px-5 pt-3 text-body-sm text-neutral-500 sm:px-6">
                  {L("ওয়ার্ডগুলোতে পিকআপ শেষ হলে এলাকাগুলো এখানে দেখাবে।", "Areas show here as pickups complete across wards.")}
                </p>
              )}
              {insights.length > 0 && (
                <p className="mx-5 mb-5 mt-auto flex items-start gap-2 border-t border-neutral-100 pt-3 text-caption text-neutral-600 sm:mx-6">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#147D64]" aria-hidden="true" />
                  {formatInsightText(insights[0])}
                </p>
              )}
              {insights.length === 0 && <div className="h-3" />}
            </section>

            <section className={cn(sectionCard, "xl:col-span-7")}>
              <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{L("সংগ্রহ কার্যক্রম", "Collection programs")}</h2>
                  <p className={portalType.sectionIntro}>{L("কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ অনুযায়ী", "Under the Solid Waste Management Rules 2021")}</p>
                </div>
                <Link href="/government/programs" className={viewAllLink}>
                  {L("সব দেখুন", "View all")}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {programs.length > 0 ? (
                <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
                  {programs.slice(0, 3).map((prog) => {
                    const pct = Math.min(100, Math.round((prog.collectedWeightKg / Math.max(1, prog.targetWeightKg)) * 100));
                    const startStr = new Date(prog.startDate).toLocaleDateString(intlLocale, { month: "short", day: "numeric" });
                    const endStr = new Date(prog.endDate).toLocaleDateString(intlLocale, { month: "short", day: "numeric", year: "numeric" });
                    const st = programStatus(prog.status);
                    return (
                      <li key={prog.id} className="py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-body-sm font-semibold text-neutral-900">{prog.title}</p>
                            <p className="truncate text-caption text-neutral-500">
                              {prog.agency} · {prog.targetArea} · {startStr} – {endStr}
                            </p>
                          </div>
                          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-caption font-semibold", st.cls)}>{st.text}</span>
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
                            <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(3, pct)}%` }} />
                          </div>
                          <span className="shrink-0 text-caption tabular-nums text-neutral-600">
                            {L(
                              `${nf1.format(prog.collectedWeightKg)} / ${nf1.format(prog.targetWeightKg)} কেজি · ${nf.format(pct)}%`,
                              `${nf1.format(prog.collectedWeightKg)} / ${nf1.format(prog.targetWeightKg)} kg · ${nf.format(pct)}%`,
                            )}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("এখনো কোনো সংগ্রহ কার্যক্রম নিবন্ধিত হয়নি।", "No collection programs registered yet.")}</p>
              )}
            </section>
          </div>

          {/* Recent transfers */}
          {permissions.showHandovers && (
            <section className={cn(sectionCard, "overflow-hidden")}>
              <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 className={portalType.sectionTitle}>{L("সাম্প্রতিক হস্তান্তর", "Recent transfers")}</h2>
                  <p className={portalType.sectionIntro}>{L("ডিলার, রিসাইক্লার ও সিটি কর্পোরেশনের কাছে যাচাই করা হস্তান্তর", "Verified transfers to dealers, recyclers and the city")}</p>
                </div>
                <Link href="/government/handovers" className={viewAllLink}>
                  {L("সব দেখুন", "View all")}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              {recentTransfers.length > 0 ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-body-sm">
                    <thead>
                      <tr className="border-y border-neutral-100 bg-neutral-50 text-caption font-semibold text-neutral-500">
                        <th className="px-5 py-2 sm:px-6">{L("কালেক্টর", "Collector")}</th>
                        <th className="px-3 py-2">{L("গ্রহণকারী", "Received by")}</th>
                        <th className="px-3 py-2">{L("মাল", "Material")}</th>
                        <th className="px-3 py-2 text-right">{L("ওজন", "Weight")}</th>
                        <th className="px-3 py-2">{L("তারিখ", "Date")}</th>
                        <th className="px-5 py-2 text-right sm:px-6">{L("অবস্থা", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {recentTransfers.slice(0, 5).map((tr) => {
                        const dateFormatted = new Date(tr.reviewedAt ?? tr.createdAt).toLocaleDateString(intlLocale, { month: "short", day: "numeric", year: "numeric" });
                        const stage =
                          tr.processingStage === "SOLD_TO_RECYCLER"
                            ? L("রিসাইক্লার", "Recycler")
                            : tr.processingStage === "GOVERNMENT_COLLECTION"
                              ? L("সিটি কর্পোরেশন", "City")
                              : L("ডিলার", "Dealer");
                        const status =
                          tr.status === "ACCEPTED"
                            ? { text: L("যাচাইকৃত", "Verified"), cls: "bg-[#EAF7F0] text-[#147D64]" }
                            : tr.status === "REJECTED"
                              ? { text: L("বাতিল", "Rejected"), cls: "bg-error-50 text-error-700" }
                              : { text: L("অপেক্ষমাণ", "Pending"), cls: "bg-warning-50 text-warning-700" };
                        return (
                          <tr key={`${tr.pathway}-${tr.id}`}>
                            <td className="px-5 py-2.5 sm:px-6">
                              <p className="font-medium text-neutral-900">{tr.collectorName ?? L("কালেক্টর", "Collector")}</p>
                              <p className="text-caption text-neutral-500">{[tr.code, tr.collectorArea].filter(Boolean).join(" · ")}</p>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="text-neutral-800">{tr.receivingFacility}</p>
                              <p className="text-caption text-neutral-500">{stage}</p>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 text-neutral-800">
                                <MaterialCategorySticker category={tr.primaryMaterial} className="h-5 w-6 shrink-0" />
                                {formatCategoryName(tr.primaryMaterial)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-neutral-900">{kg(tr.totalWeightKg)}</td>
                            <td className="px-3 py-2.5 text-caption text-neutral-500">{dateFormatted}</td>
                            <td className="px-5 py-2.5 text-right sm:px-6">
                              <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", status.cls)}>{status.text}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">
                  {L("এই এলাকায় এখনো কোনো হস্তান্তর রেকর্ড হয়নি।", "No transfers recorded in this area yet.")}
                </p>
              )}
              {recentTransfers.length > 0 && <div className="h-2" />}
            </section>
          )}

          {/* SDG alignment: plain rows, verified numbers only (hidden when the overview is not shared, so it never shows made-up zeros) */}
          {permissions.showOverviewSummary && overview && (
          <section className={sectionCard}>
            <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className={portalType.sectionTitle}>{L("টেকসই উন্নয়ন লক্ষ্যের সাথে মিল", "SDG alignment")}</h2>
                <p className={portalType.sectionIntro}>{L("জাতিসংঘের লক্ষ্য ও কঠিন বর্জ্য বিধিমালা ২০২১", "UN goals and the Solid Waste Rules 2021")}</p>
              </div>
              <Link href="/government/reports" className={viewAllLink}>
                {L("রিপোর্ট", "Reports")}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-3 grid grid-cols-1 divide-y divide-neutral-100 border-t border-neutral-100 md:grid-cols-3 md:divide-x md:divide-y-0">
              {[
                {
                  code: L("এসডিজি ৮", "SDG 8"),
                  color: "#A21942",
                  title: L("শোভন কাজ", "Decent work"),
                  metric: L(`${nf.format(overview?.approvedCollectors ?? 0)} জন কালেক্টর`, `${nf.format(overview?.approvedCollectors ?? 0)} collectors`),
                  desc: L("যাচাই করা কালেক্টরদের আনুষ্ঠানিক কাজ", "Verified collectors with formal work"),
                },
                {
                  code: L("এসডিজি ১১", "SDG 11"),
                  color: "#D97706",
                  title: L("টেকসই শহর", "Sustainable cities"),
                  metric: kg(overview?.totalWasteRecoveredKg ?? 0),
                  desc: L(`${nf.format(overview?.completedPickups ?? 0)}টি যাচাই করা পিকআপে সংগৃহীত`, `Collected in ${nf.format(overview?.completedPickups ?? 0)} verified pickups`),
                },
                {
                  code: L("এসডিজি ১২", "SDG 12"),
                  color: "#B45309",
                  title: L("দায়িত্বশীল ভোগ", "Responsible consumption"),
                  metric: kg(totalVerifiedTransfersKg),
                  desc: L("বাছাই করা মাল রিসাইক্লার ও সংগ্রহকেন্দ্রে পাঠানো", "Sorted scrap sent to recyclers and collection points"),
                },
              ].map((sdg) => (
                <li key={sdg.code} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                  <span className="mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ backgroundColor: sdg.color }}>
                    {sdg.code}
                  </span>
                  <div className="min-w-0">
                    <p className="text-body-sm font-semibold text-neutral-900">{sdg.title}</p>
                    <p className="text-body font-bold tabular-nums text-neutral-900">{sdg.metric}</p>
                    <p className="text-caption text-neutral-500">{sdg.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          )}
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
