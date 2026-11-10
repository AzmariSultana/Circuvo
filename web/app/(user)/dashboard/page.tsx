"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  Award,
  ChevronRight,
  ClipboardList,
  Cpu,
  Gift,
  Milk,
  Newspaper,
  Package,
  Recycle,
  Sparkles,
  TrendingUp,
  Wallet,
  Wine,
  Wrench,
  AlertTriangle,
} from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { describeWhen } from "@/components/household/WhenPicker";
import { useAuth } from "@/lib/auth/AuthContext";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import {
  getMarketPrices,
  getPickupOffers,
  listPickups,
  type MarketPrice,
  type PickupRequestSummary,
  type PickupStatus,
} from "@/lib/api/pickups";
import {
  isAwaitingCashConfirmation,
  listPaymentsHistory,
  type PaymentRecord,
} from "@/lib/api/payments";
import { getRewardsBalance, type RewardsBalance } from "@/lib/api/rewards";
import type { WasteCategory } from "@/lib/api/wasteAnalysis";
import { cn } from "@/lib/utils";

const ONGOING: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

type Todo = { key: string; text: string; href: string };

const CATEGORY_META: Record<WasteCategory, { icon: typeof Newspaper; badgeClass: string }> = {
  PAPER: { icon: Newspaper, badgeClass: "bg-category-paper-bg text-category-paper-text" },
  PLASTIC: { icon: Milk, badgeClass: "bg-category-plastic-bg text-category-plastic-text" },
  METAL: { icon: Wrench, badgeClass: "bg-category-metal-bg text-category-metal-text" },
  GLASS: { icon: Wine, badgeClass: "bg-category-glass-bg text-category-glass-text" },
  ELECTRONIC: { icon: Cpu, badgeClass: "bg-category-ewaste-bg text-category-ewaste-text" },
  ORGANIC: { icon: Package, badgeClass: "bg-category-organic-bg text-category-organic-text" },
  MIXED: { icon: Package, badgeClass: "bg-neutral-100 text-neutral-700" },
  OTHER: { icon: Package, badgeClass: "bg-neutral-100 text-neutral-700" },
};

const SELL_ITEM_CATEGORIES = new Set<WasteCategory>([
  "PAPER",
  "PLASTIC",
  "METAL",
  "GLASS",
  "ELECTRONIC",
  "OTHER",
]);

const emptySubscribe = () => () => {};
const getServerGreeting = (): "morning" | "afternoon" | "evening" => "afternoon";

