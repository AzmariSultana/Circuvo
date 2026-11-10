"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  Phone,
  Route,
  Search,
  Star,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { CollectorRecentFeedback } from "@/components/CollectorRecentFeedback";
import { ErrorBanner } from "@/components/ErrorBanner";
import { describeWhen } from "@/components/household/WhenPicker";
import {
  formatEstimatedWeightRange,
  listAssignedPickups,
  type PickupRequestSummary,
  type PickupStatus,
} from "@/lib/api/pickups";
import {
  getMyStats,
  resolveAvatarUrl,
  type CollectorStatsResponse,
} from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCollectorProfile } from "@/lib/collector/CollectorProfileContext";
import { orderNumber } from "@/lib/orderNumber";
import { usePickupStatusLabel } from "@/lib/pickupStatus";
import { cn, formatAddressParts } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const emptySubscribe = () => () => {};
const getServerGreeting = (): "morning" | "afternoon" | "evening" => "afternoon";

function computeDhakaGreetingKey(): "morning" | "afternoon" | "evening" {
  const h = new Date(Date.now() + DHAKA_OFFSET_MS).getUTCHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  return "evening";
}

function isDueTodayOrEarlier(iso: string): boolean {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return new Date(iso).getTime() <= endOfToday.getTime();
}

const IN_PROGRESS_STATUSES = new Set<PickupStatus>([
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
]);

const STATUS_BADGE_CLASSES: Record<PickupStatus, string> = {
  PENDING: "border-warning-500/30 bg-warning-50 text-warning-700",
  ASSIGNED: "border-role-collector-500/20 bg-role-collector-50 text-role-collector-700",
  EN_ROUTE: "border-role-collector-500/30 bg-role-collector-50 text-role-collector-700",
  ARRIVED: "border-role-collector-500/30 bg-role-collector-50 text-role-collector-900",
  VERIFYING_WEIGHTS: "border-warning-500/40 bg-warning-50 text-warning-700",
  COMPLETED: "border-success-500/30 bg-success-50 text-success-700",
  CANCELLED: "border-neutral-200 bg-neutral-100 text-neutral-600",
};

interface CollectorAlert {
  key: string;
  href: string;
  text: string;
  tone: "error" | "warning";
}

function HomeSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="h-[112px] rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[120px] rounded-2xl border border-neutral-200 bg-white p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white lg:col-span-8" />
          <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white lg:col-span-4" />
        </div>
      </div>
    </CollectorMain>
  );
}

