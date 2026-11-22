"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, RefreshCw } from "lucide-react";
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
  getOverview,
  type AdminOverview,
  type OverviewCity,
  type OverviewRange,
  type PeriodDelta,
  type NullablePeriodDelta,
} from "@/lib/api/admin";
import { portalType } from "@/components/portalType";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { resolveApiError } from "@/lib/apiError";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";

const RANGES: OverviewRange[] = ["today", "7d", "30d"];
const CITIES: OverviewCity[] = ["ALL", "DNCC", "DSCC", "NONE"];
const KNOWN_SCRAP_CATEGORIES = new Set([
  "PLASTIC",
  "PAPER",
  "METAL",
  "ELECTRONIC",
  "GLASS",
  "ORGANIC",
  "MIXED",
  "OTHER",
]);
const FOCUS_REFRESH_THROTTLE_MS = 10_000;

function formatDeltaText(
  delta: PeriodDelta | NullablePeriodDelta,
  t: ReturnType<typeof useTranslations<"adminOverview">>,
  formatNum: (n: number, decimals?: number) => string,
  opts?: { suffix?: string; prefix?: string; decimals?: number },
): string {
  const decimals = opts?.decimals ?? 0;
  const suffix = opts?.suffix ?? "";
  const prefix = opts?.prefix ?? "";

  if (delta.value === null || delta.delta === null) {
    return t("delta.noData");
  }
  if (delta.delta === 0) {
    return t("delta.noChange");
  }
  const sign = delta.delta > 0 ? "+" : "-";
  const absDelta = `${prefix}${formatNum(Math.abs(delta.delta), decimals)}${suffix}`;

  if (delta.deltaPercent === null) {
    if (delta.previous === 0 && delta.delta > 0) {
      return t("delta.vsPrevNew", { sign, delta: absDelta });
    }
    return t("delta.vsPrevCount", { sign, delta: absDelta });
  }
  return t("delta.vsPrevPercent", {
    sign,
    delta: absDelta,
    percent: formatNum(Math.abs(delta.deltaPercent), 1),
  });
}

function deltaToneClass(delta: number | null, invertGood?: boolean): string {
  if (delta === null || delta === 0) return "text-neutral-600";
  const isPositive = delta > 0;
  const isGood = invertGood ? !isPositive : isPositive;
  return isGood ? "text-success-700" : "text-error-700";
}

const SECTION = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";