const STATUS_BADGE_CLASSES: Record<PickupStatus, string> = {
  PENDING: "bg-warning-50 text-warning-700 border-warning-500/30",
  ASSIGNED: "bg-info-50 text-info-700 border-info-500/30",
  EN_ROUTE: "bg-info-50 text-info-700 border-info-500/30",
  ARRIVED: "bg-primary-50 text-primary-800 border-primary-200",
  VERIFYING_WEIGHTS: "bg-warning-50 text-warning-700 border-warning-500/40",
  COMPLETED: "bg-success-50 text-success-700 border-success-500/30",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

function computeDhakaGreetingKey(): "morning" | "afternoon" | "evening" {
  const h = new Date(Date.now() + DHAKA_OFFSET_MS).getUTCHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

function getTierGoal(rewards: RewardsBalance | null): { nextLevel: "SILVER" | "GOLD" | "PLATINUM" | null; remaining: number; pct: number } {
  if (!rewards) return { nextLevel: "SILVER", remaining: 501, pct: 0 };
  const total = rewards.totalGreenPoints;
  if (rewards.membershipLevel === "BRONZE") {
    return { nextLevel: "SILVER", remaining: Math.max(0, 501 - total), pct: Math.min(100, (total / 501) * 100) };
  }
  if (rewards.membershipLevel === "SILVER") {
    return { nextLevel: "GOLD", remaining: Math.max(0, 1501 - total), pct: Math.min(100, (total / 1501) * 100) };
  }
  if (rewards.membershipLevel === "GOLD") {
    return { nextLevel: "PLATINUM", remaining: Math.max(0, 3000 - total), pct: Math.min(100, (total / 3000) * 100) };
  }
  return { nextLevel: null, remaining: 0, pct: 100 };
}

export default function HomePage() {
  const t = useTranslations("home2");
  const tSell = useTranslations("sell");
  const tCats = useTranslations("wasteCategories");
  const tMoney = useTranslations("moneyList");
  const tStatus = useTranslations("home2.status");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const { user } = useAuth();

  const greeting = React.useSyncExternalStore(
    emptySubscribe,
    computeDhakaGreetingKey,
    getServerGreeting,
  );
  const [pickups, setPickups] = React.useState<PickupRequestSummary[] | null>(null);
  const [payments, setPayments] = React.useState<PaymentRecord[] | null>(null);
  const [withOffers, setWithOffers] = React.useState<Set<string>>(new Set());
  const [rewards, setRewards] = React.useState<RewardsBalance | null>(null);
  const [marketPrices, setMarketPrices] = React.useState<MarketPrice[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    Promise.allSettled([
      listPickups({ limit: 20 }),
      listPaymentsHistory({ limit: 20 }),
      getRewardsBalance(),
      getMarketPrices(),
    ])
      .then(async ([pickupsRes, paymentsRes, balanceRes, pricesRes]) => {
        if (!active) return;

        let nextError: string | null = null;
        if (pickupsRes.status === "fulfilled") {
          const items = pickupsRes.value.items;
          setPickups(items);
          const pending = items.filter((p) => p.status === "PENDING");
          if (pending.length > 0) {
            const counts = await Promise.all(
              pending.map((p) =>
                getPickupOffers(p.id, { limit: 1 })
                  .then((r) => [p.id, r.items.length] as const)
                  .catch(() => [p.id, 0] as const),
              ),
            );
            if (!active) return;
            setWithOffers(new Set(counts.filter(([, n]) => n > 0).map(([id]) => id)));
          } else {
            setWithOffers(new Set());
          }
        } else {
          nextError = resolveApiError(pickupsRes.reason, tErrors, tFields, t("loadError"));
        }

        if (paymentsRes.status === "fulfilled") {
          setPayments(paymentsRes.value.items);
        } else if (!nextError) {
          nextError = resolveApiError(paymentsRes.reason, tErrors, tFields, t("loadError"));
        }

        if (balanceRes.status === "fulfilled") {
          setRewards(balanceRes.value);
        } else if (!nextError) {
          nextError = resolveApiError(balanceRes.reason, tErrors, tFields, t("loadError"));
        }

        if (pricesRes.status === "fulfilled") {
          setMarketPrices(pricesRes.value.prices);
        }

        setLoadError(nextError);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadError")));
      });

    return () => {
      active = false;
    };
  }, [retryKey, t, tErrors, tFields]);

  const paymentList = payments ?? [];
  const completedPayments = paymentList.filter((p) => p.status === "COMPLETED" && p.customerId === user?.id);
  const ongoing = (pickups ?? []).filter((p) => ONGOING.includes(p.status));
  const earned = completedPayments.reduce((sum, p) => sum + p.amount, 0);

  const todos: Todo[] = [
    ...ongoing
      .filter((p) => p.status === "PENDING" && withOffers.has(p.id))
      .map((p) => ({ key: `o-${p.id}`, text: t("todo.chooseOffer"), href: "/dashboard/pickups" })),
    ...ongoing
      .filter((p) => p.status === "VERIFYING_WEIGHTS")
      .map((p) => ({ key: `w-${p.id}`, text: t("todo.checkWeights"), href: "/dashboard/pickups" })),
    ...paymentList
      .filter((p) => isAwaitingCashConfirmation(p) && p.customerId === user?.id)
      .map((p) => ({
        key: `c-${p.id}`,
        text: t("todo.confirmCash", { amount: Math.round(p.amount) }),
        href: "/dashboard/money",
      })),
  ];

  const isLoadingHome = pickups === null && !loadError;
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 });
  const tierGoal = getTierGoal(rewards);

  const formatPaymentDate = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  return (
    <HouseholdMain>
      {/* Hero Banner */}
      <section className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-h1 text-neutral-900 tracking-tight leading-tight">
            {t(`greeting.${greeting}`)}
            {user?.fullName ? `, ${user.fullName}` : ""}
          </h1>
          <p className="mt-1 text-body-sm sm:text-body text-neutral-600 max-w-2xl">
            {t("subtitle")}
          </p>
        </div>

        <Link
          href="/dashboard/sell"
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-sm transition-colors hover:bg-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 lg:self-auto"
        >
          <Recycle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t("sell")}</span>
        </Link>
      </section>

      {loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setRetryKey((k) => k + 1);
            }}
            className="min-h-[48px] shrink-0 rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Urgent Actions Strip */}
      {todos.length > 0 && (
        <section aria-labelledby="home-todo" className="rounded-2xl border border-warning-500/40 bg-warning-50 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning-700 shrink-0" aria-hidden="true" />
            <h2 id="home-todo" className="font-heading text-h4 font-semibold text-neutral-900">
              {t("todo.title")}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {todos.map((todo) => (
              <Link
                key={todo.key}
                href={todo.href}
                className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-warning-500/40 bg-white px-4 py-3 text-body-sm font-semibold text-neutral-900 transition-colors hover:border-warning-700 hover:bg-neutral-50"
              >
                <span>{todo.text}</span>
                <ChevronRight className="h-5 w-5 shrink-0 text-warning-700" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top 4 KPI Cards */}
      <section aria-label={t("earned")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/dashboard/money"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-primary-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("earned")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {payments === null && !loadError ? (
              <div className="h-8 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {payments === null ? "—" : `৳${nf.format(Math.round(earned))}`}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">{t("earnedSub")}</p>
          </div>
        </Link>

        <Link
          href="/dashboard/money#rewards"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-primary-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("points")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-success-500/20 bg-success-50 text-success-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {rewards === null && !loadError ? (
              <div className="h-8 w-20 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {rewards === null ? "—" : nf.format(rewards.greenPointsBalance)}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">{t("pointsSub")}</p>
          </div>
        </Link>

        <Link
          href="/dashboard/pickups"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-primary-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("activePickups")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-info-500/20 bg-info-50 text-info-700">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {pickups === null && !loadError ? (
              <div className="h-8 w-12 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {pickups === null ? "—" : nf.format(ongoing.length)}
              </p>
            )}
            <p className="mt-1 text-caption text-neutral-500">
              {ongoing.length > 0 ? t("activeCountSub", { count: ongoing.length }) : t("activeNoneSub")}
            </p>
          </div>
        </Link>

        <Link
          href="/dashboard/money#rewards"
          className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-all hover:border-primary-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("tierLabel")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-warning-500/20 bg-warning-50 text-warning-700">
              <Award className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            {rewards === null && !loadError ? (
              <div className="h-8 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className="font-heading text-data-xl font-bold text-neutral-900">
                {rewards ? t(`tiers.${rewards.membershipLevel}`) : "—"}
              </p>
            )}
            <div className="mt-2">
              {tierGoal.nextLevel ? (
                <p className="text-caption text-neutral-500 truncate">
                  {t("tierPointsNeeded", {
                    points: tierGoal.remaining,
                    level: t(`tiers.${tierGoal.nextLevel}`),
                  })}
                </p>
              ) : (
                <p className="text-caption font-medium text-primary-700">{t("tierMax")}</p>
              )}
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-2 rounded-full bg-primary-600 transition-all duration-500"
                  style={{ width: `${tierGoal.pct}%` }}
                />
              </div>
            </div>
          </div>
        </Link>
      </section>

      {/* Main 12-Col Bento Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Ongoing Sales + Recent Payouts */}
        <div className="flex flex-col gap-6 lg:col-span-7 xl:col-span-8">
          <section
            aria-labelledby="home-ongoing"
            className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
              <div className="flex items-center gap-3">
                <h2 id="home-ongoing" className="font-heading text-h3 font-semibold text-neutral-900">
                  {t("ongoing")}
                </h2>
                {ongoing.length > 0 && (
                  <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-primary-50 px-2 font-data text-caption font-semibold text-primary-800 border border-primary-200">
                    {nf.format(ongoing.length)}
                  </span>
                )}
              </div>
              <Link
                href="/dashboard/pickups"
                className="inline-flex min-h-[48px] items-center gap-1 text-body-sm font-semibold text-primary-700 hover:text-primary-800"
              >
                <span>{t("viewAll")}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {isLoadingHome ? (
              <div aria-hidden="true" className="divide-y divide-neutral-200">
                {[0, 1].map((i) => (
                  <div key={i} className="flex flex-col gap-2 p-5 animate-pulse">
                    <div className="h-4 w-[112px] rounded bg-neutral-200" />
                    <div className="h-5 w-[224px] rounded bg-neutral-200" />
                    <div className="h-4 w-[160px] rounded bg-neutral-100" />
                  </div>
                ))}
              </div>
            ) : ongoing.length > 0 ? (
              <ul className="divide-y divide-neutral-200">
                {ongoing.slice(0, 4).map((p) => {
                  const itemNames = p.items.map((i) => tSell(`items.${i.category}`)).join(", ");
                  return (
                    <li key={p.id}>
                      <Link
                        href="/dashboard/pickups"
                        className="flex flex-col gap-3 p-5 transition-colors hover:bg-neutral-50 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-neutral-100 px-2 py-1 font-data text-caption font-semibold text-neutral-700">
                              #{orderNumber(p.id)}
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                                STATUS_BADGE_CLASSES[p.status],
                              )}
                            >
                              {tStatus(p.status)}
                            </span>
                          </div>
                          <p className="text-body font-semibold text-neutral-900 truncate">{itemNames}</p>
                          <p className="text-body-sm text-neutral-600 truncate">
                            {describeWhen(p.pickupDate, (k) => tSell(k), locale)}
                            {p.pickupFormattedAddress || p.serviceArea
                              ? ` · ${p.pickupFormattedAddress ?? p.serviceArea}`
                              : ""}
                          </p>
                        </div>
                        <ChevronRight className="hidden sm:block h-5 w-5 shrink-0 text-neutral-500" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : !loadError ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50 text-primary-700">
                  <Recycle className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="max-w-md text-body-sm text-neutral-600 leading-relaxed">{t("empty")}</p>
              </div>
            ) : null}
          </section>

          {/* Recent Payouts Preview */}
          <section
            aria-labelledby="home-recent-payouts"
            className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
              <h2 id="home-recent-payouts" className="font-heading text-h3 font-semibold text-neutral-900">
                {t("recent.title")}
              </h2>
              <Link
                href="/dashboard/money"
                className="inline-flex min-h-[48px] items-center gap-1 text-body-sm font-semibold text-primary-700 hover:text-primary-800"
              >
                <span>{t("recent.viewLedger")}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {payments === null && !loadError ? (
              <div className="divide-y divide-neutral-200">
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center justify-between p-5 animate-pulse">
                    <div className="space-y-2">
                      <div className="h-4 w-[128px] rounded bg-neutral-200" />
                      <div className="h-4 w-[176px] rounded bg-neutral-100" />
                    </div>
                    <div className="h-6 w-16 rounded bg-neutral-200" />
                  </div>
                ))}
              </div>
            ) : completedPayments.length === 0 ? (
              <div className="px-5 py-8 text-center text-body-sm text-neutral-600">
                {t("recent.empty")}
              </div>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {completedPayments.slice(0, 4).map((p) => {
                  const online =
                    p.paymentMethod === "SSLCOMMERZ" ||
                    p.paymentMethod === "CARD" ||
                    p.paymentMethod === "MOBILE_BANKING";
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div className="min-w-0">
                        <p className="text-body-sm font-semibold text-neutral-900 truncate">
                          {tMoney("from", { name: p.payer.fullName })}
                        </p>
                        <p className="text-caption text-neutral-500">
                          {formatPaymentDate(p.updatedAt)}
                          {p.pickupId ? ` · #${orderNumber(p.pickupId)}` : ""}
                          {` · ${online ? tMoney("online") : tMoney("cash")}`}
                        </p>
                      </div>
                      <span className="shrink-0 font-data text-data-base font-bold tabular-nums text-primary-700">
                        ৳{nf.format(Math.round(p.amount))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Market Rates Snapshot + Invite Promo */}
        <div className="flex flex-col gap-6 lg:col-span-5 xl:col-span-4">
          <section
            aria-labelledby="home-rates"
            className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="border-b border-neutral-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary-700 shrink-0" aria-hidden="true" />
                <h2 id="home-rates" className="font-heading text-h3 font-semibold text-neutral-900">
                  {t("rates.title")}
                </h2>
              </div>
              <p className="mt-1 text-caption text-neutral-500">{t("rates.subtitle")}</p>
            </div>

            {marketPrices.length === 0 ? (
              <p className="px-5 py-6 text-body-sm text-neutral-600">{t("rates.empty")}</p>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {marketPrices.map((price) => {
                  const meta = CATEGORY_META[price.category] ?? CATEGORY_META.OTHER;
                  const CatIcon = meta.icon;
                  return (
                    <li key={price.category} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.badgeClass)}>
                          <CatIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="truncate text-body-sm font-medium text-neutral-800">
                          {SELL_ITEM_CATEGORIES.has(price.category)
                            ? tSell(`items.${price.category}`)
                            : tCats(`${price.category}.label`)}
                        </span>
                      </div>
                      <span className="shrink-0 font-data text-data-sm font-semibold tabular-nums text-neutral-900">
                        {t("rates.perKg", {
                          min: nf.format(price.pricePerKgMin),
                          max: nf.format(price.pricePerKgMax),
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-primary-200 bg-gradient-to-br from-primary-50 via-white to-white p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary-200 bg-white text-primary-700 shadow-sm">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 font-heading text-h4 font-semibold text-neutral-900">
              {t("inviteCard.title")}
            </h2>
            <p className="mt-1 text-body-sm text-neutral-600 leading-relaxed">
              {t("inviteCard.desc")}
            </p>
            <Link
              href="/dashboard/referrals"
              className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 text-body-sm font-semibold text-white transition-colors hover:bg-primary-800"
            >
              <span>{t("inviteCard.cta")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </HouseholdMain>
  );
}
