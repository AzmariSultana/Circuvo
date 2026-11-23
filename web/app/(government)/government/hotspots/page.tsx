"use client";

import { useAuth } from "@/lib/auth/AuthContext";
import { useMaterialLabel } from "@/components/staff/StaffUI";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MapPin, RefreshCw, Search, Settings, ShieldOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentHotspots,
  getGovernmentSharingStatus,
  type AnalyticsRange,
  type MunicipalHotspotRow,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const LIST_PREVIEW = 10;

function GovernmentHotspotsContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government/hotspots";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentHotspots");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "30d";

  const category = searchParams.get("category") ?? "ALL";
  const [areaQuery, setAreaQuery] = React.useState("");
  const [showAll, setShowAll] = React.useState(false);
  const { user } = useAuth();
  const mat = useMaterialLabel();
  const [hotspots, setHotspots] = React.useState<MunicipalHotspotRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // The material filter only works when the admin shares waste analysis; otherwise the server ignores it.
  const [materialFilterOn, setMaterialFilterOn] = React.useState(false);
  React.useEffect(() => {
    getGovernmentSharingStatus()
      .then((s) => setMaterialFilterOn(s.permissions.showWasteAnalysisReport))
      .catch(() => setMaterialFilterOn(false));
  }, []);

  const requestCounterRef = React.useRef(0);
  const visibleHotspots = areaQuery.trim()
    ? hotspots.filter((h) => h.area.toLowerCase().includes(areaQuery.trim().toLowerCase()))
    : hotspots;

  const updateRange = (nextRange: AnalyticsRange) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("range", nextRange);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const updateCategory = (next: string) => {
    const q = new URLSearchParams(searchParams.toString());
    if (next === "ALL") q.delete("category");
    else q.set("category", next);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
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
        const res = await getGovernmentHotspots(range, category);
        if (requestId !== requestCounterRef.current) return;
        setHotspots(res.hotspots);
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) return;
        if (err instanceof AuthApiError && err.code === "TRENDS_SHARING_DISABLED") {
          setIsDisabled(true);
          setHotspots([]);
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
    [range, category, t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadData({ silent: hotspots.length > 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, category]);

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );

  const maxRequests = hotspots.length > 0 ? Math.max(1, ...visibleHotspots.map((h) => h.totalRequests)) : 1;

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const pillGroup = "inline-flex max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );
  const cityName = user?.cityCorporation === "DSCC" ? L("ঢাকা দক্ষিণ সিটি কর্পোরেশন", "Dhaka South City Corporation") : L("ঢাকা উত্তর সিটি কর্পোরেশন", "Dhaka North City Corporation");
  const shown = showAll || areaQuery.trim() ? visibleHotspots : visibleHotspots.slice(0, LIST_PREVIEW);

  return (
    <div className="space-y-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
            <p className="mt-1 text-caption text-neutral-500">
              {cityName} · {L("শুধু সার্কুভোতে রেকর্ড হওয়া কাজ", "Circuvo-recorded activity only")}
            </p>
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

      {isDisabled ? (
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
      ) : (
        <section className={cn(sectionCard, "overflow-hidden")}>
          <div className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <h2 className={portalType.sectionTitle}>{t("rankedTitle")}</h2>
              <p className={portalType.sectionIntro}>
                {materialFilterOn && category !== "ALL"
                  ? L(`${nf.format(hotspots.length)}টি এলাকা · বেশি ওজন আগে`, `${nf.format(hotspots.length)} ${hotspots.length === 1 ? "area" : "areas"} · most weight first`)
                  : L(`${nf.format(hotspots.length)}টি এলাকা · বেশি অনুরোধ আগে`, `${nf.format(hotspots.length)} ${hotspots.length === 1 ? "area" : "areas"} · most requests first`)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {materialFilterOn && (
              <select
                value={category}
                onChange={(e) => updateCategory(e.target.value)}
                aria-label={L("মাল", "Material")}
                className="h-10 rounded-full border border-neutral-200 bg-white pl-3 pr-8 text-body-sm text-neutral-800 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
              >
                <option value="ALL">{L("সব মাল", "All materials")}</option>
                {["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"].map((c) => (
                  <option key={c} value={c}>{mat(c)}</option>
                ))}
              </select>
              )}
              {hotspots.length > 0 && (
                <label className="relative block w-full sm:w-52">
                  <span className="sr-only">{L("এলাকা / ওয়ার্ড খুঁজুন", "Find area / ward")}</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                  <input
                    value={areaQuery}
                    onChange={(e) => setAreaQuery(e.target.value)}
                    placeholder={L("এলাকা / ওয়ার্ড খুঁজুন", "Find area / ward")}
                    className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
                  />
                </label>
              )}
            </div>
          </div>

          {isLoading && hotspots.length === 0 ? (
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100" />
              ))}
            </div>
          ) : hotspots.length === 0 ? (
            <div className="flex items-start gap-3 px-5 py-6 sm:px-6">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
              <div>
                <p className="text-body-sm font-semibold text-neutral-800">{t("emptyState.title")}</p>
                <p className="text-caption text-neutral-500">{t("emptyState.description")}</p>
              </div>
            </div>
          ) : visibleHotspots.length === 0 ? (
            <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{L("এই নামে কোনো এলাকা নেই।", "No area matches that search.")}</p>
          ) : (
            <>
              <ol className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
                {shown.map((h, i) => (
                  <li key={h.area} className="px-5 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F4FBF7] text-caption font-bold text-[#147D64]">{nf.format(i + 1)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-sm font-semibold text-neutral-900">{h.area}</p>
                        <p className="truncate text-caption tabular-nums text-neutral-500">
                          {t("rowSummary", {
                            requests: nf.format(h.totalRequests),
                            rate: nf1.format(h.completionRatePercent),
                            inFlight: nf.format(h.inFlightRequests),
                          })}
                        </p>
                      </div>
                      <span className="shrink-0 text-right text-body-sm font-bold tabular-nums text-neutral-900">
                        {h.recoveredKg !== null ? t("recoveredKg", { kg: nf1.format(h.recoveredKg) }) : "–"}
                      </span>
                    </div>
                    <div className="ml-10 mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(3, (h.totalRequests / maxRequests) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
              {!areaQuery.trim() && visibleHotspots.length > LIST_PREVIEW ? (
                <div className="flex justify-center border-t border-neutral-100 py-2">
                  <button
                    type="button"
                    onClick={() => setShowAll((v) => !v)}
                    className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
                  >
                    {showAll ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
                  </button>
                </div>
              ) : (
                <div className="h-2" />
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default function GovernmentHotspotsPage() {
  const t = useTranslations("governmentHotspots");
  return (
    <React.Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      }
    >
      <GovernmentHotspotsContent />
    </React.Suspense>
  );
}