function LedgerSection({
  title,
  tag,
  children,
  className,
}: {
  title: string;
  tag?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(SECTION, "overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-2 px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className={portalType.sectionTitle}>{title}</h2>
        {tag && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-medium text-neutral-600">{tag}</span>}
      </div>
      <dl className="mt-2 divide-y divide-neutral-100 px-5 pb-2 sm:px-6">{children}</dl>
    </section>
  );
}

function LedgerRow({
  label,
  value,
  deltaText,
  deltaClassName,
  subText,
  valueTone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  deltaText?: string;
  deltaClassName?: string;
  subText?: string;
  valueTone?: "neutral" | "warning" | "error" | "success";
}) {
  const valueToneClass = {
    neutral: "text-neutral-900",
    warning: "text-warning-700",
    error: "text-error-700",
    success: "text-neutral-900",
  }[valueTone];

  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="min-w-0">
        <p className="text-body-sm text-neutral-700">{label}</p>
        {subText && <p className="mt-0.5 text-caption text-neutral-500">{subText}</p>}
      </dt>
      <dd className="shrink-0 text-right">
        <p className={cn("text-body-sm font-semibold tabular-nums", valueToneClass)}>{value}</p>
        {deltaText && <p className={cn("mt-0.5 text-caption tabular-nums", deltaClassName ?? "text-neutral-500")}>{deltaText}</p>}
      </dd>
    </div>
  );
}

function AttentionLink({
  href,
  label,
  count,
  formattedCount,
  severity,
  tag,
}: {
  href: string;
  label: string;
  count: number;
  formattedCount: string;
  severity: "warning" | "error";
  tag?: string;
}) {
  const active = count > 0;
  const badge = !active ? "bg-neutral-100 text-neutral-500" : severity === "error" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";
  return (
    <Link
      href={href}
      className="group flex min-h-[48px] items-center justify-between gap-3 py-2.5 focus:outline-none focus-visible:shadow-focus"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("truncate text-body-sm", active ? "font-medium text-neutral-900" : "text-neutral-500")}>{label}</span>
        {tag && <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-caption text-neutral-500">{tag}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <span className={cn("inline-flex min-w-[32px] items-center justify-center rounded-full px-2 py-0.5 text-caption font-semibold tabular-nums", badge)}>{formattedCount}</span>
        <ChevronRight className="h-4 w-4 text-neutral-300 transition-colors group-hover:text-[#147D64]" aria-hidden="true" />
      </span>
    </Link>
  );
}

export default function AdminOverviewPage() {
  const L = useL();
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminOverview");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const [range, setRange] = React.useState<OverviewRange>("7d");
  const [city, setCity] = React.useState<OverviewCity>("ALL");
  const [overview, setOverview] = React.useState<AdminOverview | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const requestCounterRef = React.useRef(0);
  const lastFetchedAtRef = React.useRef(0);

  const loadOverview = React.useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsRefreshing(true);
    try {
      const res = await getOverview({ range, city });
      if (requestId !== requestCounterRef.current) return;
      setOverview(res);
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
  }, [range, city, t, tErrors, tFields]);

  React.useEffect(() => {
    if (isAuthLoading || !user || user.role !== "ADMIN") return;
    let cancelled = false;
    const requestId = ++requestCounterRef.current;

    getOverview({ range, city })
      .then((res) => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setOverview(res);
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
  }, [isAuthLoading, user, range, city, t, tErrors, tFields]);

  React.useEffect(() => {
    if (isAuthLoading || !user || user.role !== "ADMIN") return;

    const refreshIfStale = () => {
      if (Date.now() - lastFetchedAtRef.current < FOCUS_REFRESH_THROTTLE_MS) return;
      void loadOverview();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isAuthLoading, user, loadOverview]);

  const formatNum = React.useCallback(
    (n: number, decimals: number = 0) =>
      new Intl.NumberFormat(numberLocale, {
        minimumFractionDigits: decimals > 0 ? 0 : 0,
        maximumFractionDigits: decimals,
      }).format(n),
    [numberLocale],
  );

  const formatCurrency = React.useCallback(
    (n: number) => `৳${formatNum(Math.round(n), 0)}`,
    [formatNum],
  );

  const formatDuration = React.useCallback(
    (hours: number | null) => {
      if (hours === null) return t("sections.quality.noCompletedPickups");
      if (hours < 1) {
        return t("sections.quality.completionMinutes", {
          minutes: formatNum(Math.max(1, Math.round(hours * 60)), 0),
        });
      }
      return t("sections.quality.completionHours", { hours: formatNum(hours, 1) });
    },
    [formatNum, t],
  );

  const formatDurationDelta = React.useCallback(
    (delta: NullablePeriodDelta) => {
      if (delta.delta === null || delta.value === null) return t("delta.noData");
      if (delta.delta === 0) return t("delta.noChange");
      if (Math.abs(delta.delta) < 1) {
        const roundedDeltaMins = Math.round(delta.delta * 60);
        if (roundedDeltaMins === 0) return t("delta.noChange");
        const minsDelta: NullablePeriodDelta = {
          value: Math.round(delta.value * 60),
          previous: delta.previous !== null ? Math.round(delta.previous * 60) : null,
          delta: roundedDeltaMins,
          deltaPercent: delta.deltaPercent,
        };
        return formatDeltaText(minsDelta, t, formatNum, {
          suffix: t("sections.quality.unitMinutes"),
          decimals: 0,
        });
      }
      return formatDeltaText(delta, t, formatNum, {
        suffix: t("sections.quality.unitHours"),
        decimals: 1,
      });
    },
    [formatNum, t],
  );

  if (isAuthLoading || (isLoading && !overview) || !user || user.role !== "ADMIN") {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-600">{t("loading")}</p>
      </PageContainer>
    );
  }

  const allAreasTag = overview && overview.meta.city !== "ALL" ? t("allAreasTag") : undefined;
  const supportUnreadTag =
    overview && overview.needsAttention.supportUnread > 0
      ? t("needsAttention.supportUnreadTag", {
          count: formatNum(overview.needsAttention.supportUnread),
        })
      : undefined;
  const supportTag = [supportUnreadTag, allAreasTag].filter(Boolean).join(" · ") || undefined;

  const pendingDealersCount = overview?.needsAttention.pendingDealers ?? 0;
  const pendingDealerTxCount = overview?.operations.dealerTransactions?.pendingCount ?? 0;

  const totalAttentionCount = overview
    ? overview.needsAttention.waitingNoOffer24h +
      overview.needsAttention.pastDateIncomplete +
      overview.needsAttention.pendingCollectors +
      pendingDealersCount +
      overview.needsAttention.openComplaints +
      overview.needsAttention.cashDisputes +
      overview.needsAttention.pendingWasteReviews +
      overview.needsAttention.supportOpen +
      overview.operations.handovers.pendingCount
    : 0;

  const updatedTimeLabel = overview
    ? new Date(overview.meta.generatedAt).toLocaleTimeString(numberLocale, {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Dhaka",
      })
    : null;

  const trendSeries = overview?.trends ?? [];
  const kgUnit = L("কেজি", "kg");
  const kgSuffix = ` ${kgUnit}`;
  const pillGroup = "inline-flex flex-wrap rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] rounded-full px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );

  // Waiting items, with what needs doing first.
  const attention = overview
    ? [
        { key: "complaints", href: "/admin/inbox?queue=complaints", label: t("needsAttention.openComplaints"), count: overview.needsAttention.openComplaints, severity: "error" as const },
        { key: "pastDate", href: city === "ALL" ? "/admin/pickups?attention=pastDateIncomplete" : `/admin/pickups?attention=pastDateIncomplete&city=${city}`, label: t("needsAttention.pastDateIncomplete"), count: overview.needsAttention.pastDateIncomplete, severity: "error" as const },
        { key: "disputes", href: "/admin/money?disputed=true", label: t("needsAttention.cashDisputes"), count: overview.needsAttention.cashDisputes, severity: "error" as const },
        { key: "support", href: "/admin/inbox?queue=support", label: t("needsAttention.supportOpen"), count: overview.needsAttention.supportOpen, severity: overview.needsAttention.supportUnread > 0 ? ("error" as const) : ("warning" as const), tag: supportTag },
        { key: "collectors", href: "/admin/people?status=PENDING", label: t("needsAttention.pendingCollectors"), count: overview.needsAttention.pendingCollectors, severity: "warning" as const },
        { key: "dealers", href: "/admin/dealers", label: L("যাচাইয়ের অপেক্ষায় ডিলার ও রিসাইক্লার", "Dealers and recyclers to verify"), count: pendingDealersCount, severity: "warning" as const },
        { key: "waste", href: "/admin/inbox?queue=wasteReviews", label: t("needsAttention.pendingWasteReviews"), count: overview.needsAttention.pendingWasteReviews, severity: "warning" as const, tag: allAreasTag },
        { key: "handovers", href: city === "ALL" ? "/admin/pickups?view=handovers&status=PENDING" : `/admin/pickups?view=handovers&status=PENDING&city=${city}`, label: t("needsAttention.pendingHandovers"), count: overview.operations.handovers.pendingCount, severity: "warning" as const },
        { key: "noOffer", href: "/admin/pickups?attention=waitingNoOffer24h", label: t("needsAttention.waitingNoOffer24h"), count: overview.needsAttention.waitingNoOffer24h, severity: "warning" as const, tag: !overview.pickups.waitingNoOffer24h.scopedToCity ? allAreasTag : undefined },
      ].sort((a, b) => Number(b.count > 0) - Number(a.count > 0))
    : [];

  return (
    <PageContainer className="py-6 lg:py-8">
      <div className="flex flex-col gap-6">
        <section className={portalType.headerCard}>
          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <h1 className={portalType.pageTitle}>{t("pageTitle")}</h1>
              <p className={portalType.pageIntro}>{t("pageSubtitle")}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {updatedTimeLabel && <span className="text-caption tabular-nums text-neutral-500">{t("updatedAt", { time: updatedTimeLabel })}</span>}
              <button
                type="button"
                onClick={() => void loadOverview()}
                disabled={isRefreshing}
                aria-label={isRefreshing ? t("refreshing") : t("refresh")}
                title={t("refresh")}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60 focus:outline-none focus-visible:shadow-focus"
              >
                <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
            <div className={pillGroup} role="group" aria-label={t("ranges.label")}>
              {RANGES.map((item) => (
                <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)} className={pillBtn(range === item)}>
                  {t(`ranges.${item}`)}
                </button>
              ))}
            </div>
            <div className={pillGroup} role="group" aria-label={t("cities.label")}>
              {CITIES.map((item) => (
                <button key={item} type="button" aria-pressed={city === item} onClick={() => setCity(item)} className={pillBtn(city === item)}>
                  {t(`cities.${item}`)}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <ErrorBanner>
            <strong className="mr-2 font-semibold">{t("actionFailed")}:</strong>
            {error}
          </ErrorBanner>
        )}

        {overview && (
          <>
            {/* Headline numbers */}
            <section aria-label={L("মূল হিসাব", "Key numbers")} className={cn(SECTION, "grid grid-cols-2 overflow-hidden lg:grid-cols-5")}>
              {[
                {
                  key: "homes",
                  href: "/admin/people",
                  label: t("sections.people.households"),
                  value: formatNum(overview.people.households.total),
                  sub: L(`এই সময়ে নতুন ${formatNum(overview.people.households.newInPeriod.value)}`, `${formatNum(overview.people.households.newInPeriod.value)} new in period`),
                },
                {
                  key: "collectors",
                  href: "/admin/people",
                  label: t("sections.people.collectorsApproved"),
                  value: formatNum(overview.people.collectorsApproved.total),
                  sub: L(`এই সময়ে নতুন ${formatNum(overview.people.collectorsApproved.newInPeriod.value)}`, `${formatNum(overview.people.collectorsApproved.newInPeriod.value)} new in period`),
                },
                {
                  key: "dealers",
                  href: "/admin/dealers",
                  label: L("ডিলার ও রিসাইক্লার", "Dealers & recyclers"),
                  value: formatNum(overview.people.dealersApproved?.total ?? 0),
                  sub: L(
                    `${formatNum(overview.people.dealersApproved?.recyclersCount ?? 0)} রিসাইক্লার · ${formatNum(overview.people.dealersApproved?.scrapDealersCount ?? 0)} ডিলার`,
                    `${formatNum(overview.people.dealersApproved?.recyclersCount ?? 0)} recyclers · ${formatNum(overview.people.dealersApproved?.scrapDealersCount ?? 0)} dealers`,
                  ),
                },
                {
                  key: "inflight",
                  href: "/admin/pickups",
                  label: t("sections.operations.activePickups"),
                  value: formatNum(overview.operations.inFlightPickups.total),
                  sub: L(`কালেক্টরদের কাছে ${formatNum(overview.operations.collectorStock.totalKg, 1)} কেজি`, `${formatNum(overview.operations.collectorStock.totalKg, 1)} kg with collectors`),
                },
                {
                  key: "done",
                  href: "/admin/pickups",
                  label: t("sections.pickups.completed"),
                  value: formatNum(overview.pickups.completed.value),
                  sub: L(`${formatNum(overview.scrap.totalKg.value, 1)} কেজি সংগ্রহ`, `${formatNum(overview.scrap.totalKg.value, 1)} kg collected`),
                },
              ].map((k, i) => (
                <Link
                  key={k.key}
                  href={k.href}
                  className={cn(
                    "group block border-neutral-100 px-5 py-5 transition-colors hover:bg-[#F8FCFA] sm:px-6",
                    i % 2 === 0 && "border-r",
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

            {/* Needs attention: one list, waiting items first */}
            <section aria-labelledby="needs-attention-heading" className={SECTION}>
              <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5 sm:px-6 sm:pt-6">
                <div className="min-w-0">
                  <h2 id="needs-attention-heading" className={portalType.sectionTitle}>{t("needsAttention.title")}</h2>
                  <p className={portalType.sectionIntro}>
                    {totalAttentionCount === 0
                      ? t("needsAttention.allClear")
                      : L(`মোট ${formatNum(totalAttentionCount)}টি কাজ অপেক্ষায়`, `${formatNum(totalAttentionCount)} items waiting`)}
                  </p>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-x-8 px-5 pb-3 sm:px-6 md:grid-cols-2 xl:grid-cols-3 [&>a]:border-b [&>a]:border-neutral-100">
                {attention.map((a) => (
                  <AttentionLink key={a.key} href={a.href} label={a.label} count={a.count} formattedCount={formatNum(a.count)} severity={a.severity} tag={a.tag} />
                ))}
              </div>
            </section>

            {/* Trend + where the scrap went */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <section className={cn(SECTION, "flex flex-col xl:col-span-8")}>
                <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                  <div className="min-w-0">
                    <h2 className={portalType.sectionTitle}>{L("শেষ ১৪ দিনের সংগ্রহ", "Collection, last 14 days")}</h2>
                    <p className={portalType.sectionIntro}>{L("প্রতিদিনের যাচাই করা ওজন (কেজি)", "Verified weight collected each day (kg)")}</p>
                  </div>
                  <Link href="/admin/analytics" className="inline-flex shrink-0 items-center gap-1 text-body-sm font-semibold text-[#147D64] hover:underline">
                    {L("বিশ্লেষণ", "Analytics")}
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
                <div className="h-[240px] px-3 pb-4 pt-4 sm:px-4 xl:h-auto xl:min-h-[240px] xl:flex-1">
                  {trendSeries.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="adminVolumeFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#147D64" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F0EC" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(val: string) => {
                            const d = new Date(`${val}T00:00:00+06:00`);
                            return Number.isNaN(d.getTime()) ? val : d.toLocaleDateString(numberLocale, { month: "short", day: "numeric" });
                          }}
                          tick={{ fontSize: 12, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                          dy={8}
                          minTickGap={16}
                        />
                        <YAxis tickFormatter={(val: number) => formatNum(val, 1)} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                        <RechartsTooltip
                          contentStyle={{ borderRadius: "12px", border: "1px solid #D4ECE0", fontSize: "13px" }}
                          formatter={(value: unknown, _name: unknown, item: { payload?: { completedCount?: number } }) => [
                            L(
                              `${formatNum(Number(value ?? 0), 1)} কেজি (${formatNum(item?.payload?.completedCount ?? 0)}টি পিকআপ)`,
                              `${formatNum(Number(value ?? 0), 1)} kg (${formatNum(item?.payload?.completedCount ?? 0)} pickups)`,
                            ),
                            L("সংগ্রহ", "Collected"),
                          ]}
                        />
                        <Area type="monotone" dataKey="weightKg" stroke="#147D64" strokeWidth={2} fillOpacity={1} fill="url(#adminVolumeFill)" dot={false} activeDot={{ r: 4, fill: "#147D64", stroke: "#FFFFFF", strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-body-sm text-neutral-500">{L("এখনো কোনো তথ্য নেই।", "No collection data yet.")}</div>
                  )}
                </div>
              </section>

              <section className={cn(SECTION, "xl:col-span-4")}>
                <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
                  <div className="min-w-0">
                    <h2 className={portalType.sectionTitle}>{L("মাল কোথায় গেল", "Where the scrap went")}</h2>
                    <p className={portalType.sectionIntro}>{L("এই সময়ে যাচাই করা হস্তান্তর", "Verified transfers in this period")}</p>
                  </div>
                </div>
                <dl className="mt-2 divide-y divide-neutral-100 px-5 pb-2 sm:px-6">
                  <LedgerRow
                    label={L("রিসাইক্লারের কাছে বিক্রি", "Sold to recyclers")}
                    subText={L("পথ ক · প্রক্রিয়াকরণ নিশ্চিত নয়", "Pathway A · processing not confirmed")}
                    value={`${formatNum(overview.operations.dealerTransactions?.verifiedRecycledKg ?? 0, 1)}${kgSuffix}`}
                  />
                  <LedgerRow
                    label={L("ভাঙারি ডিলারের কাছে বিক্রি", "Sold to scrap dealers")}
                    subText={L(
                      `পথ ক · ${formatNum(pendingDealerTxCount)}টি অপেক্ষমাণ`,
                      `Pathway A · ${formatNum(pendingDealerTxCount)} pending`,
                    )}
                    value={`${formatNum(overview.operations.dealerTransactions?.aggregatedTradedKg ?? 0, 1)}${kgSuffix}`}
                  />
                  <LedgerRow
                    label={L("সিটি কর্পোরেশনে হস্তান্তর", "Handed to the city")}
                    subText={L(`পথ খ · ${formatNum(overview.operations.handovers.pendingKg, 1)} কেজি অপেক্ষমাণ`, `Pathway B · ${formatNum(overview.operations.handovers.pendingKg, 1)} kg pending`)}
                    value={`${formatNum(overview.operations.handovers.acceptedKgInPeriod.value, 1)}${kgSuffix}`}
                    deltaText={formatDeltaText(overview.operations.handovers.acceptedKgInPeriod, t, formatNum, { suffix: kgSuffix, decimals: 1 })}
                    deltaClassName={deltaToneClass(overview.operations.handovers.acceptedKgInPeriod.delta)}
                  />
                  <LedgerRow
                    label={L("সরকারি সংগ্রহ কার্যক্রম", "Government programs")}
                    subText={L(
                      `${formatNum(overview.operations.governmentPrograms?.activeCount ?? 0)}টি চলমান · ${formatNum(overview.people.governmentAccounts?.total ?? 0)}টি সরকারি অ্যাকাউন্ট`,
                      `${formatNum(overview.operations.governmentPrograms?.activeCount ?? 0)} active · ${formatNum(overview.people.governmentAccounts?.total ?? 0)} government accounts`,
                    )}
                    value={`${formatNum(overview.operations.governmentPrograms?.totalCollectedKg ?? 0, 1)} / ${formatNum(overview.operations.governmentPrograms?.totalTargetKg ?? 0, 0)}${kgSuffix}`}
                  />
                </dl>
              </section>
            </div>

            {/* Details: only figures not shown above */}
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
              <LedgerSection title={t("sections.pickups.title")}>
                <LedgerRow
                  label={t("sections.pickups.requested")}
                  value={formatNum(overview.pickups.requested.value)}
                  deltaText={formatDeltaText(overview.pickups.requested, t, formatNum)}
                  deltaClassName={deltaToneClass(overview.pickups.requested.delta)}
                />
                <LedgerRow
                  label={t("sections.pickups.cancelled")}
                  value={formatNum(overview.pickups.cancelled.value)}
                  valueTone={overview.pickups.cancelled.value > 0 ? "error" : "neutral"}
                  deltaText={formatDeltaText(overview.pickups.cancelled, t, formatNum)}
                  deltaClassName={deltaToneClass(overview.pickups.cancelled.delta, true)}
                />
                <LedgerRow
                  label={t("sections.pickups.completionRate")}
                  value={`${formatNum(overview.pickups.completionRatePercent.value, 1)}%`}
                  deltaText={formatDeltaText(overview.pickups.completionRatePercent, t, formatNum, { suffix: "%", decimals: 1 })}
                  deltaClassName={deltaToneClass(overview.pickups.completionRatePercent.delta)}
                />
                <LedgerRow
                  label={t("sections.operations.activePickups")}
                  subText={t("sections.operations.activeBreakdown", {
                    pending: formatNum(overview.operations.inFlightPickups.pending),
                    assigned: formatNum(overview.operations.inFlightPickups.assigned),
                    enRoute: formatNum(overview.operations.inFlightPickups.enRoute),
                    arrived: formatNum(overview.operations.inFlightPickups.arrived),
                    verifyingWeights: formatNum(overview.operations.inFlightPickups.verifyingWeights),
                  })}
                  value={formatNum(overview.operations.inFlightPickups.total)}
                />
                <LedgerRow
                  label={t("sections.operations.stoppedPickups")}
                  value={formatNum(overview.operations.inFlightPickups.stoppedCount)}
                  valueTone={overview.operations.inFlightPickups.stoppedCount > 0 ? "warning" : "neutral"}
                />
                <LedgerRow
                  label={t("sections.operations.collectorStock")}
                  subText={t("sections.operations.collectorStockSub", { count: formatNum(overview.operations.collectorStock.collectorsWithStock) })}
                  value={`${formatNum(overview.operations.collectorStock.totalKg, 1)}${kgSuffix}`}
                />
              </LedgerSection>

              <LedgerSection title={t("sections.money.title")}>
                <LedgerRow
                  label={t("sections.money.paidBdt")}
                  subText={t("sections.money.payoutCountSub", { count: formatNum(overview.money.paidCount.value) })}
                  value={formatCurrency(overview.money.paidBdt.value)}
                  deltaText={formatDeltaText(overview.money.paidBdt, t, formatNum, { prefix: "৳" })}
                  deltaClassName={deltaToneClass(overview.money.paidBdt.delta)}
                />
                <LedgerRow
                  label={L("ডিলার ও রিসাইক্লারের কেনা", "Dealer and recycler purchases")}
                  subText={L(
                    `${formatNum(overview.operations.dealerTransactions?.acceptedCountInPeriod.value ?? 0)}টি যাচাই করা কেনা`,
                    `${formatNum(overview.operations.dealerTransactions?.acceptedCountInPeriod.value ?? 0)} verified purchases`,
                  )}
                  value={formatCurrency(overview.operations.dealerTransactions?.acceptedValueBdtInPeriod.value ?? 0)}
                />
                <LedgerRow
                  label={t("sections.money.avgBdtPerPickup")}
                  value={formatCurrency(overview.money.avgBdtPerPickup.value)}
                  deltaText={formatDeltaText(overview.money.avgBdtPerPickup, t, formatNum, { prefix: "৳" })}
                  deltaClassName={deltaToneClass(overview.money.avgBdtPerPickup.delta)}
                />
                <LedgerRow
                  label={t("sections.money.onlineVsCash")}
                  subText={t("sections.money.onlineVsCashSub", {
                    online: formatNum(overview.money.onlineVsCash.onlineBdt),
                    onlineCount: formatNum(overview.money.onlineVsCash.onlineCount),
                    cash: formatNum(overview.money.onlineVsCash.cashBdt),
                    cashCount: formatNum(overview.money.onlineVsCash.cashCount),
                  })}
                  value={t("sections.money.onlineVsCashValue", {
                    onlinePct: formatNum(overview.money.onlineVsCash.onlinePercent, 1),
                    cashPct: formatNum(overview.money.onlineVsCash.cashPercent, 1),
                  })}
                />
                <LedgerRow
                  label={t("sections.money.pendingPayments")}
                  value={t("sections.money.pendingPaymentsValue", {
                    count: formatNum(overview.money.pendingPayments.count),
                    amount: formatNum(overview.money.pendingPayments.amountBdt),
                  })}
                  valueTone={overview.money.pendingPayments.count > 0 ? "warning" : "neutral"}
                />
              </LedgerSection>

              <LedgerSection title={t("sections.scrap.title")}>
                <LedgerRow
                  label={t("sections.scrap.totalKg")}
                  value={`${formatNum(overview.scrap.totalKg.value, 1)}${kgSuffix}`}
                  deltaText={formatDeltaText(overview.scrap.totalKg, t, formatNum, { suffix: kgSuffix, decimals: 1 })}
                  deltaClassName={deltaToneClass(overview.scrap.totalKg.delta)}
                />
                {overview.scrap.byCategory.length === 0 ? (
                  <p className="py-3 text-body-sm text-neutral-500">{t("sections.scrap.empty")}</p>
                ) : (
                  overview.scrap.byCategory.map((row) => (
                    <div key={row.category} className="py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <MaterialCategorySticker category={row.category} className="h-6 w-7 shrink-0" />
                          <span className="truncate text-body-sm text-neutral-800">
                            {KNOWN_SCRAP_CATEGORIES.has(row.category) ? t(`sections.scrap.categories.${row.category}` as Parameters<typeof t>[0]) : row.category}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-body-sm tabular-nums">
                          <span className="font-semibold text-neutral-900">{formatNum(row.kg, 1)}{kgSuffix}</span>
                          <span className="ml-2 text-caption text-neutral-500">{formatNum(row.percent, 1)}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(2, Math.min(100, row.percent))}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </LedgerSection>

              <LedgerSection title={t("sections.quality.title")}>
                <LedgerRow
                  label={t("sections.quality.averageRating")}
                  subText={
                    overview.quality.averageRating.overall !== null
                      ? t("sections.quality.ratingOverallSub", {
                          value: formatNum(overview.quality.averageRating.overall, 2),
                          count: formatNum(overview.quality.averageRating.overallCount),
                        })
                      : undefined
                  }
                  value={
                    overview.quality.averageRating.value !== null
                      ? t("sections.quality.ratingValue", {
                          value: formatNum(overview.quality.averageRating.value, 2),
                          count: formatNum(overview.quality.averageRating.countInPeriod),
                        })
                      : t("sections.quality.ratingEmpty")
                  }
                  deltaText={formatDeltaText(overview.quality.averageRating, t, formatNum, { decimals: 2 })}
                  deltaClassName={deltaToneClass(overview.quality.averageRating.delta)}
                />
                <LedgerRow
                  label={L("এই সময়ে নতুন অভিযোগ", "Complaints filed in period")}
                  value={formatNum(overview.quality.complaintsFiledInPeriod.value)}
                  deltaText={formatDeltaText(overview.quality.complaintsFiledInPeriod, t, formatNum)}
                  deltaClassName={deltaToneClass(overview.quality.complaintsFiledInPeriod.delta, true)}
                />
                <LedgerRow
                  label={t("sections.quality.avgCompletionTime")}
                  value={formatDuration(overview.quality.averageCompletionHours.value)}
                  deltaText={formatDurationDelta(overview.quality.averageCompletionHours)}
                  deltaClassName={deltaToneClass(overview.quality.averageCompletionHours.delta, true)}
                />
              </LedgerSection>

              <LedgerSection title={t("sections.platformCost.title")} tag={!overview.platformCost.scopedToCity ? allAreasTag : undefined} className="xl:col-span-2">
                <div className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
                  <div className="divide-y divide-neutral-100">
                    <LedgerRow
                      label={t("sections.platformCost.aiScansPeriod")}
                      value={formatNum(overview.platformCost.aiScansInPeriod.value)}
                      deltaText={formatDeltaText(overview.platformCost.aiScansInPeriod, t, formatNum)}
                    />
                    <LedgerRow
                      label={t("sections.platformCost.aiScansTodayMonth")}
                      value={t("sections.platformCost.todayMonthValue", {
                        today: formatNum(overview.platformCost.aiScansToday),
                        month: formatNum(overview.platformCost.aiScansThisMonth),
                      })}
                    />
                  </div>
                  <div className="divide-y divide-neutral-100">
                    <LedgerRow
                      label={t("sections.platformCost.photoUploadsPeriod")}
                      value={formatNum(overview.platformCost.photoUploadsInPeriod.value)}
                      deltaText={formatDeltaText(overview.platformCost.photoUploadsInPeriod, t, formatNum)}
                    />
                    <LedgerRow label={t("sections.platformCost.photoUploadsMonth")} value={formatNum(overview.platformCost.photoUploadsThisMonth)} />
                  </div>
                </div>
              </LedgerSection>
            </div>
          </>
        )}
      </div>
    </PageContainer>
  );
}
