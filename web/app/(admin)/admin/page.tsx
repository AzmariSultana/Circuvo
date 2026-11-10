"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, ArrowUpRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getOverview,
  type AdminOverview,
  type OverviewCity,
  type OverviewRange,
  type PeriodDelta,
  type NullablePeriodDelta,
} from "@/lib/api/admin";
import { PageHeader } from "@/components/PageHeader";
import { resolveApiError } from "@/lib/apiError";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";

const RANGES: OverviewRange[] = ["today", "7d", "30d"];
const CITIES: OverviewCity[] = ["ALL", "DNCC", "DSCC"];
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

function LedgerSection({
  title,
  tag,
  children,
}: {
  title: string;
  tag?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-3">
        <h2 className="text-h4 font-semibold text-neutral-900">{title}</h2>
        {tag && (
          <span className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-caption font-medium text-neutral-600">
            {tag}
          </span>
        )}
      </div>
      <dl className="divide-y divide-neutral-200">{children}</dl>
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
    success: "text-success-700",
  }[valueTone];

  return (
    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="min-w-0 text-body-sm font-medium text-neutral-700">
        <div>{label}</div>
        {subText && <div className="text-caption text-neutral-600 mt-1">{subText}</div>}
      </dt>
      <dd className="shrink-0 sm:text-right">
        <div className={cn("font-data tabular-nums text-data-base font-semibold", valueToneClass)}>
          {value}
        </div>
        {deltaText && (
          <div className={cn("font-data tabular-nums text-caption mt-1", deltaClassName ?? "text-neutral-600")}>
            {deltaText}
          </div>
        )}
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
  const badgeClasses = !active
    ? "bg-neutral-100 text-neutral-700 border-neutral-200"
    : severity === "error"
      ? "bg-error-50 text-error-700 border-error-500"
      : "bg-warning-50 text-warning-700 border-warning-500";

  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-[48px] items-center justify-between gap-3 rounded-lg border px-4 py-2 transition-colors focus:outline-none focus-visible:shadow-focus",
        active
          ? "border-neutral-300 bg-white hover:bg-neutral-50"
          : "border-neutral-200 bg-neutral-50 hover:bg-white",
      )}
    >
      <span className="flex min-w-0 items-center gap-2 text-body-sm font-medium text-neutral-900">
        <span className="truncate">{label}</span>
        {tag && (
          <span className="shrink-0 rounded border border-neutral-200 bg-white px-2 py-0 text-caption text-neutral-600">
            {tag}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            "inline-flex min-w-[36px] items-center justify-center rounded-md border px-2 py-1 font-data tabular-nums text-data-sm font-semibold",
            badgeClasses,
          )}
        >
          {formattedCount}
        </span>
        <ArrowUpRight className="h-4 w-4 text-neutral-600" aria-hidden="true" />
      </span>
    </Link>
  );
}

