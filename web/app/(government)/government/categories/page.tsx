"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, Settings, ShieldOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentCategories,
  type AnalyticsRange,
  type GovernmentCategoriesResponse,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { useMaterialName } from "@/lib/materials";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];

function CategoriesSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="h-[118px] rounded-3xl border border-[#DFECE5] bg-white" />
      <div className="h-[300px] rounded-3xl border border-[#DFECE5] bg-white" />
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

  // Handles both families ("PAPER") and sub-type keys ("PAPER_CARTON"), like the dashboard.
  const formatCategory = useMaterialName();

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

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const pillGroup = "inline-flex max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );

  return (
    <div className="space-y-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className={pillGroup} role="group" aria-label={t("ranges.label")}>
              {RANGES.map((item) => (
                <button key={item} type="button" aria-pressed={range === item} onClick={() => updateRange(item)} className={pillBtn(range === item)}>
                  {t(`ranges.${item}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadData({ silent: true })}
              disabled={isLoading || isRefreshing}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", (isLoading || isRefreshing) && "animate-spin")} aria-hidden="true" />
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

      {isLoading && !data && !isDisabled ? (
        <CategoriesSkeleton />
      ) : isDisabled ? (
        <section className={cn(sectionCard, "flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
          <div className="flex items-start gap-3">
            <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden="true" />
            <div>
              <h2 className={portalType.sectionTitle}>{t("disabledTitle")}</h2>
              <p className={portalType.sectionIntro}>{t("disabledDescription")}</p>
            </div>
          </div>
          <Link href="/government/settings" className="inline-flex min-h-[36px] shrink-0 items-center gap-2 self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 sm:self-auto">
            <Settings className="h-4 w-4" aria-hidden="true" />
            {t("settingsLink")}
          </Link>
        </section>
      ) : data ? (
        <>
          {/* One strip: what was collected, and how pickups went */}
          <section aria-label={L("মূল হিসাব", "Key numbers")} className={cn(sectionCard, "grid grid-cols-2 overflow-hidden lg:grid-cols-4")}>
            {[
              {
                key: "kg",
                label: t("kpis.totalRecovered"),
                value: t("weightWithUnit", { weight: nf1.format(data.impact.totalWasteRecoveredKg) }),
                sub: L(`${nf.format(totalCount)}টি জিনিস`, `${nf.format(totalCount)} items`),
              },
              {
                key: "avg",
                label: t("kpis.avgPerPickup"),
                value: t("weightWithUnit", { weight: nf1.format(data.impact.avgWeightPerPickupKg) }),
                sub: L("প্রতিটি সম্পন্ন পিকআপে", "Per completed pickup"),
              },
              {
                key: "done",
                label: t("fulfillment.completed"),
                value: nf.format(data.impact.completedPickups),
                sub: L(`${nf.format(data.impact.inFlightPickups)}টি চলমান`, `${nf.format(data.impact.inFlightPickups)} in progress`),
              },
              {
                key: "rate",
                label: t("fulfillment.rate"),
                value: `${nf1.format(data.impact.completionRatePercent)}%`,
                sub: L(`${nf.format(data.impact.cancelledPickups)}টি বাতিল`, `${nf.format(data.impact.cancelledPickups)} cancelled`),
                warn: data.impact.cancelledPickups > 0,
              },
            ].map((k, i) => (
              <div
                key={k.key}
                className={cn(
                  "px-5 py-5 sm:px-6 border-neutral-100",
                  i % 2 === 0 && "border-r",
                  i < 2 && "border-b lg:border-b-0",
                  i === 1 && "lg:border-r",
                )}
              >
                <p className="truncate text-caption font-medium text-neutral-500">{k.label}</p>
                <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
                <p className={cn("mt-0.5 truncate text-caption font-semibold", k.warn ? "text-error-700" : "text-[#147D64]")}>{k.sub}</p>
              </div>
            ))}
          </section>

          {/* Materials: one list, bars and numbers together */}
          <section className={cn(sectionCard, "overflow-hidden")}>
            <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className={portalType.sectionTitle}>{t("distributionTitle")}</h2>
                <p className={portalType.sectionIntro}>
                  {L(
                    `${nf.format(sorted.length)} ধরনের মাল · মোট ${nf1.format(totalWeight)} কেজি`,
                    `${nf.format(sorted.length)} ${sorted.length === 1 ? "material" : "materials"} · ${nf1.format(totalWeight)} kg in total`,
                  )}
                </p>
              </div>
              <div className={pillGroup} role="group" aria-label={L("কী দিয়ে সাজাবেন", "Sort by")}>
                <button type="button" aria-pressed={viewMode === "weight"} onClick={() => setViewMode("weight")} className={pillBtn(viewMode === "weight")}>
                  {t("byWeight")}
                </button>
                <button type="button" aria-pressed={viewMode === "count"} onClick={() => setViewMode("count")} className={pillBtn(viewMode === "count")}>
                  {t("byCount")}
                </button>
              </div>
            </div>

            {sorted.length > 0 ? (
              <>
                <div className="mt-3 hidden grid-cols-[minmax(0,1fr)_96px_110px_72px] gap-3 border-y border-neutral-100 bg-neutral-50 px-5 py-2 text-caption font-semibold text-neutral-500 sm:grid sm:px-6">
                  <span>{t("columns.category")}</span>
                  <span className="text-right">{t("columns.items")}</span>
                  <span className="text-right">{t("columns.weight")}</span>
                  <span className="text-right">{t("columns.share")}</span>
                </div>
                <ul className="divide-y divide-neutral-100">
                  {sorted.map((cat) => {
                    const val = viewMode === "weight" ? cat.totalWeightKg : cat.itemCount;
                    const base = viewMode === "weight" ? totalWeight : totalCount;
                    const share = base > 0 ? (val / base) * 100 : 0;
                    return (
                      <li key={cat.category} className="px-5 py-3 sm:px-6">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_96px_110px_72px]">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <MaterialCategorySticker category={cat.category} className="h-7 w-8 shrink-0" />
                            <span className="truncate text-body-sm font-medium text-neutral-900">{formatCategory(cat.category)}</span>
                          </span>
                          <span className={cn("hidden text-right text-body-sm tabular-nums sm:block", viewMode === "count" ? "font-bold text-neutral-900" : "text-neutral-600")}>
                            {nf.format(cat.itemCount)}
                          </span>
                          <span className={cn("hidden text-right text-body-sm tabular-nums sm:block", viewMode === "weight" ? "font-bold text-neutral-900" : "text-neutral-600")}>
                            {t("weightWithUnit", { weight: nf1.format(cat.totalWeightKg) })}
                          </span>
                          <span className="text-right text-body-sm tabular-nums text-neutral-600">
                            <span className="mr-2 font-semibold text-neutral-900 sm:hidden">
                              {viewMode === "weight" ? t("weightWithUnit", { weight: nf1.format(val) }) : t("itemsWithCount", { count: nf.format(val) })}
                            </span>
                            {nf1.format(share)}%
                          </span>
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
              <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{t("emptyChart")}</p>
            )}
          </section>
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
