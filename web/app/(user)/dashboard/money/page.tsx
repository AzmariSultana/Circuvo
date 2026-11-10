"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Award, Clock, Sparkles, Wallet } from "lucide-react";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { PaymentsSection } from "@/components/household/PaymentsSection";
import { RewardsSection } from "@/components/household/RewardsSection";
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
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-neutral-900 tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-body-sm sm:text-body text-neutral-600 max-w-2xl">{t("subtitle")}</p>
      </section>

      {/* Top KPI Summary Strip */}
      <section aria-label={t("title")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("summary.earned")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900 leading-none">
            {earnedTotal === null ? "—" : `৳${nf.format(earnedTotal)}`}
          </p>
        </div>

        <div
          className={cn(
            "rounded-2xl border p-5 shadow-sm",
            hasPending ? "border-warning-500/40 bg-warning-50/40" : "border-neutral-200 bg-white",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("summary.pending")}</span>
            <span
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl",
                hasPending ? "bg-warning-50 text-warning-700" : "bg-neutral-100 text-neutral-600",
              )}
            >
              {hasPending ? (
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Clock className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </div>
          <p
            className={cn(
              "mt-3 font-data text-data-xl font-bold tabular-nums leading-none",
              hasPending ? "text-warning-700" : "text-neutral-900",
            )}
          >
            {pendingTotal === null ? "—" : `৳${nf.format(pendingTotal)}`}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("summary.points")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 text-success-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900 leading-none">
            {rewards ? nf.format(rewards.greenPointsBalance) : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("summary.tier")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
              <Award className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-heading text-h2 font-bold text-neutral-900 leading-none">
            {rewards ? tHome(`tiers.${rewards.membershipLevel}`) : "—"}
          </p>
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
