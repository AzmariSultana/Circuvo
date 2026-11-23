"use client";

import { itemKg } from "@/lib/estimate";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, ArrowRight, ChevronRight, Gift, Recycle, Truck } from "lucide-react";
import { PortalPickupArtwork } from "@/components/illustrations/PortalPickupArtwork";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { describeWhen } from "@/components/household/WhenPicker";
import { useAuth } from "@/lib/auth/AuthContext";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import {
  getPickupOffers,
  listPickups,
  type PickupRequestSummary,
  type PickupStatus,
} from "@/lib/api/pickups";
import {
  isAwaitingCashConfirmation,
  listPaymentsHistory,
  type PaymentRecord,
} from "@/lib/api/payments";
import { getRewardsBalance, type RewardsBalance } from "@/lib/api/rewards";
import { getHouseholdStats, type HouseholdStats } from "@/lib/api/users";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

const ONGOING: PickupStatus[] = [
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

type Todo = { key: string; text: string; href: string };

const emptySubscribe = () => () => {};
const getServerGreeting = (): "morning" | "afternoon" | "evening" => "afternoon";

const STATUS_BADGE_CLASSES: Record<PickupStatus, string> = {
  PENDING: "bg-warning-50 text-warning-700",
  ASSIGNED: "bg-[#DCEBFA] text-[#1D5B9E]",
  EN_ROUTE: "bg-[#DCEBFA] text-[#1D5B9E]",
  ARRIVED: "bg-primary-50 text-primary-800",
  VERIFYING_WEIGHTS: "bg-warning-50 text-warning-700",
  COMPLETED: "bg-success-50 text-success-700",
  CANCELLED: "bg-neutral-100 text-neutral-600",
};

function computeDhakaGreetingKey(): "morning" | "afternoon" | "evening" {
  const h = new Date(Date.now() + DHAKA_OFFSET_MS).getUTCHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

/**
 * Household home: a short overview that points to the pages with the detail. Each kind of content
 * lives in one place: the monthly chart and the by-material numbers on Recycling impact, prices on
 * Sell scrap, the payout list on Money. Here: greeting, four headline numbers, anything that needs
 * the household's action, and the sales in progress.
 */
export default function HomePage() {
  const t = useTranslations("home2");
  const tSell = useTranslations("sell");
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
  const [householdStats, setHouseholdStats] = React.useState<HouseholdStats | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    Promise.allSettled([
      listPickups({ limit: 100 }),
      listPaymentsHistory({ limit: 100 }),
      getRewardsBalance(),
      getHouseholdStats(),
    ])
      .then(async ([pickupsRes, paymentsRes, balanceRes, statsRes]) => {
        if (!active) return;
        // Totals over every record; if this fails the headline numbers fall back to the loaded page.
        setHouseholdStats(statsRes.status === "fulfilled" ? statsRes.value : null);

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
  const earned = householdStats?.earnedBdt ?? completedPayments.reduce((sum, p) => sum + p.amount, 0);
  const paidCount = householdStats?.paidPaymentsCount ?? completedPayments.length;
  const completedPickupsCount = householdStats?.completedPickupsCount ?? completedPickupsList.length;
  const totalKg =
    Math.round(
      (householdStats?.totalKg ??
        completedPickupsList.reduce((sum, p) => sum + p.items.reduce((acc, item) => acc + itemKg(item), 0), 0)) * 10,
    ) / 10;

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
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 });

  // Four headline numbers, each linking to the page with the detail.
  const stats: { label: string; value: string; sub: string; href: string; loading: boolean }[] = [
    {
      label: t("earned"),
      value: `৳${nf.format(Math.round(earned))}`,
      sub: t("paidCount", { count: paidCount }),
      href: "/dashboard/money",
      loading: payments === null && !loadError,
    },
    {
      label: t("activePickups"),
      value: nf.format(ongoing.length),
      sub: t("doneCount", { count: completedPickupsCount }),
      href: "/dashboard/pickups",
      loading: isLoadingHome,
    },
    {
      label: t("points"),
      value: rewards ? nf.format(rewards.greenPointsBalance) : "–",
      sub: rewards ? t("tierMember", { tier: t(`tiers.${rewards.membershipLevel}`) }) : "",
      href: "/dashboard/money#rewards",
      loading: rewards === null && !loadError,
    },
    {
      label: t("scrapSold"),
      value: `${nf.format(totalKg)} ${t("unitKg")}`,
      sub: t("scrapSoldSub"),
      href: "/dashboard/impact",
      loading: isLoadingHome,
    },
  ];

  return (
    <HouseholdMain>
      {/* Greeting, one action, and the portal picture */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#BCE8D3]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6">
            <h1 className={portalType.pageTitle}>
              {t(`greeting.${greeting}`)}
              {user?.fullName ? `, ${user.fullName}` : ""}
            </h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
            <Link
              href="/dashboard/sell"
              className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#147D64] px-6 text-body-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F6550] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              <Recycle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t("sell")}</span>
            </Link>
          </div>
          <div className="flex items-center justify-center lg:col-span-6">
            <PortalPickupArtwork label={t("heroVisualAlt")} className="h-auto w-full max-w-[520px]" />
          </div>
        </div>
      </section>

      {/* Headline numbers: one plain strip with dividers, each opening its page */}
      <section
        aria-label={t("summaryLabel")}
        className="grid grid-cols-2 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:grid-cols-4"
      >
        {stats.map((s, i) => (
          <Link
            key={s.label}
            href={s.href}
            className={cn(
              "group block px-5 py-5 transition-colors hover:bg-[#F8FCFA] sm:px-6",
              i % 2 === 0 && "border-r border-neutral-100",
              i < 2 && "border-b border-neutral-100 lg:border-b-0",
              i === 1 && "lg:border-r",
            )}
          >
            <p className="flex items-center justify-between gap-2 text-caption font-medium text-neutral-500">
              <span className="truncate">{s.label}</span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-neutral-300 transition-colors group-hover:text-[#147D64]"
                aria-hidden="true"
              />
            </p>
            {s.loading ? (
              <div className="mt-2 h-7 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className={`${portalType.statValue} text-neutral-900`}>{s.value}</p>
            )}
            <p className="mt-0.5 truncate text-caption font-semibold text-[#147D64]">{s.sub}</p>
          </Link>
        ))}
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

      {/* Anything waiting on the household */}
      {todos.length > 0 && (
        <section
          aria-labelledby="home-todo"
          className="rounded-3xl border border-warning-500/40 bg-gradient-to-r from-warning-50 via-[#FFFDF7] to-warning-50 p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning-700 shrink-0" aria-hidden="true" />
            <h2 id="home-todo" className={portalType.sectionTitle}>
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

      {/* Sales in progress: a plain list, full width */}
      <section aria-labelledby="home-ongoing" className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 id="home-ongoing" className={portalType.sectionTitle}>
            {t("ongoing")}
            {ongoing.length > 0 && (
              <span className="ml-2 align-middle font-data text-caption font-semibold text-neutral-500">
                {nf.format(ongoing.length)}
              </span>
            )}
          </h2>
          <Link
            href="/dashboard/pickups"
            className="inline-flex items-center gap-1 text-body-sm font-semibold text-[#147D64] hover:text-[#0F6550]"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {isLoadingHome ? (
          <div aria-hidden="true" className="mt-3 divide-y divide-neutral-100">
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center gap-3 py-3.5 animate-pulse">
                <div className="h-10 w-10 rounded-xl bg-neutral-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-[180px] rounded bg-neutral-200" />
                  <div className="h-3 w-[240px] rounded bg-neutral-100" />
                </div>
              </div>
            ))}
          </div>
        ) : ongoing.length > 0 ? (
          <ul className="mt-2 divide-y divide-neutral-100">
            {ongoing.slice(0, 4).map((p) => {
              const itemNames = p.items.map((i) => tSell(`items.${i.category}`)).join(", ");
              const where = p.pickupFormattedAddress ?? p.serviceArea;
              return (
                <li key={p.id}>
                  <Link href="/dashboard/pickups" className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#F8FCFA]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF7F0] text-[#147D64]">
                      <Truck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-sm font-semibold text-neutral-900">{itemNames}</p>
                      <p className="mt-0.5 truncate text-caption text-neutral-500">
                        {t("orderShort", { number: orderNumber(p.id) })} · {describeWhen(p.pickupDate, (k) => tSell(k), locale)}
                        {where ? ` · ${where}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold",
                        STATUS_BADGE_CLASSES[p.status],
                      )}
                    >
                      {tStatus(p.status)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : !loadError ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#F4FBF7] px-4 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#147D64]">
              <Recycle className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-body-sm text-neutral-700">{t("empty")}</p>
          </div>
        ) : null}
      </section>

      {/* Invite: one slim row, the Referrals page has the rest */}
      <section className="flex flex-col gap-4 rounded-3xl border border-[#CBEAD9] bg-gradient-to-r from-[#F4FBF7] to-[#E6F6EE] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#147D64]">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-body !font-semibold text-neutral-900">{t("inviteCard.title")}</h2>
            <p className="mt-0.5 text-body-sm text-neutral-600">{t("inviteCard.desc")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/referrals"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#147D64] bg-white px-5 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
        >
          <span>{t("inviteCard.cta")}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </HouseholdMain>
  );
}
