"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Hash,
  Leaf,
  Recycle,
  RefreshCw,
  Scale,
  Settings,
  ShieldOff,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentCategories,
  type AnalyticsRange,
  type GovernmentCategoriesResponse,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const PALETTE = ["#00734D", "#1E4E7D", "#0D9488", "#D97706", "#7E22CE", "#475569", "#2563EB", "#DB2777"];

function CategoriesSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-[132px] rounded-2xl border border-neutral-200 bg-white p-5" />
        ))}
      </div>
      <div className="h-[104px] rounded-2xl border border-neutral-200 bg-white p-5" />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-[340px] rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>
    </div>
  );
}

function GovernmentCategoriesContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government/categories";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentCategories");
  const tWaste = useTranslations("wasteCategories");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const [data, setData] = React.useState<GovernmentCategoriesResponse | null>(null);
  const [viewMode, setViewMode] = React.useState<"weight" | "count">("weight");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const requestCounterRef = React.useRef(0);

  const updateRange = (nextRange: AnalyticsRange) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("range", nextRange);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const loadData = React.useCallback(
    async (opts?: { silent?: boolean }) => {
      const requestId = ++requestCounterRef.current;
      if (!opts?.silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setIsDisabled(false);
      setError(null);

      try {
        const res = await getGovernmentCategories(range);
        if (requestId !== requestCounterRef.current) return;
        setData(res);
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) return;
        if (err instanceof AuthApiError && err.code === "WASTE_ANALYSIS_DISABLED") {
          setIsDisabled(true);
          setData(null);
        } else {
          setError(resolveApiError(err, tErrors, tFields, t("loadError")));
        }
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [range, t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadData({ silent: Boolean(data) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );

  const formatCategory = (category: string) =>
    isWasteCategory(category) ? tWaste(`${category}.label`) : category;

  const sorted = React.useMemo(() => {
    const rows = [...(data?.categories ?? [])];
    return rows.sort((a, b) =>
      viewMode === "weight" ? b.totalWeightKg - a.totalWeightKg : b.itemCount - a.itemCount,
    );
  }, [data?.categories, viewMode]);

  const totalCount = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.itemCount, 0),
    [data?.categories],
  );
  const totalWeight = React.useMemo(
    () => (data?.categories ?? []).reduce((sum, item) => sum + item.totalWeightKg, 0),
    [data?.categories],
  );
  const maxValue = sorted.length > 0
    ? Math.max(1, viewMode === "weight" ? sorted[0].totalWeightKg : sorted[0].itemCount)
    : 1;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-2">
            <Recycle className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
            {L("বর্জ্যের ধরন ও পরিবেশের ওপর প্রভাব", "Waste Composition & Environmental Impact")}
          </span>
          <h1 className="text-h2 font-extrabold text-neutral-900">{t("title")}</h1>
          <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-[#C5E3D4] bg-white/90 p-1" role="group" aria-label={t("ranges.label")}>
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={range === item}
                onClick={() => updateRange(item)}
                className={cn(
                  "min-h-[40px] rounded-lg px-3 text-caption font-semibold transition-colors",
                  range === item ? "bg-primary-700 text-white shadow-sm" : "text-neutral-700 hover:bg-neutral-50",
                )}
              >
                {t(`ranges.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            onClick={() => void loadData({ silent: true })}
            disabled={isLoading || isRefreshing}
            className="min-h-[44px] bg-white gap-2"
          >
            <RefreshCw className={cn("h-4 w-4", (isLoading || isRefreshing) && "animate-spin")} aria-hidden="true" />
            <span>{t("refresh")}</span>
          </Button>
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

      {isLoading && !data && !isDisabled ? (
        <CategoriesSkeleton />
      ) : isDisabled ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 shadow-sm flex flex-col items-center text-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <ShieldOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-h4 font-bold text-neutral-900">{t("disabledTitle")}</h2>
          <p className="text-body-sm text-neutral-600 max-w-md">{t("disabledDescription")}</p>
          <Link
            href="/government/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50 mt-2"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{t("settingsLink")}</span>
          </Link>
        </div>
      ) : data ? (
        <>
          {/* 4 Impact KPI Cards (Horizontal Icon-Left Pastel Capsules) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#CDEADF] bg-gradient-to-br from-[#EAF8F2] via-[#FFFFFF] to-[#F2FAF6] p-4 shadow-sm flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#147D64] text-white shadow-sm">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-neutral-600">
                  {t("kpis.totalRecovered")}
                </p>
                <p className="text-[22px] font-extrabold font-data tabular-nums text-neutral-900 mt-1 leading-none">
                  {t("weightWithUnit", { weight: nf1.format(data.impact.totalWasteRecoveredKg) })}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#D5ECD8] bg-gradient-to-br from-[#EEF9F0] via-[#FFFFFF] to-[#F6FCF7] p-4 shadow-sm flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#16A34A] text-white shadow-sm">
                <Leaf className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-neutral-600">
                  {t("kpis.co2Avoided")}
                </p>
                <p className="text-[22px] font-extrabold font-data tabular-nums text-success-700 mt-1 leading-none">
                  {t("weightWithUnit", { weight: nf1.format(data.impact.co2AvoidedKg) })}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#D4E4FA] bg-gradient-to-br from-[#EDF5FF] via-[#FFFFFF] to-[#F5F9FF] p-4 shadow-sm flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-sm">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-neutral-600">
                  {t("kpis.landfillDiverted")}
                </p>
                <p className="text-[22px] font-extrabold font-data tabular-nums text-neutral-900 mt-1 leading-none">
                  {t("weightWithUnit", { weight: nf1.format(data.impact.landfillDivertedKg) })}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2D6FA] bg-gradient-to-br from-[#F3EEFF] via-[#FFFFFF] to-[#FAF8FF] p-4 shadow-sm flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#7C3AED] text-white shadow-sm">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-neutral-600">
                  {t("kpis.avgPerPickup")}
                </p>
                <p className="text-[22px] font-extrabold font-data tabular-nums text-neutral-900 mt-1 leading-none">
                  {t("weightWithUnit", { weight: nf1.format(data.impact.avgWeightPerPickupKg) })}
                </p>
              </div>
            </div>
          </div>

          {/* Fulfillment Summary Strip */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <h2 className="text-caption font-semibold uppercase tracking-wider text-neutral-600 mb-3">
              {t("fulfillment.title")}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-caption text-neutral-600">{t("fulfillment.completed")}</p>
                <p className="text-data-lg font-bold font-data tabular-nums text-success-700 mt-1">
                  {nf.format(data.impact.completedPickups)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-caption text-neutral-600">{t("fulfillment.inFlight")}</p>
                <p className="text-data-lg font-bold font-data tabular-nums text-neutral-900 mt-1">
                  {nf.format(data.impact.inFlightPickups)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-caption text-neutral-600">{t("fulfillment.cancelled")}</p>
                <p className="text-data-lg font-bold font-data tabular-nums text-error-700 mt-1">
                  {nf.format(data.impact.cancelledPickups)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                <p className="text-caption text-neutral-600">{t("fulfillment.rate")}</p>
                <p className="text-data-lg font-bold font-data tabular-nums text-primary-700 mt-1">
                  {nf1.format(data.impact.completionRatePercent)}%
                </p>
              </div>
            </div>
          </div>

          {/* Distribution & Table */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-h4 font-semibold text-neutral-900">{t("distributionTitle")}</h2>
                <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode("weight")}
                    className={cn(
                      "inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-caption font-semibold transition-colors",
                      viewMode === "weight" ? "bg-primary-700 text-white" : "text-neutral-700 hover:bg-neutral-50",
                    )}
                  >
                    <Scale className="h-4 w-4" aria-hidden="true" />
                    <span>{t("byWeight")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("count")}
                    className={cn(
                      "inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-caption font-semibold transition-colors",
                      viewMode === "count" ? "bg-info-700 text-white" : "text-neutral-700 hover:bg-neutral-50",
                    )}
                  >
                    <Hash className="h-4 w-4" aria-hidden="true" />
                    <span>{t("byCount")}</span>
                  </button>
                </div>
              </div>

              <div className="p-5 flex-1">
                {sorted.length > 0 ? (
                  <div className="space-y-4">
                    {sorted.map((cat, idx) => {
                      const val = viewMode === "weight" ? cat.totalWeightKg : cat.itemCount;
                      const pctWidth = Math.max(3, (val / maxValue) * 100);
                      const base = viewMode === "weight" ? totalWeight : totalCount;
                      const sharePct = base > 0 ? nf1.format((val / base) * 100) : nf1.format(0);
                      const color = PALETTE[idx % PALETTE.length];
                      const label = formatCategory(cat.category);
                      return (
                        <div key={cat.category} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-3 text-body-sm">
                            <span className="font-semibold text-neutral-900 flex items-center gap-2 truncate">
                              <MaterialCategorySticker category={cat.category} className="h-7 w-8" />
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="truncate">{label}</span>
                            </span>
                            <span className="font-data tabular-nums text-neutral-700 shrink-0 font-semibold">
                              {viewMode === "weight"
                                ? t("weightWithUnit", { weight: nf1.format(val) })
                                : t("itemsWithCount", { count: nf.format(val) })}{" "}
                              ({sharePct}%)
                            </span>
                          </div>
                          <div className="h-3.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${pctWidth}%`, backgroundColor: color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-[240px] flex items-center justify-center text-body-sm text-neutral-600">
                    {t("emptyChart")}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4">
                <h2 className="text-h4 font-semibold text-neutral-900">{t("tableTitle")}</h2>
                <p className="text-caption text-neutral-600 mt-1">{t("tableSubtitle")}</p>
              </div>

              <div className="flex-1 overflow-x-auto">
                {sorted.length > 0 ? (
                  <table className="w-full text-left border-collapse text-body-sm">
                    <thead>
                      <tr className="border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                        <th scope="col" className="px-4 py-3">{t("columns.category")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{t("columns.items")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{t("columns.weight")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{t("columns.share")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {sorted.map((cat) => (
                        <tr key={cat.category} className="hover:bg-neutral-50">
                          <td className="px-4 py-3 font-medium text-neutral-900 flex items-center gap-2">
                            <MaterialCategorySticker category={cat.category} className="h-6 w-7" />
                            <span className="truncate">{formatCategory(cat.category)}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-700">
                            {nf.format(cat.itemCount)}
                          </td>
                          <td className="px-4 py-3 text-right font-data tabular-nums font-semibold text-neutral-900">
                            {t("weightWithUnit", { weight: nf1.format(cat.totalWeightKg) })}
                          </td>
                          <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-700">
                            {nf1.format(cat.sharePercent)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-8 text-center text-body-sm text-neutral-600">{t("noData")}</div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function GovernmentCategoriesPage() {
  const t = useTranslations("governmentCategories");
  return (
    <React.Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      }
    >
      <GovernmentCategoriesContent />
    </React.Suspense>
  );
}