export default function CollectorDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const { profile } = useCollectorProfile();
  const t = useTranslations("collectorDashboard");
  const tSell = useTranslations("sell");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCommon = useTranslations("common");
  const pickupStatusLabel = usePickupStatusLabel();
  const locale = useLocale();
  const numLocale = locale === "bn" ? "bn-BD" : "en-BD";

  const intFmt = React.useMemo(() => new Intl.NumberFormat(numLocale), [numLocale]);
  const decFmt = React.useMemo(
    () =>
      new Intl.NumberFormat(numLocale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [numLocale],
  );
  const ratingFmt = React.useMemo(
    () =>
      new Intl.NumberFormat(numLocale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [numLocale],
  );

  const greetingKey = React.useSyncExternalStore(
    emptySubscribe,
    computeDhakaGreetingKey,
    getServerGreeting,
  );

  const [stats, setStats] = React.useState<CollectorStatsResponse | null>(null);
  const [assignedPickups, setAssignedPickups] = React.useState<PickupRequestSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    return Promise.allSettled([getMyStats(), listAssignedPickups({ limit: 10 })])
      .then(([statsRes, assignedRes]) => {
        if (statsRes.status === "fulfilled") {
          setStats(statsRes.value);
        } else {
          setLoadError(resolveApiError(statsRes.reason, tErrors, tFields, t("statsLoadError")));
        }

        if (assignedRes.status === "fulfilled") {
          setAssignedPickups(assignedRes.value.items);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    if (!user) return;
    void loadDashboard();
  }, [user, loadDashboard]);

  if (isAuthLoading) {
    return <HomeSkeleton label={t("loading")} />;
  }

  if (!user) return null;

  const firstName = profile?.fullName?.trim().split(" ")[0] || t("defaultName");
  const summary = stats?.summary;
  const averageRating = profile?.collectorProfile?.averageRating ?? null;
  const totalRatings = profile?.collectorProfile?.totalRatings ?? 0;

  const activeAssigned = assignedPickups.filter(
    (p) => p.status !== "COMPLETED" && p.status !== "CANCELLED",
  );
  const sortedActive = [...activeAssigned].sort((a, b) => {
    const aLive = IN_PROGRESS_STATUSES.has(a.status) ? 0 : isDueTodayOrEarlier(a.pickupDate) ? 1 : 2;
    const bLive = IN_PROGRESS_STATUSES.has(b.status) ? 0 : isDueTodayOrEarlier(b.pickupDate) ? 1 : 2;
    if (aLive !== bLive) return aLive - bLive;
    return new Date(a.pickupDate).getTime() - new Date(b.pickupDate).getTime();
  });
  const nextPickup = sortedActive[0] ?? null;
  const hasDueWork =
    (summary?.activePickupsCount ?? 0) > 0 ||
    sortedActive.some((p) => IN_PROGRESS_STATUSES.has(p.status) || isDueTodayOrEarlier(p.pickupDate));

  const alerts: CollectorAlert[] = [];
  if ((summary?.disputedPaymentsCount ?? 0) > 0) {
    alerts.push({
      key: "disputed-payments",
      href: "/collector/payment-history?tab=payments",
      text: t("alerts.disputedPayments", { count: summary?.disputedPaymentsCount ?? 0 }),
      tone: "error",
    });
  }
  if ((summary?.awaitingPaymentCount ?? 0) > 0) {
    alerts.push({
      key: "awaiting-payment",
      href: "/collector/payment-history?tab=payments",
      text: t("alerts.unpaidPickups", { count: summary?.awaitingPaymentCount ?? 0 }),
      tone: "warning",
    });
  }
  if ((summary?.pendingHandoverKg ?? 0) > 0) {
    alerts.push({
      key: "pending-handover",
      href: "/collector/stock",
      text: t("alerts.pendingHandover", { kg: decFmt.format(summary?.pendingHandoverKg ?? 0) }),
      tone: "warning",
    });
  }
  if (profile?.latestRejectedProfileUpdate) {
    alerts.push({
      key: "rejected-profile",
      href: "/collector/profile",
      text: t("alerts.profileUpdateRejected"),
      tone: "warning",
    });
  }

  const rankedCategories = [...(stats?.categoryStats ?? [])]
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  const totalCategoryKg = rankedCategories.reduce((sum, item) => sum + item.weight, 0);
  const maxCategoryKg = rankedCategories[0]?.weight ?? 0;

  const categoryLabel = (category: string) =>
    isWasteCategory(category) ? tWaste(`${category}.label`) : category;

  return (
    <CollectorMain>
      {/* Hero Banner */}
      <section className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-h1 text-neutral-900 tracking-tight leading-tight">
            {t(`greeting.${greetingKey}`)}, {firstName}
          </h1>
          <p className="mt-1 max-w-2xl text-body-sm sm:text-body text-neutral-600">
            {t("greeting.subtitle")}
          </p>
        </div>

        <Link
          href={hasDueWork ? "/collector/route" : "/collector/jobs"}
          className="inline-flex min-h-[56px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-role-collector-700 px-6 text-body font-semibold text-white shadow-sm transition-colors hover:bg-role-collector-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-role-collector-500 focus-visible:ring-offset-2 lg:self-auto"
        >
          {hasDueWork ? (
            <>
              <Route className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t("hero.startPickups")}</span>
            </>
          ) : (
            <>
              <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t("hero.findJobs")}</span>
            </>
          )}
        </Link>
      </section>

      {loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="min-h-[48px] shrink-0 self-start rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50 sm:self-auto"
          >
            {tCommon("retry")}
          </button>
        </div>
      )}

      {/* Urgent Actions Strip */}
      {alerts.length > 0 && (
        <section
          aria-labelledby="collector-alerts-heading"
          className="rounded-2xl border border-warning-500/40 bg-warning-50 p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning-700" aria-hidden="true" />
            <h2 id="collector-alerts-heading" className="font-heading text-h4 font-semibold text-neutral-900">
              {t("alerts.title")}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {alerts.map((alert) => (
              <Link
                key={alert.key}
                href={alert.href}
                className={cn(
                  "flex min-h-[56px] items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-body-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50",
                  alert.tone === "error"
                    ? "border-error-500/40 hover:border-error-500"
                    : "border-warning-500/40 hover:border-warning-700",
                )}
              >
                <span>{alert.text}</span>
                <ChevronRight
                  className={cn(
                    "h-5 w-5 shrink-0",
                    alert.tone === "error" ? "text-error-700" : "text-warning-700",
                  )}
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Next Pickup Preview */}
      {nextPickup && (
        <section
          aria-labelledby="collector-next-pickup-heading"
          className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
        >
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="h-5 w-5 shrink-0 text-role-collector-700" aria-hidden="true" />
              <h2 id="collector-next-pickup-heading" className="font-heading text-h3 font-semibold text-neutral-900 truncate">
                {t("nextPickup.title")}
              </h2>
            </div>
            <Link
              href="/collector/route"
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1 text-body-sm font-semibold text-role-collector-700 hover:text-role-collector-900"
            >
              <span>{t("nextPickup.openRoute")}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <Avatar
                src={resolveAvatarUrl(nextPickup.requester?.avatarUrl ?? null)}
                name={nextPickup.requester?.fullName ?? t("nextPickup.householdFallback")}
                size="md"
                className="shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-700">
                    {orderNumber(nextPickup.id)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                      STATUS_BADGE_CLASSES[nextPickup.status],
                    )}
                  >
                    {pickupStatusLabel[nextPickup.status]}
                  </span>
                </div>
                <p className="text-body font-semibold text-neutral-900 truncate">
                  {nextPickup.requester?.fullName ?? t("nextPickup.householdFallback")}
                </p>
                <p className="flex items-center gap-1 text-body-sm text-neutral-600 truncate">
                  <MapPin className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                  <span className="truncate">
                    {formatAddressParts(nextPickup.pickupFormattedAddress, nextPickup.serviceArea).title ||
                      t("nextPickup.areaFallback")}
                  </span>
                </p>
                <p className="text-body-sm text-neutral-600 truncate">
                  {describeWhen(nextPickup.pickupDate, (k) => tSell(k), locale)}
                  {" · "}
                  {nextPickup.items.map((item) => categoryLabel(item.category)).join(", ")}
                  {formatEstimatedWeightRange(nextPickup.estimatedMinKg, nextPickup.estimatedMaxKg, nextPickup.items)
                    ? ` · ${formatEstimatedWeightRange(nextPickup.estimatedMinKg, nextPickup.estimatedMaxKg, nextPickup.items)}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {nextPickup.requester?.phone && (
                <a
                  href={`tel:${nextPickup.requester.phone}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-role-collector-500/30 bg-role-collector-50 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("nextPickup.callButton")}</span>
                </a>
              )}
              <Link
                href="/collector/route"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-role-collector-700 px-5 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
              >
                <Route className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("nextPickup.goButton")}</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 4 Clean KPI Cards */}
      <section aria-label={t("kpis.sectionLabel")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/collector/payment-history?tab=collections"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-role-collector-500/40 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("kpis.completedTitle")}</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {isLoading ? (
              <div className="h-8 w-16 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {intFmt.format(summary?.completedPickupsCount ?? 0)}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">{t("kpis.completedSub")}</p>
          </div>
        </Link>

        <Link
          href="/collector/payment-history?tab=payments"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-role-collector-500/40 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("kpis.paidTitle")}</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-success-500/20 bg-success-50 text-success-700">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {isLoading ? (
              <div className="h-8 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                ৳{intFmt.format(Math.round(summary?.totalPaidBdt ?? 0))}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">
              {(summary?.awaitingPaymentCount ?? 0) > 0
                ? t("kpis.paidPendingSub", { count: summary?.awaitingPaymentCount ?? 0 })
                : t("kpis.paidSub")}
            </p>
          </div>
        </Link>

        <Link
          href="/collector/stock"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-role-collector-500/40 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("kpis.stockTitle")}</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-info-500/20 bg-info-50 text-info-700">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {isLoading ? (
              <div className="h-8 w-20 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {decFmt.format(summary?.currentStockKg ?? 0)} {t("unitKg")}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">
              {(summary?.pendingHandoverKg ?? 0) > 0
                ? t("kpis.stockPendingSub", { kg: decFmt.format(summary?.pendingHandoverKg ?? 0) })
                : t("kpis.stockSub")}
            </p>
          </div>
        </Link>

        <a
          href="#collector-recent-feedback"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-role-collector-500/40 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("kpis.ratingTitle")}</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-warning-500/20 bg-warning-50 text-warning-700">
              <Star className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
              {totalRatings > 0 && averageRating != null
                ? `${ratingFmt.format(averageRating)} / ${intFmt.format(5)}`
                : "-"}
            </p>
            <p className="mt-1 text-caption text-neutral-500">
              {totalRatings > 0
                ? t("kpis.ratingCount", { count: totalRatings })
                : t("kpis.noRatingsYet")}
            </p>
          </div>
        </a>
      </section>

      {/* Main 12-Col Bottom Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Single Clean Materials Collected List */}
        <section
          aria-labelledby="collector-materials-heading"
          className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm lg:col-span-7 xl:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
            <div>
              <h2 id="collector-materials-heading" className="font-heading text-h3 font-semibold text-neutral-900">
                {t("materials.title")}
              </h2>
              <p className="mt-1 text-caption text-neutral-500">{t("materials.subtitle")}</p>
            </div>
            {!isLoading && totalCategoryKg > 0 && (
              <span className="rounded-full border border-role-collector-500/20 bg-role-collector-50 px-3 py-1 font-data text-body-sm font-bold tabular-nums text-role-collector-700">
                {decFmt.format(totalCategoryKg)} {t("unitKg")}
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="divide-y divide-neutral-200">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-2 p-5 animate-pulse">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-28 rounded bg-neutral-200" />
                    <div className="h-4 w-16 rounded bg-neutral-200" />
                  </div>
                  <div className="h-2 w-full rounded-full bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : rankedCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                <Package className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="max-w-md text-body-sm text-neutral-600">{t("materials.empty")}</p>
              <Link
                href="/collector/jobs"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-role-collector-700 px-5 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50"
              >
                {t("hero.findJobs")}
              </Link>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-neutral-200">
                {rankedCategories.map((item) => {
                  const pct = maxCategoryKg > 0 ? Math.max(8, Math.round((item.weight / maxCategoryKg) * 100)) : 0;
                  return (
                    <li key={item.category} className="px-5 py-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-body-sm font-semibold text-neutral-900">
                          {categoryLabel(item.category)}
                        </span>
                        <span className="font-data text-body-sm font-bold tabular-nums text-neutral-900">
                          {decFmt.format(item.weight)} {t("unitKg")}
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className="h-2 rounded-full bg-role-collector-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-neutral-200 bg-neutral-50/70 px-5 py-3 text-caption font-medium text-neutral-600">
                {t("materials.footerTotal", {
                  kg: decFmt.format(totalCategoryKg),
                  jobs: intFmt.format(summary?.completedPickupsCount ?? 0),
                })}
              </div>
            </>
          )}
        </section>

        {/* Right: Customer Reviews */}
        <div id="collector-recent-feedback" className="lg:col-span-5 xl:col-span-4">
          <CollectorRecentFeedback />
        </div>
      </div>
    </CollectorMain>
  );
}
