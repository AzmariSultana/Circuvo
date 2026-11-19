"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Award, Clock, Sparkles, Wallet } from "lucide-react";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { PaymentsSection } from "@/components/household/PaymentsSection";
import { RewardsSection } from "@/components/household/RewardsSection";
import { BotanicalSproutSticker } from "@/components/illustrations/EcoIllustrations";
import { MoneyWalletArtwork } from "@/components/illustrations/MoneyWalletArtwork";
import { isAwaitingCashConfirmation, listPaymentsHistory } from "@/lib/api/payments";
import { getRewardsBalance, type RewardsBalance } from "@/lib/api/rewards";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";

function PaymentsListSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-start justify-between gap-3 p-5 animate-pulse">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="h-4 w-[144px] rounded bg-neutral-200" />
            <div className="h-4 w-[192px] rounded bg-neutral-100" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="h-6 w-20 rounded bg-neutral-200" />
            <div className="h-4 w-16 rounded bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Money & Green Rewards workspace: KPI summary row + 2-column Payments & Rewards split. */
export default function MoneyPage() {
  const t = useTranslations("moneyPage");
  const tHome = useTranslations("home2");
  const tList = useTranslations("moneyList");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 });
  const { user } = useAuth();

  const [earnedTotal, setEarnedTotal] = React.useState<number | null>(null);
  const [pendingTotal, setPendingTotal] = React.useState<number | null>(null);
  const [rewards, setRewards] = React.useState<RewardsBalance | null>(null);
  const [summaryRefreshKey, setSummaryRefreshKey] = React.useState(0);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.allSettled([listPaymentsHistory({ limit: 50 }), getRewardsBalance()]).then(
      ([paymentsRes, rewardsRes]) => {
        if (!active) return;
        if (paymentsRes.status === "fulfilled") {
          const mine = paymentsRes.value.items.filter((p) => p.customerId === user.id);
          const completedSum = mine
            .filter((p) => p.status === "COMPLETED")
            .reduce((acc, p) => acc + p.amount, 0);
          const pendingSum = mine
            .filter((p) => isAwaitingCashConfirmation(p) || p.status === "PENDING")
            .reduce((acc, p) => acc + p.amount, 0);
          setEarnedTotal(completedSum);
          setPendingTotal(pendingSum);
        }
        if (rewardsRes.status === "fulfilled") {
          setRewards(rewardsRes.value);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [user, summaryRefreshKey]);

  const hasPending = (pendingTotal ?? 0) > 0;

  return (
    <HouseholdMain>
      {/* Page Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 min-w-0 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-[#147D64] border border-[#C6E7D7] shadow-sm mb-2">
            <Wallet className="h-4 w-4" aria-hidden="true" />
            <span>{t("badge")}</span>
          </span>
          <h1 className="font-heading text-h1 font-extrabold text-neutral-900 tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
        </div>
        <div className="relative z-10 hidden lg:block w-[240px] xl:w-[280px] shrink-0">
          <MoneyWalletArtwork label={t("heroVisualAlt")} className="w-full h-auto" />
        </div>
      </section>

      {/* Top KPI Summary Strip (Horizontal Icon-Left Pastel Capsules) */}
      <section aria-label={t("title")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-4 rounded-3xl border border-[#CDEADF] bg-gradient-to-br from-[#EAF8F2] via-[#FFFFFF] to-[#F2FAF6] p-5 shadow-sm">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#147D64] text-white shadow-sm">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-body-sm font-semibold text-neutral-600 truncate">{t("summary.earned")}</span>
            <p className="mt-1 font-data text-data-xl font-extrabold tabular-nums text-neutral-900 leading-none">
              {earnedTotal === null ? "-" : `৳${nf.format(earnedTotal)}`}
            </p>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-4 rounded-3xl border p-5 shadow-sm",
            hasPending
              ? "border-[#FCE3C0] bg-gradient-to-br from-[#FFFDF7] via-[#FFFFFF] to-[#FEF5E7]"
              : "border-[#D4E4FA] bg-gradient-to-br from-[#EDF5FF] via-[#FFFFFF] to-[#F5F9FF]",
          )}
        >
          <span
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm",
              hasPending ? "bg-warning-600 text-white" : "bg-[#2563EB] text-white",
            )}
          >
            {hasPending ? (
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Clock className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-body-sm font-semibold text-neutral-600 truncate">{t("summary.pending")}</span>
            <p
              className={cn(
                "mt-1 font-data text-data-xl font-extrabold tabular-nums leading-none",
                hasPending ? "text-warning-700" : "text-neutral-900",
              )}
            >
              {pendingTotal === null ? "-" : `৳${nf.format(pendingTotal)}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-3xl border border-[#D5ECD8] bg-gradient-to-br from-[#EEF9F0] via-[#FFFFFF] to-[#F6FCF7] p-5 shadow-sm">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#16A34A] text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-body-sm font-semibold text-neutral-600 truncate">{t("summary.points")}</span>
            <p className="mt-1 font-data text-data-xl font-extrabold tabular-nums text-neutral-900 leading-none">
              {rewards ? nf.format(rewards.greenPointsBalance) : "-"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-3xl border border-[#E2D6FA] bg-gradient-to-br from-[#F3EEFF] via-[#FFFFFF] to-[#FAF8FF] p-5 shadow-sm">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#7C3AED] text-white shadow-sm">
            <Award className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-sm font-semibold text-neutral-600 truncate">{t("summary.tier")}</span>
              <BotanicalSproutSticker className="h-6 w-7 shrink-0" />
            </div>
            <p className="mt-1 font-heading text-h2 font-extrabold text-neutral-900 leading-none">
              {rewards ? tHome(`tiers.${rewards.membershipLevel}`) : "-"}
            </p>
          </div>
        </div>
      </section>

      {/* Main 12-Column Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section aria-labelledby="money-payments" className="lg:col-span-5 flex flex-col gap-4">
          <div>
            <h2 id="money-payments" className="font-heading text-h3 font-bold text-neutral-900">
              {t("payments")}
            </h2>
            <p className="mt-1 text-body-sm text-neutral-600">{t("paymentsSubtitle")}</p>
          </div>
          {/* PaymentsSection reads ?status= from the payment gateway's return URL. */}
          <React.Suspense fallback={<PaymentsListSkeleton label={tList("loading")} />}>
            <PaymentsSection onPaymentUpdated={() => setSummaryRefreshKey((k) => k + 1)} />
          </React.Suspense>
        </section>

        <section id="rewards" aria-labelledby="money-rewards" className="lg:col-span-7 flex flex-col gap-4">
          <div>
            <h2 id="money-rewards" className="font-heading text-h3 font-bold text-neutral-900">
              {t("rewards")}
            </h2>
            <p className="mt-1 text-body-sm text-neutral-600">{t("rewardsSubtitle")}</p>
          </div>
          <RewardsSection />
        </section>
      </div>
    </HouseholdMain>
  );
}