export default function AdminOverviewPage() {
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

  const loadOverview = React.useCallback(
    async () => {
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
    },
    [range, city, t, tErrors, tFields],
  );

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

  const totalAttentionCount = overview
    ? overview.needsAttention.waitingNoOffer24h +
      overview.needsAttention.pastDateIncomplete +
      overview.needsAttention.pendingCollectors +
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

  return (
    <PageContainer className="py-6 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 mb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} className="mb-0" />
          <div className="flex flex-wrap items-center gap-3">
            {updatedTimeLabel && (
              <span className="font-data tabular-nums text-caption text-neutral-600">
                {t("updatedAt", { time: updatedTimeLabel })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={isRefreshing}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50 disabled:opacity-60 focus:outline-none focus-visible:shadow-focus"
            >
              <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
              <span>{isRefreshing ? t("refreshing") : t("refresh")}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("ranges.label")}>
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={range === item}
                onClick={() => setRange(item)}
                className={cn(
                  "min-h-[48px] rounded-lg border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  range === item
                    ? "border-role-admin-700 bg-role-admin-700 text-white"
                    : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                )}
              >
                {t(`ranges.${item}`)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("cities.label")}>
            {CITIES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={city === item}
                onClick={() => setCity(item)}
                className={cn(
                  "min-h-[48px] rounded-lg border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  city === item
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                )}
              >
                {t(`cities.${item}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <ErrorBanner className="mb-6">
          <strong className="font-semibold mr-2">{t("actionFailed")}:</strong>
          {error}
        </ErrorBanner>
      )}

      {overview && (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="needs-attention-heading" className="rounded-lg border border-neutral-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <h2 id="needs-attention-heading" className="text-h4 font-semibold text-neutral-900">
                  {t("needsAttention.title")}
                </h2>
                <p className="text-caption text-neutral-600">{t("needsAttention.subtitle")}</p>
              </div>
              {totalAttentionCount === 0 && (
                <span className="text-caption font-medium text-success-700">{t("needsAttention.allClear")}</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              <AttentionLink
                href="/admin/pickups?attention=waitingNoOffer24h"
                label={t("needsAttention.waitingNoOffer24h")}
                count={overview.needsAttention.waitingNoOffer24h}
                formattedCount={formatNum(overview.needsAttention.waitingNoOffer24h)}
                severity="warning"
                tag={!overview.pickups.waitingNoOffer24h.scopedToCity ? allAreasTag : undefined}
              />
              <AttentionLink
                href={
                  city === "ALL"
                    ? "/admin/pickups?attention=pastDateIncomplete"
                    : `/admin/pickups?attention=pastDateIncomplete&city=${city}`
                }
                label={t("needsAttention.pastDateIncomplete")}
                count={overview.needsAttention.pastDateIncomplete}
                formattedCount={formatNum(overview.needsAttention.pastDateIncomplete)}
                severity="error"
              />
              <AttentionLink
                href="/admin/people?status=PENDING"
                label={t("needsAttention.pendingCollectors")}
                count={overview.needsAttention.pendingCollectors}
                formattedCount={formatNum(overview.needsAttention.pendingCollectors)}
                severity="warning"
              />
              <AttentionLink
                href="/admin/inbox?queue=complaints"
                label={t("needsAttention.openComplaints")}
                count={overview.needsAttention.openComplaints}
                formattedCount={formatNum(overview.needsAttention.openComplaints)}
                severity="error"
              />
              <AttentionLink
                href="/admin/money?disputed=true"
                label={t("needsAttention.cashDisputes")}
                count={overview.needsAttention.cashDisputes}
                formattedCount={formatNum(overview.needsAttention.cashDisputes)}
                severity="error"
              />
              <AttentionLink
                href="/admin/inbox?queue=wasteReviews"
                label={t("needsAttention.pendingWasteReviews")}
                count={overview.needsAttention.pendingWasteReviews}
                formattedCount={formatNum(overview.needsAttention.pendingWasteReviews)}
                severity="warning"
                tag={allAreasTag}
              />
              <AttentionLink
                href="/admin/inbox?queue=support"
                label={t("needsAttention.supportOpen")}
                count={overview.needsAttention.supportOpen}
                formattedCount={formatNum(overview.needsAttention.supportOpen)}
                severity={overview.needsAttention.supportUnread > 0 ? "error" : "warning"}
                tag={supportTag}
              />
              <AttentionLink
                href={
                  city === "ALL"
                    ? "/admin/pickups?view=handovers&status=PENDING"
                    : `/admin/pickups?view=handovers&status=PENDING&city=${city}`
                }
                label={t("needsAttention.pendingHandovers")}
                count={overview.operations.handovers.pendingCount}
                formattedCount={formatNum(overview.operations.handovers.pendingCount)}
                severity="warning"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            <div className="xl:col-span-2">
              <LedgerSection title={t("sections.operations.title")}>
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
                  subText={t("sections.operations.collectorStockSub", {
                    count: formatNum(overview.operations.collectorStock.collectorsWithStock),
                  })}
                  value={`${formatNum(overview.operations.collectorStock.totalKg, 1)} kg`}
                />
                <LedgerRow
                  label={t("sections.operations.pendingHandovers")}
                  subText={t("sections.operations.pendingHandoversSub", {
                    kg: formatNum(overview.operations.handovers.pendingKg, 1),
                  })}
                  value={
                    <Link
                      href={
                        city === "ALL"
                          ? "/admin/pickups?view=handovers&status=PENDING"
                          : `/admin/pickups?view=handovers&status=PENDING&city=${city}`
                      }
                      className="inline-flex items-center gap-2 hover:underline focus:outline-none focus-visible:shadow-focus rounded"
                    >
                      <span>{formatNum(overview.operations.handovers.pendingCount)}</span>
                      <span className="font-body text-caption font-semibold text-role-admin-700">
                        {t("sections.operations.reviewHandoversLink")}
                      </span>
                    </Link>
                  }
                  valueTone={overview.operations.handovers.pendingCount > 0 ? "warning" : "neutral"}
                />
                <LedgerRow
                  label={t("sections.operations.acceptedHandovers")}
                  value={`${formatNum(overview.operations.handovers.acceptedKgInPeriod.value, 1)} kg`}
                  valueTone="success"
                  deltaText={formatDeltaText(overview.operations.handovers.acceptedKgInPeriod, t, formatNum, {
                    suffix: " kg",
                    decimals: 1,
                  })}
                  deltaClassName={deltaToneClass(overview.operations.handovers.acceptedKgInPeriod.delta)}
                />
              </LedgerSection>
            </div>
            <LedgerSection title={t("sections.people.title")}>
              <LedgerRow
                label={t("sections.people.households")}
                subText={t("sections.people.newInPeriod", {
                  count: formatNum(overview.people.households.newInPeriod.value),
                })}
                value={
                  <span className="inline-flex items-center gap-2">
                    {!overview.people.households.scopedToCity && allAreasTag && (
                      <span className="font-body text-caption font-normal text-neutral-600">({allAreasTag})</span>
                    )}
                    <span>{formatNum(overview.people.households.total)}</span>
                  </span>
                }
                deltaText={formatDeltaText(overview.people.households.newInPeriod, t, formatNum)}
                deltaClassName={deltaToneClass(overview.people.households.newInPeriod.delta)}
              />
              <LedgerRow
                label={t("sections.people.collectorsApproved")}
                subText={t("sections.people.newInPeriod", {
                  count: formatNum(overview.people.collectorsApproved.newInPeriod.value),
                })}
                value={formatNum(overview.people.collectorsApproved.total)}
                deltaText={formatDeltaText(overview.people.collectorsApproved.newInPeriod, t, formatNum)}
                deltaClassName={deltaToneClass(overview.people.collectorsApproved.newInPeriod.delta)}
              />
              <LedgerRow
                label={t("sections.people.collectorsWaiting")}
                value={formatNum(overview.people.collectorsWaitingApproval)}
                valueTone={overview.people.collectorsWaitingApproval > 0 ? "warning" : "neutral"}
              />
            </LedgerSection>

            <LedgerSection title={t("sections.pickups.title")}>
              <LedgerRow
                label={t("sections.pickups.requested")}
                value={formatNum(overview.pickups.requested.value)}
                deltaText={formatDeltaText(overview.pickups.requested, t, formatNum)}
                deltaClassName={deltaToneClass(overview.pickups.requested.delta)}
              />
              <LedgerRow
                label={t("sections.pickups.completed")}
                value={formatNum(overview.pickups.completed.value)}
                valueTone="success"
                deltaText={formatDeltaText(overview.pickups.completed, t, formatNum)}
                deltaClassName={deltaToneClass(overview.pickups.completed.delta)}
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
                deltaText={formatDeltaText(overview.pickups.completionRatePercent, t, formatNum, {
                  suffix: "%",
                  decimals: 1,
                })}
                deltaClassName={deltaToneClass(overview.pickups.completionRatePercent.delta)}
              />
              <LedgerRow
                label={t("sections.pickups.waitingNoOffer24h")}
                subText={!overview.pickups.waitingNoOffer24h.scopedToCity ? allAreasTag : undefined}
                value={formatNum(overview.pickups.waitingNoOffer24h.count)}
                valueTone={overview.pickups.waitingNoOffer24h.count > 0 ? "warning" : "neutral"}
              />
              <LedgerRow
                label={t("sections.pickups.pastDateIncomplete")}
                value={formatNum(overview.pickups.pastDateIncomplete)}
                valueTone={overview.pickups.pastDateIncomplete > 0 ? "error" : "neutral"}
              />
            </LedgerSection>

            <LedgerSection title={t("sections.scrap.title")}>
              <LedgerRow
                label={t("sections.scrap.totalKg")}
                value={`${formatNum(overview.scrap.totalKg.value, 1)} kg`}
                deltaText={formatDeltaText(overview.scrap.totalKg, t, formatNum, {
                  suffix: " kg",
                  decimals: 1,
                })}
                deltaClassName={deltaToneClass(overview.scrap.totalKg.delta)}
              />
              <LedgerRow
                label={t("sections.scrap.co2Saved")}
                value={`${formatNum(overview.scrap.co2SavedKg.value, 1)} kg`}
                deltaText={formatDeltaText(overview.scrap.co2SavedKg, t, formatNum, {
                  suffix: " kg",
                  decimals: 1,
                })}
                deltaClassName={deltaToneClass(overview.scrap.co2SavedKg.delta)}
              />
              <div className="px-4 py-3">
                {overview.scrap.byCategory.length === 0 ? (
                  <p className="text-body-sm text-neutral-600">{t("sections.scrap.empty")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 text-caption font-semibold text-neutral-600">
                          <th className="py-2 pr-3 font-semibold">{t("sections.scrap.categoryHeading")}</th>
                          <th className="py-2 px-3 text-right font-semibold">{t("sections.scrap.weightHeading")}</th>
                          <th className="py-2 pl-3 text-right font-semibold">{t("sections.scrap.shareHeading")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {overview.scrap.byCategory.map((row) => (
                          <tr key={row.category} className="text-body-sm text-neutral-900">
                            <td className="py-2 pr-3 font-medium">
                              {KNOWN_SCRAP_CATEGORIES.has(row.category)
                                ? t(`sections.scrap.categories.${row.category}` as Parameters<typeof t>[0])
                                : row.category}
                            </td>
                            <td className="py-2 px-3 text-right font-data tabular-nums font-medium">
                              {formatNum(row.kg, 1)} kg
                            </td>
                            <td className="py-2 pl-3 text-right font-data tabular-nums text-neutral-700">
                              {formatNum(row.percent, 1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </LedgerSection>

            <LedgerSection title={t("sections.money.title")}>
              <LedgerRow
                label={t("sections.money.paidBdt")}
                subText={t("sections.money.payoutCountSub", {
                  count: formatNum(overview.money.paidCount.value),
                })}
                value={formatCurrency(overview.money.paidBdt.value)}
                valueTone="success"
                deltaText={formatDeltaText(overview.money.paidBdt, t, formatNum, { prefix: "৳" })}
                deltaClassName={deltaToneClass(overview.money.paidBdt.delta)}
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
              <LedgerRow
                label={t("sections.money.cashDisputes")}
                subText={t("sections.money.cashDisputesInPeriod", {
                  count: formatNum(overview.money.cashDisputes.inPeriod.value),
                })}
                value={t("sections.money.cashDisputesValue", {
                  open: formatNum(overview.money.cashDisputes.openCount),
                })}
                valueTone={overview.money.cashDisputes.openCount > 0 ? "error" : "neutral"}
                deltaText={formatDeltaText(overview.money.cashDisputes.inPeriod, t, formatNum)}
                deltaClassName={deltaToneClass(overview.money.cashDisputes.inPeriod.delta, true)}
              />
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
                label={t("sections.quality.openComplaints")}
                subText={t("sections.quality.complaintsFiledInPeriod", {
                  count: formatNum(overview.quality.complaintsFiledInPeriod.value),
                })}
                value={formatNum(overview.quality.openComplaints)}
                valueTone={overview.quality.openComplaints > 0 ? "error" : "neutral"}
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

            <LedgerSection
              title={t("sections.platformCost.title")}
              tag={!overview.platformCost.scopedToCity ? allAreasTag : undefined}
            >
              <LedgerRow
                label={t("sections.platformCost.aiScansPeriod")}
                value={formatNum(overview.platformCost.aiScansInPeriod.value)}
                deltaText={formatDeltaText(overview.platformCost.aiScansInPeriod, t, formatNum)}
                deltaClassName="text-neutral-600"
              />
              <LedgerRow
                label={t("sections.platformCost.aiScansTodayMonth")}
                value={t("sections.platformCost.todayMonthValue", {
                  today: formatNum(overview.platformCost.aiScansToday),
                  month: formatNum(overview.platformCost.aiScansThisMonth),
                })}
              />
              <LedgerRow
                label={t("sections.platformCost.photoUploadsPeriod")}
                value={formatNum(overview.platformCost.photoUploadsInPeriod.value)}
                deltaText={formatDeltaText(overview.platformCost.photoUploadsInPeriod, t, formatNum)}
                deltaClassName="text-neutral-600"
              />
              <LedgerRow
                label={t("sections.platformCost.photoUploadsMonth")}
                value={formatNum(overview.platformCost.photoUploadsThisMonth)}
              />
            </LedgerSection>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
