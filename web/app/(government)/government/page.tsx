"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  Award,
  Building2,
  CheckCircle2,
  Factory,
  FileText,
  FolderKanban,
  Leaf,
  Map,
  MapPin,
  PieChart as PieChartIcon,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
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
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AuthApiError } from "@/lib/api/auth";
import {
  BangladeshMapArtwork,
  MaterialCategorySticker,
  RecyclingHeroArtwork,
} from "@/components/illustrations/EcoIllustrations";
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
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";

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

function PastelKpiCard({
  title,
  value,
  subValue,
  icon: Icon,
  gradientClassName,
  iconClassName,
  href,
}: {
  title: string;
  value: string;
  subValue: string;
  icon: LucideIcon;
  gradientClassName: string;
  iconClassName: string;
  href?: string;
}) {
  const inner = (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)] transition-all hover:shadow-md flex flex-col justify-between gap-3 h-full",
        gradientClassName,
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm", iconClassName)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-neutral-600 leading-snug">{title}</p>
          <p className="text-[22px] font-extrabold font-data tabular-nums text-neutral-900 mt-1 leading-none">
            {value}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 text-[11px] font-medium text-neutral-600">
        <span className="truncate">{subValue}</span>
        {href && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden="true" />}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full focus:outline-none focus-visible:shadow-focus rounded-2xl">
        {inner}
      </Link>
    );
  }
  return inner;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-[132px] rounded-2xl border border-neutral-200 bg-white p-5" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="xl:col-span-5 h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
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

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800">
                <ShieldCheck className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
                {L("অনুমোদিত সিটি কর্পোরেশন ও পরিবেশ পোর্টাল", "Authorized Municipal & Environmental Portal")}
              </span>
              {cityCorporation && (
                <StatusPill tone="info">
                  <Building2 className="h-4 w-4 mr-1" aria-hidden="true" />
                  {t(`cityBadges.${cityCorporation}` as Parameters<typeof t>[0])}
                </StatusPill>
              )}
            </div>
            <h1 className="text-h2 font-bold text-neutral-900 mt-2">{t("title")}</h1>
            <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex flex-wrap rounded-xl border border-[#C5E3D4] bg-white/90 p-1"
              role="group"
              aria-label={t("ranges.label")}
            >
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
                      : "text-neutral-700 hover:bg-neutral-50",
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
              className="min-h-[44px] bg-white gap-2"
            >
              <RefreshCw className={cn("h-4 w-4", (isRefreshing || isLoading) && "animate-spin")} aria-hidden="true" />
              <span>{t("refresh")}</span>
            </Button>
            <div className="hidden xl:block w-[150px] shrink-0">
              <RecyclingHeroArtwork className="h-[78px] w-full" />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[44px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !permissions ? (
        <DashboardSkeleton />
      ) : permissions ? (
        <div className="space-y-6">
          {/* Overview Paused Banner vs 5 Pastel-Gradient Top KPI Cards (matches sample-ui/Dashboard-3.png) */}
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
              {/* 5 Top KPI Cards matching sample-ui/Circuvo Environmental Analytics Dashboard-3.png */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <PastelKpiCard
                  title={t("kpis.waste.title")}
                  value={
                    overview.totalWasteRecoveredKg !== undefined
                      ? t("units.kgValue", { value: nf1.format(overview.totalWasteRecoveredKg) })
                      : nf.format(overview.completedPickups)
                  }
                  subValue={
                    overview.co2AvoidedKg !== undefined
                      ? L(`~${nf1.format(overview.co2AvoidedKg)} কেজি CO₂ কম নিঃসরণ`, `~${nf1.format(overview.co2AvoidedKg)} ${L("কেজি", "kg")} CO₂ avoided`)
                      : t("kpis.waste.sub", { avgKg: nf1.format(overview.avgWeightPerPickupKg ?? 0) })
                  }
                  icon={Scale}
                  gradientClassName="border-[#CDEADF] bg-gradient-to-br from-[#EAF8F2] via-[#FFFFFF] to-[#F2FAF6]"
                  iconClassName="bg-[#147D64] text-white"
                  href="/government/categories"
                />

                <PastelKpiCard
                  title={t("kpis.pickups.title")}
                  value={nf.format(overview.completedPickups)}
                  subValue={t("kpis.pickups.sub", {
                    rate: nf1.format(overview.completionRatePercent),
                    requested: nf.format(overview.totalPickupsRequested),
                    inFlight: nf.format(overview.inFlightPickups),
                  })}
                  icon={CheckCircle2}
                  gradientClassName="border-[#D4E4FA] bg-gradient-to-br from-[#EDF5FF] via-[#FFFFFF] to-[#F5F9FF]"
                  iconClassName="bg-[#2563EB] text-white"
                />

                <PastelKpiCard
                  title={L("সক্রিয় এলাকা", "Active Participating Areas")}
                  value={nf.format(overview.activeAreasCount || hotspots.length || 1)}
                  subValue={`${nf.format(overview.participatingHouseholds)} households · ${nf.format(overview.approvedCollectors ?? 0)} collectors`}
                  icon={MapPin}
                  gradientClassName="border-[#D5ECD8] bg-gradient-to-br from-[#EEF9F0] via-[#FFFFFF] to-[#F6FCF7]"
                  iconClassName="bg-[#16A34A] text-white"
                  href="/government/hotspots"
                />

                <PastelKpiCard
                  title={L("যাচাইকৃত মাল হস্তান্তর", "Verified Material Transfers")}
                  value={t("units.kgValue", { value: nf1.format(totalVerifiedTransfersKg) })}
                  subValue={`${nf.format(totalVerifiedTransfersCount)} verified (Pathway A + B)`}
                  icon={Archive}
                  gradientClassName="border-[#CBE8EE] bg-gradient-to-br from-[#EBF8FA] via-[#FFFFFF] to-[#F4FCFD]"
                  iconClassName="bg-[#0891B2] text-white"
                  href="/government/handovers"
                />

                <PastelKpiCard
                  title={L("সরকারি কার্যক্রমে সংগৃহীত", "Government Program Volume")}
                  value={t("units.kgValue", { value: nf1.format(totalProgramCollectedKg) })}
                  subValue={`${nf.format(overview.activeProgramsCount ?? programs.filter((p) => p.status === "ONGOING").length)} active drives · ${nf.format(overview.authorizedFacilitiesCount ?? 0)} facilities`}
                  icon={FolderKanban}
                  gradientClassName="border-[#E2D6FA] bg-gradient-to-br from-[#F3EEFF] via-[#FFFFFF] to-[#FAF8FF]"
                  iconClassName="bg-[#7C3AED] text-white"
                  href="/government/programs"
                />
              </section>

              {/* Secondary Strip: Pathway A (Commercial Recycling vs Trading) & Pathway B (Municipal Handover) Traceability */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-[#D4ECE0] bg-gradient-to-r from-[#F4FAF7] to-white p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-800">
                      <Factory className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary-800">
                        {L("পথ ক · যাচাইকৃত রিসাইক্লিং", "Pathway A · Verified Recycling")}
                      </p>
                      <p className="text-body-sm font-semibold text-neutral-800">
                        {L("সনদপ্রাপ্ত রিসাইক্লারের কাছে হস্তান্তর", "Transferred to Certified Recyclers")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-data text-h4 font-extrabold text-primary-800">
                      {nf1.format(overview.verifiedRecycledKg ?? 0)} ${L("কেজি", "kg")}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {nf.format(overview.approvedRecyclersCount ?? 0)} approved recyclers
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE6F5] bg-gradient-to-r from-[#F5F9FF] to-white p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-50 text-info-700">
                      <Truck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-info-700">
                        {L("পথ ক · পাইকারি ও বেচাকেনা", "Pathway A · Aggregated & Traded")}
                      </p>
                      <p className="text-body-sm font-semibold text-neutral-800">
                        {L("স্থানীয় ভাঙারি ডিলারের কাছে বিক্রি", "Sold to Local Scrap Dealers")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-data text-h4 font-extrabold text-neutral-900">
                      {nf1.format(overview.aggregatedTradedKg ?? 0)} ${L("কেজি", "kg")}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {nf.format(overview.approvedScrapDealersCount ?? 0)} scrap dealers (pre-recycling)
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#FCE3C0] bg-gradient-to-r from-[#FFFDF7] to-white p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-warning-700">
                        {L("পথ খ · সিটি কর্পোরেশনে হস্তান্তর", "Pathway B · Municipal Handover")}
                      </p>
                      <p className="text-body-sm font-semibold text-neutral-800">
                        {L("অনুমোদিত সংগ্রহকেন্দ্র", "Authorized Collection Points")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-data text-h4 font-extrabold text-neutral-900">
                      {nf1.format(overview.acceptedHandoversKg ?? 0)} ${L("কেজি", "kg")}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {nf.format(overview.pendingHandoversCount ?? 0)} pending ({nf1.format(overview.pendingHandoversKg ?? 0)} kg)
                    </p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Row 2: Collection Trend Area Chart (Left 7 cols) + Material Breakdown Donut Chart (Right 5 cols) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {permissions.showHotspotsAndTrends && (
              <div className="xl:col-span-7 rounded-2xl border border-[#DFECE5] bg-white overflow-hidden shadow-sm flex flex-col">
                <div className="border-b border-neutral-100 bg-[#F8FCFA] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary-700" aria-hidden="true" />
                    <div>
                      <h2 className="text-h4 font-semibold text-neutral-900">{t("chart.title")}</h2>
                      <p className="text-caption text-neutral-500">
                        {L("সময়ের সাথে উদ্ধার হওয়া মাল ও সম্পন্ন লেনদেন", "Recorded material recovery & completed transactions over time")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                      {TREND_WINDOWS.map((win) => (
                        <button
                          key={win}
                          type="button"
                          onClick={() => updateUrlParams({ trendDays: String(win) })}
                          className={cn(
                            "min-h-[32px] rounded-lg px-2.5 text-caption font-semibold transition-colors",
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
                          onClick={() => setTrendMetric("weight")}
                          className={cn(
                            "min-h-[32px] rounded-lg px-2.5 text-caption font-semibold transition-colors",
                            activeTrendMetric === "weight"
                              ? "bg-neutral-900 text-white"
                              : "text-neutral-700 hover:bg-neutral-50",
                          )}
                        >
                          {t("chart.legendWeight")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrendMetric("pickups")}
                          className={cn(
                            "min-h-[32px] rounded-lg px-2.5 text-caption font-semibold transition-colors",
                            activeTrendMetric === "pickups"
                              ? "bg-neutral-900 text-white"
                              : "text-neutral-700 hover:bg-neutral-50",
                          )}
                        >
                          {t("chart.legendPickups")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-5 h-[290px]">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="govTrendFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#147D64" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F0EC" />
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
                            border: "1px solid #D4ECE0",
                            boxShadow: "0 4px 12px rgba(20,125,100,0.08)",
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
                          stroke="#147D64"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#govTrendFill)"
                          dot={{ r: 3, fill: "#147D64", strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: "#147D64", stroke: "#FFFFFF", strokeWidth: 2 }}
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

            {/* Material Breakdown Donut Chart (matches sample-ui/Circuvo Environmental Analytics Dashboard-3.png) */}
            <div
              className={cn(
                "rounded-2xl border border-[#DFECE5] bg-white overflow-hidden shadow-sm flex flex-col",
                permissions.showHotspotsAndTrends ? "xl:col-span-5" : "xl:col-span-12",
              )}
            >
              <div className="border-b border-neutral-100 bg-[#F8FCFA] px-5 py-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-5 w-5 text-primary-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("topCategories.title")}</h2>
                    <p className="text-caption text-neutral-500">{L("যাচাইকৃত ভাঙারির ধরন অনুযায়ী ভাগ", "Composition by verified scrap category")}</p>
                  </div>
                </div>
                <Link
                  href="/government/categories"
                  className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:underline"
                >
                  <span>{t("topCategories.viewAll")}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="p-5 flex-1 flex flex-col sm:flex-row items-center gap-6">
                {donutData.length > 0 ? (
                  <>
                    <div className="relative h-[210px] w-[210px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={donutData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={62}
                            outerRadius={92}
                            paddingAngle={3}
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          >
                            {donutData.map((entry) => (
                              <Cell key={entry.category} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            formatter={(val: unknown, _name: unknown, item: { payload?: { rawKg?: number; sharePercent?: number; name?: string } }) => [
                              `${nf1.format(item?.payload?.rawKg ?? Number(val ?? 0))} ${L("কেজি", "kg")} (${nf1.format(item?.payload?.sharePercent ?? 0)}%)`,
                              item?.payload?.name ?? "",
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          {L("মোট", "Total")}
                        </span>
                        <span className="font-data text-[20px] font-extrabold text-neutral-900 leading-tight">
                          {nf1.format(totalCategoryWeightKg)}
                        </span>
                        <span className="text-[11px] font-semibold text-primary-700">{L("কেজি", "kg")}</span>
                      </div>
                    </div>

                    <div className="w-full flex-1 space-y-2.5">
                      {donutData.map((item) => (
                        <div key={item.category} className="flex items-center justify-between gap-2 text-body-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: item.color }}
                              aria-hidden="true"
                            />
                            <MaterialCategorySticker category={item.category} className="h-6 w-7" />
                            <span className="font-semibold text-neutral-800 truncate">{item.name}</span>
                          </div>
                          <div className="text-right font-data tabular-nums shrink-0">
                            <span className="font-bold text-neutral-900">{nf1.format(item.sharePercent)}%</span>
                            <span className="text-caption text-neutral-500 ml-1.5">
                              ({nf1.format(item.rawKg)} kg)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="w-full py-12 text-center text-body-sm text-neutral-500">
                    {L("এই সময়ে ধরনভিত্তিক কোনো যাচাইকৃত হিসাব নেই।", "No verified category breakdown recorded in this period yet.")}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Row 3: Geographic Monitoring / Top Participating Areas (Left 5 cols) + Authorized Collection Programs (Right 7 cols) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Geographic Monitoring & Top Participating Areas */}
            <div className="xl:col-span-5 rounded-2xl border border-[#DFECE5] bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-100 bg-[#F8FCFA] px-5 py-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Map className="h-5 w-5 text-primary-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">{L("এলাকাভিত্তিক পর্যবেক্ষণ", "Geographic Monitoring")}</h2>
                    <p className="text-caption text-neutral-500">{L("সবচেয়ে সক্রিয় এলাকা ও ওয়ার্ডভিত্তিক উদ্ধার", "Top participating areas & ward recovery")}</p>
                  </div>
                </div>
                <Link
                  href="/government/hotspots"
                  className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:underline"
                >
                  <span>{L("পুরো ম্যাপ", "Full Map")}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  {/* Illustrated Bangladesh Choropleth Map matching sample-ui/Dashboard-3.png */}
                  <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-[#F4FAF7] to-[#EBF7F1] p-3 border border-[#DFECE5]">
                    <BangladeshMapArtwork />
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[10px] font-semibold text-neutral-600">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#A7F3D0]" /> &lt;50 kg
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#4ADE80]" /> 50–150
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" /> 150–300
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[#0F6E52]" /> &gt;300 kg
                      </span>
                    </div>
                  </div>

                  {/* Top Participating Areas Table */}
                  <div className="sm:col-span-7">
                    {hotspots.length > 0 ? (
                      <div className="overflow-x-auto rounded-2xl border border-[#E4EFE9] bg-[#FBFDFC] p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-2">
                          {L("সবচেয়ে সক্রিয় এলাকা", "Top Participating Areas")}
                        </p>
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-neutral-100 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                              <th className="pb-2 pr-2">{L("এলাকা / ওয়ার্ড", "Area / Ward")}</th>
                              <th className="pb-2 px-2 text-right">{L("পিকআপ", "Pickups")}</th>
                              <th className="pb-2 pl-2 text-right">{L("পরিমাণ", "Volume")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 text-body-sm">
                            {hotspots.slice(0, 5).map((spot, idx) => (
                              <tr key={spot.area} className="hover:bg-neutral-50/70">
                                <td className="py-2 pr-2">
                                  <div className="flex items-center gap-2">
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-50 font-data text-[10px] font-bold text-primary-800">
                                      {idx + 1}
                                    </span>
                                    <span className="font-semibold text-neutral-900 truncate max-w-[120px]">
                                      {spot.area}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2 px-2 text-right font-data tabular-nums text-neutral-700">
                                  {nf.format(spot.completedRequests)}
                                </td>
                                <td className="py-2 pl-2 text-right font-data tabular-nums font-bold text-primary-800">
                                  {spot.recoveredKg !== null ? `${nf1.format(spot.recoveredKg)} ${L("কেজি", "kg")}` : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="py-8 text-center text-body-sm text-neutral-500">
                        {L("ওয়ার্ডগুলোতে পিকআপ শেষ হলে এলাকাভিত্তিক হটস্পট এখানে দেখাবে।", "Area-level collection hotspots will populate as pickups complete across wards.")}
                      </div>
                    )}
                  </div>
                </div>

                {insights.length > 0 && (
                  <div className="rounded-xl border border-[#D4ECE0] bg-[#F4FAF7] p-3.5">
                    <div className="flex items-center gap-1.5 text-caption font-bold text-primary-800 mb-1">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{L("স্বয়ংক্রিয় পর্যবেক্ষণ", "Automated Municipal Insight")}</span>
                    </div>
                    <p className="text-caption text-neutral-700 leading-relaxed">
                      {formatInsightText(insights[0])}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Authorized Collection Programs (matches sample-ui/Circuvo Environmental Analytics Dashboard-3.png) */}
            <div className="xl:col-span-7 rounded-2xl border border-[#DFECE5] bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-100 bg-[#F8FCFA] px-5 py-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">
                      {L("অনুমোদিত সংগ্রহ কার্যক্রম", "Authorized Collection Programs")}
                    </h2>
                    <p className="text-caption text-neutral-500">
                      {L("কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ অনুযায়ী লক্ষ্যভিত্তিক সংগ্রহ কার্যক্রম", "Targeted municipal recovery drives under Solid Waste Management Rules 2021")}
                    </p>
                  </div>
                </div>
                <Link
                  href="/government/programs"
                  className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:underline"
                >
                  <span>{L("কার্যক্রম পরিচালনা", "Manage Programs")}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                {programs.length > 0 ? (
                  <div className="space-y-3">
                    {programs.slice(0, 3).map((prog) => {
                      const pct = Math.min(
                        100,
                        Math.round((prog.collectedWeightKg / Math.max(1, prog.targetWeightKg)) * 100),
                      );
                      const startStr = new Date(prog.startDate).toLocaleDateString(intlLocale, {
                        month: "short",
                        day: "numeric",
                      });
                      const endStr = new Date(prog.endDate).toLocaleDateString(intlLocale, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });

                      return (
                        <div
                          key={prog.id}
                          className="rounded-2xl border border-[#E2EFE8] bg-gradient-to-r from-[#F9FCFA] to-white p-4 flex flex-col gap-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="font-heading text-body font-bold text-neutral-900">
                                {prog.title}
                              </h3>
                              <p className="text-caption text-neutral-600 mt-0.5">
                                {prog.agency} · <span className="font-semibold">{prog.targetArea}</span> · {startStr} – {endStr}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide",
                                prog.status === "COMPLETED"
                                  ? "bg-primary-100 text-primary-800"
                                  : prog.status === "ONGOING"
                                    ? "bg-[#E6F6EE] text-[#147D64]"
                                    : "bg-info-50 text-info-700",
                              )}
                            >
                              {prog.status}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-caption font-semibold text-neutral-700 mb-1.5">
                              <span className="font-data">
                                {L("সংগৃহীত:", "Collected:")} <strong>{nf1.format(prog.collectedWeightKg)} kg</strong> of{" "}
                                {nf1.format(prog.targetWeightKg)} ${L("কেজি", "kg")} target
                              </span>
                              <span className="font-data font-bold text-primary-700">{pct}%</span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-neutral-200/80 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#147D64] to-[#22A06B] transition-all"
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-body-sm text-neutral-500">
                    {L("এখনো কোনো সংগ্রহ কার্যক্রম নিবন্ধিত হয়নি।", "No collection programs registered yet.")}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Row 4: Recent Verified Scrap Handovers & Downstream Transfers Table (matches bottom of sample-ui/Dashboard-3.png) */}
          {permissions.showHandovers && (
            <section className="rounded-2xl border border-[#DFECE5] bg-white overflow-hidden shadow-sm">
              <div className="border-b border-neutral-100 bg-[#F8FCFA] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Archive className="h-5 w-5 text-primary-700" aria-hidden="true" />
                  <div>
                    <h2 className="text-h4 font-semibold text-neutral-900">
                      {L("সাম্প্রতিক মাল হস্তান্তর", "Recent Scrap Handovers & Downstream Transfers")}
                    </h2>
                    <p className="text-caption text-neutral-500">
                      {L("পথ ক (ডিলার/রিসাইক্লার) ও পথ খ (সিটি কর্পোরেশন) জুড়ে মাল হস্তান্তরের হিসাব", "Traceable material transfers across Pathway A (Commercial Dealers/Recyclers) & Pathway B (Municipal Handovers)")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    href="/government/handovers"
                    className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:underline"
                  >
                    <span>{L("হস্তান্তর যাচাই করুন", "Review Municipal Handovers")}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/government/reports"
                    className="inline-flex items-center gap-1 text-caption font-semibold text-neutral-700 hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{L("রিপোর্ট নামান", "Export Report")}</span>
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto">
                {recentTransfers.length > 0 ? (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-neutral-50/60 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        <th className="py-3 px-4">{L("হস্তান্তর নম্বর", "Transfer ID")}</th>
                        <th className="py-3 px-4">{L("কালেক্টর / এলাকা", "Collector / Area")}</th>
                        <th className="py-3 px-4">{L("গ্রহণকারী প্রতিষ্ঠান / ক্রেতা", "Receiving Facility / Buyer")}</th>
                        <th className="py-3 px-4">{L("প্রক্রিয়ার ধাপ", "Processing Stage")}</th>
                        <th className="py-3 px-4">{L("মাল", "Material")}</th>
                        <th className="py-3 px-4 text-right">{L("যাচাইকৃত ওজন", "Verified Weight")}</th>
                        <th className="py-3 px-4">{L("তারিখ", "Date")}</th>
                        <th className="py-3 px-4 text-right">{L("অবস্থা", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-body-sm">
                      {recentTransfers.map((tr) => {
                        const dateFormatted = new Date(tr.reviewedAt ?? tr.createdAt).toLocaleDateString(
                          intlLocale,
                          { month: "short", day: "numeric", year: "numeric" },
                        );
                        const stageBadge =
                          tr.processingStage === "VERIFIED_RECYCLING"
                            ? { label: L("যাচাইকৃত রিসাইক্লিং", "Verified Recycling"), cls: "bg-[#E6F6EE] text-[#147D64]" }
                            : tr.processingStage === "GOVERNMENT_COLLECTION"
                              ? { label: L("সিটি কর্পোরেশনে হস্তান্তর", "Municipal Handover"), cls: "bg-info-50 text-info-700" }
                              : { label: L("পাইকারি / বেচাকেনা", "Aggregated / Traded"), cls: "bg-amber-50 text-amber-800" };

                        return (
                          <tr key={`${tr.pathway}-${tr.id}`} className="hover:bg-neutral-50/70">
                            <td className="py-3 px-4 font-data font-bold text-neutral-900">{tr.code}</td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-neutral-900">
                                {tr.collectorName ?? L("যাচাইকৃত কালেক্টর", "Verified Collector")}
                              </div>
                              {tr.collectorArea && (
                                <div className="text-caption text-neutral-500">{tr.collectorArea}</div>
                              )}
                            </td>
                            <td className="py-3 px-4 font-medium text-neutral-800">{tr.receivingFacility}</td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                  stageBadge.cls,
                                )}
                              >
                                {stageBadge.label}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFECE5] bg-[#F7FCF9] px-2.5 py-1 text-caption font-bold text-neutral-900">
                                <MaterialCategorySticker category={tr.primaryMaterial} className="h-5 w-6" />
                                <span>{formatCategoryName(tr.primaryMaterial)}</span>
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-data tabular-nums font-bold text-neutral-900">
                              {nf1.format(tr.totalWeightKg)} ${L("কেজি", "kg")}
                            </td>
                            <td className="py-3 px-4 text-caption text-neutral-600">{dateFormatted}</td>
                            <td className="py-3 px-4 text-right">
                              <StatusPill
                                tone={
                                  tr.status === "ACCEPTED"
                                    ? "success"
                                    : tr.status === "REJECTED"
                                      ? "error"
                                      : "warning"
                                }
                              >
                                {tr.status === "ACCEPTED"
                                  ? L("যাচাইকৃত", "Verified")
                                  : tr.status === "REJECTED"
                                    ? L("বাতিল", "Rejected")
                                    : L("অপেক্ষমাণ", "Pending")}
                              </StatusPill>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-8 text-center text-body-sm text-neutral-500">
                    {L("এই এলাকায় এখনো কোনো মাল হস্তান্তর রেকর্ড হয়নি।", "No material transfers or handovers recorded yet in this jurisdiction.")}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* UN SDG & Solid Waste Rules 2021 Alignment Strip */}
          <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#F4FBF7] to-[#E2F5EC] p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2CC] bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#147D64] mb-1">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{L("জাতিসংঘ এসডিজি প্রভাবের হিসাব", "UN SDG Municipal Impact Ledger")}</span>
                </span>
                <h2 className="font-heading text-h3 font-bold text-[#152822]">
                  Sustainable Development Goals &amp; Solid Waste Rules 2021 Alignment
                </h2>
              </div>
              <Link
                href="/government/reports"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#147D64] px-4 py-2 text-caption font-semibold text-white hover:bg-[#0F6550] transition-colors self-start sm:self-auto"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{L("এসডিজি রিপোর্ট নামান", "Export SDG Report")}</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  code: "SDG 8",
                  color: "#A21942",
                  title: L("শোভন কাজ ও কালেক্টরদের জীবিকা", "Decent Work & Collector Livelihoods"),
                  metric:
                    overview?.approvedCollectors !== undefined && overview.approvedCollectors !== null
                      ? `${nf.format(overview.approvedCollectors)} Collectors`
                      : L("যাচাইকৃত নেটওয়ার্ক", "Verified Network"),
                  desc: L("আনুষ্ঠানিক সবুজ কর্মসংস্থান ও ডিজিটাল বেচাকেনা", "Formalized green employment & digital B2B trade"),
                },
                {
                  code: "SDG 11",
                  color: "#D97706",
                  title: L("টেকসই শহর ও ওয়ার্ডভিত্তিক রিসাইক্লিং", "Sustainable Cities & Ward Diversion"),
                  metric: `${nf1.format(overview?.totalWasteRecoveredKg ?? 0)} ${L("কেজি", "kg")}`,
                  desc: `${nf.format(overview?.completedPickups ?? 0)} verified pickups diverted from landfills`,
                },
                {
                  code: "SDG 12",
                  color: "#B45309",
                  title: L("দায়িত্বশীল ভোগ ও পুনর্ব্যবহার", "Responsible Consumption & Circularity"),
                  metric: `${nf1.format(totalVerifiedTransfersKg)} ${L("কেজি", "kg")}`,
                  desc: L("বাছাই করা ভাঙারি রিসাইক্লার ও সংগ্রহকেন্দ্রে পাঠানো", "Pre-sorted scrap routed to recyclers & municipal centers"),
                },
                {
                  code: "SDG 13",
                  color: "#15803D",
                  title: L("জলবায়ু কার্যক্রম ও মিথেন হ্রাস", "Climate Action & Avoided Methane"),
                  metric: `${nf1.format(overview?.co2AvoidedKg ?? (overview?.totalWasteRecoveredKg ?? 0) * 1.65)} ${L("কেজি", "kg")} CO₂`,
                  desc: L("রিসাইক্লিংয়ে কমানো গ্রিনহাউস গ্যাসের হিসাব", "Quantified greenhouse gas reduction from recycling"),
                },
              ].map((sdg) => (
                <div
                  key={sdg.code}
                  className="rounded-2xl border border-[#DFECE5] bg-white/95 p-4 shadow-sm flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: sdg.color }}
                    >
                      {sdg.code}
                    </span>
                    <span className="font-data text-[15px] font-extrabold text-[#152822] tabular-nums">
                      {sdg.metric}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-heading text-[13px] font-bold text-[#152822]">{sdg.title}</h3>
                    <p className="text-[11px] text-[#526B62] mt-0.5">{sdg.desc}</p>
                  </div>
                </div>
              ))}
            </div>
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
