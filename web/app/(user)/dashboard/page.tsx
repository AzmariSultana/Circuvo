"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Calendar,
  ChevronRight,
  ClipboardList,
  Info,
  Leaf,
  MapPin,
  Package,
  Recycle,
  Sparkles,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import {
  BotanicalSproutSticker,
  ImpactHillsArtwork,
  MaterialCategorySticker,
  PineTreeBadgeIcon,
  RecycleBadgeIcon,
  RecyclingHeroArtwork,
  SproutBadgeIcon,
} from "@/components/illustrations/EcoIllustrations";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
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

const ONGOING: PickupStatus[] = [
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

type Todo = { key: string; text: string; href: string };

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
  ASSIGNED: "bg-[#DCEBFA] text-[#1D5B9E] border-[#B8D6F5]",
  EN_ROUTE: "bg-[#DCEBFA] text-[#1D5B9E] border-[#B8D6F5]",
  ARRIVED: "bg-primary-50 text-primary-800 border-primary-200",
  VERIFYING_WEIGHTS: "bg-warning-50 text-warning-700 border-warning-500/40",
  COMPLETED: "bg-success-50 text-success-700 border-success-500/30",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

function computeDhakaGreetingKey(): "morning" | "afternoon" | "evening" {
  const h = new Date(Date.now() + DHAKA_OFFSET_MS).getUTCHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

function getTierGoal(rewards: RewardsBalance | null): {
  nextLevel: "SILVER" | "GOLD" | "PLATINUM" | null;
  remaining: number;
  pct: number;
} {
  if (!rewards) return { nextLevel: "SILVER", remaining: 501, pct: 0 };
  const total = rewards.totalGreenPoints;
  if (rewards.membershipLevel === "BRONZE") {
    return {
      nextLevel: "SILVER",
      remaining: Math.max(0, 501 - total),
      pct: Math.min(100, (total / 501) * 100),
    };
  }
  if (rewards.membershipLevel === "SILVER") {
    return {
      nextLevel: "GOLD",
      remaining: Math.max(0, 1501 - total),
      pct: Math.min(100, (total / 1501) * 100),
    };
  }
  if (rewards.membershipLevel === "GOLD") {
    return {
      nextLevel: "PLATINUM",
      remaining: Math.max(0, 3000 - total),
      pct: Math.min(100, (total / 3000) * 100),
    };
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
  const [activityView, setActivityView] = React.useState<"monthly" | "weekly">("monthly");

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
  const completedPayments = paymentList.filter(
    (p) => p.status === "COMPLETED" && p.customerId === user?.id,
  );
  const ongoing = (pickups ?? []).filter((p) => ONGOING.includes(p.status));
  const completedPickupsList = (pickups ?? []).filter((p) => p.status === "COMPLETED");
  const earned = completedPayments.reduce((sum, p) => sum + p.amount, 0);

  const totalRecycledKg = completedPickupsList.reduce(
    (sum, p) =>
      sum + p.items.reduce((acc, item) => acc + (item.exactWeightKg ?? item.quantity ?? 0), 0),
    0,
  );
  const roundedTotalRecycledKg = Math.round(totalRecycledKg * 10) / 10;

  const activityData = (() => {
    const now = new Date();
    if (activityView === "monthly") {
      const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const buckets: { label: string; kg: number; bdt: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        let kg = 0;
        for (const p of completedPickupsList) {
          const dt = new Date(p.pickupDate);
          if (dt >= start && dt < end) {
            kg += p.items.reduce((acc, it) => acc + (it.exactWeightKg ?? it.quantity ?? 0), 0);
          }
        }
        let bdt = 0;
        for (const pay of completedPayments) {
          const dt = new Date(pay.updatedAt);
          if (dt >= start && dt < end) {
            bdt += pay.amount;
          }
        }
        buckets.push({
          label: monthNames[start.getMonth()],
          kg: Math.round(kg * 10) / 10,
          bdt: Math.round(bdt),
        });
      }
      return buckets;
    } else {
      const buckets: { label: string; kg: number; bdt: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const end = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        let kg = 0;
        for (const p of completedPickupsList) {
          const dt = new Date(p.pickupDate);
          if (dt >= start && dt <= end) {
            kg += p.items.reduce((acc, it) => acc + (it.exactWeightKg ?? it.quantity ?? 0), 0);
          }
        }
        let bdt = 0;
        for (const pay of completedPayments) {
          const dt = new Date(pay.updatedAt);
          if (dt >= start && dt <= end) {
            bdt += pay.amount;
          }
        }
        buckets.push({
          label: `W${6 - i}`,
          kg: Math.round(kg * 10) / 10,
          bdt: Math.round(bdt),
        });
      }
      return buckets;
    }
  })();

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
      {/* Unified Atmospheric Hero Stage + Horizontal KPI Capsules (matches sample-ui/Circuvo Recycling Dashboard-1.png) */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]">
        {/* Soft decorative radial glow */}
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#BCE8D3]/35 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-4">
          <div className="flex flex-col justify-center gap-4 lg:col-span-6">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-caption font-semibold text-primary-700 border border-[#C6E7D7] shadow-sm mb-3">
                <Leaf className="h-4 w-4 text-primary-600" aria-hidden="true" />
                <span>
                  {locale === "bn" ? "গৃহস্থালি রিসাইক্লিং পোর্টাল" : "Household Recycling Portal"}
                </span>
              </span>
              <h1 className="font-heading text-h1 text-neutral-900 tracking-tight leading-tight">
                {t(`greeting.${greeting}`)}
                {user?.fullName ? `, ${user.fullName}` : ""}
              </h1>
              <p className="mt-2 text-body-sm sm:text-body text-neutral-600 max-w-xl leading-relaxed">
                {t("subtitle")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard/sell"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-sm transition-all hover:bg-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              >
                <Recycle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t("sell")}</span>
              </Link>
              <Link
                href="/dashboard/pickups"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#C5E3D4] bg-white/90 px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-white"
              >
                <ClipboardList className="h-4 w-4 text-primary-700" aria-hidden="true" />
                <span>{locale === "bn" ? "বিক্রয় ইতিহাস" : "How It Works & Pickups"}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center">
            <RecyclingHeroArtwork className="w-full max-w-[500px] h-[200px] sm:h-[220px]" />
          </div>
        </div>

        {/* Horizontal Icon-Left KPI Strip floating over the soft mint horizon */}
        <div
          aria-label={t("earned")}
          className="relative z-10 mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Link
            href="/dashboard/money"
            className="group flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)] transition-all hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E6F6EE] text-[#147D64]">
              <Wallet className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">{t("earned")}</span>
              {payments === null && !loadError ? (
                <div className="mt-1 h-7 w-24 animate-pulse rounded bg-neutral-200" />
              ) : (
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <p className="font-data text-[22px] font-extrabold tabular-nums text-neutral-900 leading-none">
                    {payments === null ? "—" : `৳${nf.format(Math.round(earned))}`}
                  </p>
                  {completedPayments.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      {completedPayments.length} paid
                    </span>
                  )}
                </div>
              )}
              <p className="mt-1 text-[12px] text-neutral-500 truncate">{t("earnedSub")}</p>
            </div>
          </Link>

          <Link
            href="/dashboard/pickups"
            className="group flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)] transition-all hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EBF3FE] text-[#2563EB]">
              <Truck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">
                {t("activePickups")}
              </span>
              {pickups === null && !loadError ? (
                <div className="mt-1 h-7 w-12 animate-pulse rounded bg-neutral-200" />
              ) : (
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <p className="font-data text-[22px] font-extrabold tabular-nums text-neutral-900 leading-none">
                    {pickups === null ? "—" : nf.format(ongoing.length)}
                  </p>
                  <span className="text-[11px] font-bold text-[#15803D]">
                    {completedPickupsList.length} done
                  </span>
                </div>
              )}
              <p className="mt-1 text-[12px] text-neutral-500 truncate">
                {ongoing.length > 0
                  ? t("activeCountSub", { count: ongoing.length })
                  : t("activeNoneSub")}
              </p>
            </div>
          </Link>

          <Link
            href="/dashboard/money#rewards"
            className="group flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)] transition-all hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F5EF] text-[#15803D]">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">{t("points")}</span>
              {rewards === null && !loadError ? (
                <div className="mt-1 h-7 w-20 animate-pulse rounded bg-neutral-200" />
              ) : (
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <p className="font-data text-[22px] font-extrabold tabular-nums text-neutral-900 leading-none">
                    {rewards === null ? "—" : nf.format(rewards.greenPointsBalance)}
                  </p>
                  <span className="text-[11px] font-bold text-[#15803D]">
                    {nf.format(roundedTotalRecycledKg)} kg
                  </span>
                </div>
              )}
              <p className="mt-1 text-[12px] text-neutral-500 truncate">{t("pointsSub")}</p>
            </div>
          </Link>

          <Link
            href="/dashboard/money#rewards"
            className="group flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)] transition-all hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3EEFF] text-[#6D28D9]">
              <Award className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">
                {t("tierLabel")}
              </span>
              {rewards === null && !loadError ? (
                <div className="mt-1 h-7 w-24 animate-pulse rounded bg-neutral-200" />
              ) : (
                <p className="mt-1 font-heading text-[20px] font-extrabold text-neutral-900 leading-none">
                  {rewards ? t(`tiers.${rewards.membershipLevel}`) : "—"}
                </p>
              )}
              <div className="mt-2">
                {tierGoal.nextLevel ? (
                  <p className="text-[11px] text-neutral-500 truncate">
                    {t("tierPointsNeeded", {
                      points: tierGoal.remaining,
                      level: t(`tiers.${tierGoal.nextLevel}`),
                    })}
                  </p>
                ) : (
                  <p className="text-[11px] font-medium text-primary-700">{t("tierMax")}</p>
                )}
                <div className="mt-1 h-[6px] w-full overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className="h-full rounded-full bg-primary-600 transition-all duration-500"
                    style={{ width: `${tierGoal.pct}%` }}
                  />
                </div>
              </div>
            </div>
          </Link>
        </div>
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
        <section
          aria-labelledby="home-todo"
          className="rounded-2xl border border-warning-500/40 bg-gradient-to-r from-warning-50 via-[#FFFDF7] to-warning-50 p-4 sm:p-5"
        >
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

      {/* Main 12-Col Bento Grid (Matches sample-ui/Circuvo Recycling Dashboard-1.png) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left 7/8 Cols: Scrap Selling Activity Chart + Illustrated Material Categories + Recent Transactions */}
        <div className="flex flex-col gap-6 lg:col-span-7 xl:col-span-8">
          {/* Scrap Selling Activity Bar Chart */}
          <section
            aria-labelledby="home-activity-chart"
            className="overflow-hidden rounded-3xl border border-neutral-200/80 bg-gradient-to-b from-white via-white to-[#F9FCFA] p-5 sm:p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary-600 shrink-0" aria-hidden="true" />
                <div>
                  <h2
                    id="home-activity-chart"
                    className="font-heading text-h3 font-bold text-neutral-900"
                  >
                    {locale === "bn"
                      ? "আপনার স্ক্র্যাপ বিক্রির কার্যক্রম"
                      : "Your Scrap Selling Activity"}
                  </h2>
                  <p className="text-caption text-neutral-500">
                    {locale === "bn"
                      ? "সম্পন্ন পিকআপ থেকে সংগৃহীত ওজন (কেজি)"
                      : "Verified recyclable weight (kg) from completed pickups"}
                  </p>
                </div>
              </div>
              <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
                <button
                  type="button"
                  onClick={() => setActivityView("monthly")}
                  className={cn(
                    "rounded-lg px-3 py-1 text-caption font-semibold transition-colors",
                    activityView === "monthly"
                      ? "bg-primary-700 text-white shadow-sm"
                      : "text-neutral-600 hover:text-neutral-900",
                  )}
                >
                  {locale === "bn" ? "মাসিক" : "Monthly"}
                </button>
                <button
                  type="button"
                  onClick={() => setActivityView("weekly")}
                  className={cn(
                    "rounded-lg px-3 py-1 text-caption font-semibold transition-colors",
                    activityView === "weekly"
                      ? "bg-primary-700 text-white shadow-sm"
                      : "text-neutral-600 hover:text-neutral-900",
                  )}
                >
                  {locale === "bn" ? "সাপ্তাহিক" : "Weekly"}
                </button>
              </div>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scrapBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#26A17F" />
                      <stop offset="100%" stopColor="#106953" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748B", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748B", fontSize: 12 }}
                    unit=" kg"
                  />
                  <RechartsTooltip
                    cursor={{ fill: "#E8F5EF" }}
                    contentStyle={{
                      backgroundColor: "#18252B",
                      border: "none",
                      borderRadius: "10px",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                    formatter={(value: unknown) => [`${Number(value ?? 0)} kg`, "Recycled"]}
                  />
                  <Bar dataKey="kg" fill="url(#scrapBarGrad)" radius={[8, 8, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Illustrated Material Categories Strip (Matches "Material Categories" in sample-ui/Circuvo Recycling Dashboard-1.png) */}
          <section
            aria-labelledby="home-rates"
            className="rounded-3xl border border-neutral-200/80 bg-white p-5 sm:p-6 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 id="home-rates" className="font-heading text-h3 font-bold text-neutral-900">
                  {t("rates.title")}
                </h2>
                <p className="text-caption text-neutral-500">{t("rates.subtitle")}</p>
              </div>
              <Link
                href="/dashboard/sell"
                className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary-700 hover:text-primary-800"
              >
                <span>{t("sell")}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {marketPrices.length === 0 ? (
              <p className="py-4 text-body-sm text-neutral-600">{t("rates.empty")}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {marketPrices.map((price) => (
                  <Link
                    key={price.category}
                    href="/dashboard/sell"
                    className="group flex items-center gap-3 rounded-2xl border border-[#DFECE5] bg-gradient-to-br from-[#FFFFFF] via-[#F9FCFA] to-[#EEF8F3] p-3 transition-all hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-sm"
                  >
                    <MaterialCategorySticker category={price.category} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-[15px] font-bold text-neutral-900">
                        {SELL_ITEM_CATEGORIES.has(price.category)
                          ? tSell(`items.${price.category}`)
                          : tCats(`${price.category}.label`)}
                      </p>
                      <p className="mt-1 font-data text-[13px] font-bold tabular-nums text-[#15803D]">
                        {t("rates.perKg", {
                          min: nf.format(price.pricePerKgMin),
                          max: nf.format(price.pricePerKgMax),
                        })}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Recent Payouts / Transactions Table-Style Card */}
          <section
            aria-labelledby="home-recent-payouts"
            className="overflow-hidden rounded-3xl border border-neutral-200/80 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 sm:px-6 py-4">
              <h2
                id="home-recent-payouts"
                className="font-heading text-h3 font-bold text-neutral-900"
              >
                {t("recent.title")}
              </h2>
              <Link
                href="/dashboard/money"
                className="inline-flex min-h-[40px] items-center gap-1 text-body-sm font-semibold text-primary-700 hover:text-primary-800"
              >
                <span>{t("recent.viewLedger")}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {payments === null && !loadError ? (
              <div className="divide-y divide-neutral-100">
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
              <div className="px-6 py-8 text-center text-body-sm text-neutral-600">
                {t("recent.empty")}
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {completedPayments.slice(0, 4).map((p) => {
                  const online =
                    p.paymentMethod === "SSLCOMMERZ" ||
                    p.paymentMethod === "CARD" ||
                    p.paymentMethod === "MOBILE_BANKING";
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 hover:bg-[#F8FCFA] transition-colors"
                    >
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
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline-flex items-center rounded-full bg-[#E8F5EF] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                          Completed
                        </span>
                        <span className="font-data text-data-base font-extrabold tabular-nums text-neutral-900">
                          ৳{nf.format(Math.round(p.amount))}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right 5/4 Cols: Soft Mint Active Pickup Card + Your Recycling Impact + Botanical Promo */}
        <div className="flex flex-col gap-6 lg:col-span-5 xl:col-span-4">
          {/* Active Pickup Card (Matches top-right mint-tinted card in sample-ui/Circuvo Recycling Dashboard-1.png) */}
          <section
            aria-labelledby="home-ongoing"
            className="rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <h2 id="home-ongoing" className="font-heading text-[18px] font-bold text-neutral-900">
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
                className="inline-flex items-center gap-1 text-caption font-semibold text-primary-700 hover:text-primary-800"
              >
                <span>{t("viewAll")}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {isLoadingHome ? (
              <div aria-hidden="true" className="space-y-3">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="flex flex-col gap-2 rounded-2xl bg-[#EEF8F3] p-4 animate-pulse"
                  >
                    <div className="h-4 w-[112px] rounded bg-neutral-200" />
                    <div className="h-5 w-[180px] rounded bg-neutral-200" />
                    <div className="h-4 w-[140px] rounded bg-neutral-100" />
                  </div>
                ))}
              </div>
            ) : ongoing.length > 0 ? (
              <div className="space-y-3">
                {ongoing.slice(0, 3).map((p) => {
                  const itemNames = p.items.map((i) => tSell(`items.${i.category}`)).join(", ");
                  return (
                    <Link
                      key={p.id}
                      href="/dashboard/pickups"
                      className="block rounded-2xl border border-[#CBEAD9] bg-gradient-to-br from-[#EAF7F1] via-[#F2FAF6] to-[#E2F3EB] p-4 transition-all hover:border-primary-400 hover:shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D5EFE2] text-[#147D64]">
                            <Truck className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="font-data text-[15px] font-extrabold text-neutral-900">
                            PICK-{orderNumber(p.id)}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold",
                            STATUS_BADGE_CLASSES[p.status],
                          )}
                        >
                          {tStatus(p.status)}
                        </span>
                      </div>

                      <div className="space-y-2 text-[13px] text-neutral-700">
                        <p className="flex items-center gap-2 truncate">
                          <Calendar className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                          <span className="truncate">
                            {describeWhen(p.pickupDate, (k) => tSell(k), locale)}
                          </span>
                        </p>
                        {(p.pickupFormattedAddress || p.serviceArea) && (
                          <p className="flex items-center gap-2 truncate">
                            <MapPin className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                            <span className="truncate">
                              {p.pickupFormattedAddress ?? p.serviceArea}
                            </span>
                          </p>
                        )}
                        <p className="flex items-center gap-2 truncate font-medium text-neutral-900">
                          <Package className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                          <span className="truncate">{itemNames}</span>
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : !loadError ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#D4ECE0] bg-gradient-to-br from-[#F2FAF6] to-[#E6F5EE] px-5 py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-primary-700 shadow-sm">
                  <Recycle className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="max-w-xs text-body-sm text-neutral-700 leading-relaxed">{t("empty")}</p>
              </div>
            ) : null}
          </section>

          {/* Your Recycling Impact Card (matches media_1794322842944_58c849b9.jpg & sample-ui/Circuvo Recycling Dashboard-1.png) */}
          <section
            aria-labelledby="home-recycling-impact"
            className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-b from-white via-white to-[#EEF8F3] shadow-sm"
          >
            <div className="p-5 pb-2">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Leaf className="h-5 w-5 text-[#15803D] shrink-0" aria-hidden="true" />
                  <h2
                    id="home-recycling-impact"
                    className="font-heading text-[18px] font-bold text-neutral-900"
                  >
                    {locale === "bn" ? "আপনার রিসাইক্লিং প্রভাব" : "Your Recycling Impact"}
                  </h2>
                </div>
                <span
                  title="Estimated from verified completed pickup weights"
                  className="text-neutral-400 hover:text-neutral-600 transition-colors"
                >
                  <Info className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="divide-y divide-neutral-100">
                <div className="flex items-center gap-4 py-3">
                  <RecycleBadgeIcon />
                  <div>
                    <p className="font-data text-[20px] font-extrabold text-neutral-900 leading-tight">
                      {nf.format(roundedTotalRecycledKg)} kg
                    </p>
                    <p className="text-[14px] text-neutral-600 mt-1">
                      {locale === "bn" ? "মোট রিসাইকেলকৃত উপাদান" : "Total materials recycled"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 py-3">
                  <SproutBadgeIcon />
                  <div>
                    <p className="font-data text-[20px] font-extrabold text-neutral-900 leading-tight">
                      ~{nf.format(Math.round(roundedTotalRecycledKg * 2 * 10) / 10)} kg
                    </p>
                    <p className="text-[14px] text-neutral-600 mt-1">
                      {locale === "bn" ? "ল্যান্ডফিল বর্জ্য সাশ্রয়" : "Landfill waste avoided"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 py-3">
                  <PineTreeBadgeIcon />
                  <div className="max-w-[200px]">
                    <p className="font-data text-[20px] font-extrabold text-neutral-900 leading-tight">
                      {nf.format(Math.max(0, Math.round(roundedTotalRecycledKg / 14.2)))}
                    </p>
                    <p className="text-[14px] text-neutral-600 mt-1 leading-snug">
                      {locale === "bn"
                        ? "বর্জ্য হ্রাসে সমতুল্য গাছ (প্রাক্কলিত)"
                        : "Equivalent trees in waste reduction (est.)"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="-mt-6 w-full">
              <ImpactHillsArtwork />
            </div>
          </section>

          {/* Botanical Promo Card (matches bottom-left soft mint card of sample-ui/Circuvo Recycling Dashboard-1.png) */}
          <section className="relative overflow-hidden rounded-3xl border border-[#C5E5D5] bg-gradient-to-br from-[#E4F4EC] via-[#EBF7F1] to-[#D4ECE0] p-6 shadow-sm">
            <BotanicalSproutSticker />
            <h2 className="mt-3 font-heading text-[20px] font-extrabold text-neutral-900 leading-snug">
              {t("inviteCard.title")}
            </h2>
            <p className="mt-2 text-body-sm text-neutral-700 leading-relaxed">
              {t("inviteCard.desc")}
            </p>
            <Link
              href="/dashboard/referrals"
              className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#106953] px-4 text-body-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0B5240]"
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
