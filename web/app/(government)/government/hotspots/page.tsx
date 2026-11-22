"use client";

import { useAuth } from "@/lib/auth/AuthContext";
import { useMaterialLabel } from "@/components/staff/StaffUI";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MapPin, RefreshCw, Settings, ShieldOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentHotspots,
  type AnalyticsRange,
  type MunicipalHotspotRow,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { BangladeshMapArtwork } from "@/components/illustrations/EcoIllustrations";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];

function HotspotsSkeleton() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 animate-pulse" role="status" aria-busy="true">
      <div className="h-[440px] rounded-2xl border border-neutral-200 bg-white p-5" />
      <div className="h-[440px] rounded-2xl border border-neutral-200 bg-white p-5" />
    </div>
  );
}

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
  const { user } = useAuth();
  const mat = useMaterialLabel();
  const [hotspots, setHotspots] = React.useState<MunicipalHotspotRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
  const chartHotspots = React.useMemo(() => hotspots.slice(0, 10), [hotspots]);

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-2">
            <MapPin className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
            {L("এলাকাভিত্তিক হটস্পট পর্যবেক্ষণ", "Municipal Geographic Hotspot Monitoring")}
          </span>
          <h1 className="text-h2 font-extrabold text-neutral-900">{t("title")}</h1>
          <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          <p className="text-caption text-neutral-600 mt-1">
            {L("বিভাগ: ঢাকা · জেলা: ঢাকা · ", "Division: Dhaka · District: Dhaka · ")}
            {user?.cityCorporation === "DSCC" ? L("ঢাকা দক্ষিণ সিটি কর্পোরেশন", "Dhaka South City Corporation") : L("ঢাকা উত্তর সিটি কর্পোরেশন", "Dhaka North City Corporation")}
            {L(" · শুধু সার্কুভোতে রেকর্ড হওয়া তথ্য", " · Circuvo-recorded activity only")}
          </p>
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

          <select
            value={category}
            onChange={(e) => updateCategory(e.target.value)}
            aria-label={L("জিনিস", "Material")}
            className="min-h-[44px] rounded-xl border border-[#C5E3D4] bg-white px-3 text-caption font-semibold"
          >
            <option value="ALL">{L("সব জিনিস", "All materials")}</option>
            {["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"].map((c) => (
              <option key={c} value={c}>{mat(c)}</option>
            ))}
          </select>
          <input
            value={areaQuery}
            onChange={(e) => setAreaQuery(e.target.value)}
            placeholder={L("এলাকা / ওয়ার্ড খুঁজুন", "Find area / ward")}
            aria-label={L("এলাকা / ওয়ার্ড খুঁজুন", "Find area / ward")}
            className="min-h-[44px] w-44 rounded-xl border border-[#C5E3D4] bg-white px-3 text-caption"
          />
          <Button
            variant="secondary"
            onClick={() => void loadData({ silent: true })}
            disabled={isLoading || isRefreshing}
            className="min-h-[44px] bg-white gap-2"
          >
            <RefreshCw className={cn("h-4 w-4", (isLoading || isRefreshing) && "animate-spin")} aria-hidden="true" />
            <span>{t("refresh")}</span>
          </Button>
          <div className="hidden xl:block w-[88px] shrink-0">
            <BangladeshMapArtwork className="h-[76px] w-full" />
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

      {isLoading && hotspots.length === 0 && !isDisabled ? (
        <HotspotsSkeleton />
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
      ) : hotspots.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
            <div className="border-b border-neutral-200 bg-neutral-50 p-4">
              <h2 className="text-h4 font-semibold text-neutral-900">{t("topZonesTitle")}</h2>
              <p className="text-caption text-neutral-600 mt-1">{t("topZonesSubtitle")}</p>
            </div>
            <div className="p-5 h-[420px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartHotspots}
                  layout="vertical"
                  margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => nf.format(val)}
                    tick={{ fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis
                    dataKey="area"
                    type="category"
                    width={120}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#0F172A", fontWeight: 500 }}
                  />
                  <RechartsTooltip
                    cursor={{ fill: "#F1F5F9" }}
                    formatter={(value: unknown) => [nf.format(Number(value ?? 0)), t("tooltipRequests")]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      boxShadow: "0 4px 12px rgba(22,21,18,0.08)",
                      fontSize: "13px",
                    }}
                  />
                  <Bar dataKey="totalRequests" radius={[0, 6, 6, 0]} barSize={22}>
                    {chartHotspots.map((entry, index) => (
                      <Cell key={entry.area} fill={index === 0 ? "#1E4E7D" : "#2C6FB0"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm flex flex-col">
            <div className="border-b border-neutral-200 bg-neutral-50 p-4">
              <h2 className="text-h4 font-semibold text-neutral-900">{t("rankedTitle")}</h2>
              <p className="text-caption text-neutral-600 mt-1">{t("rankedSubtitle")}</p>
            </div>

            <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
              {visibleHotspots.map((h, i) => (
                <div
                  key={h.area}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-neutral-200 font-data text-caption font-bold text-info-700">
                        #{nf.format(i + 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-900 truncate">{h.area}</p>
                        <p className="text-caption text-neutral-600 font-data tabular-nums mt-1">
                          {t("rowSummary", {
                            requests: nf.format(h.totalRequests),
                            rate: nf1.format(h.completionRatePercent),
                            inFlight: nf.format(h.inFlightRequests),
                          })}
                        </p>
                      </div>
                    </div>

                    {h.recoveredKg !== null && (
                      <span className="font-data tabular-nums text-body-sm font-semibold text-primary-700 shrink-0">
                        {t("recoveredKg", { kg: nf1.format(h.recoveredKg) })}
                      </span>
                    )}
                  </div>

                  <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-neutral-100">
                    <div
                      className="h-full rounded-full bg-primary-700"
                      style={{ width: `${Math.max(4, (h.totalRequests / maxRequests) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-h4 font-bold text-neutral-900">{t("emptyState.title")}</h2>
          <p className="text-body-sm text-neutral-600 max-w-lg">{t("emptyState.description")}</p>
        </div>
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
