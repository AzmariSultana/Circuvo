"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Wallet } from "lucide-react";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { PaymentsSection } from "@/components/household/PaymentsSection";
import { RewardsSection } from "@/components/household/RewardsSection";
import { MoneyWalletArtwork } from "@/components/illustrations/MoneyWalletArtwork";
import { isAwaitingCashConfirmation, listPaymentsHistory } from "@/lib/api/payments";
import { getRewardsBalance, type RewardsBalance } from "@/lib/api/rewards";
import { getHouseholdStats } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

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
    // Server totals cover every payment; if that call fails, sum the latest page in the browser.
    const totals = getHouseholdStats()
      .then((s) => ({ ok: true as const, earned: s.earnedBdt, pending: s.pendingBdt }))
      .catch(() =>
        listPaymentsHistory({ limit: 100 }).then((r) => ({ ok: false as const, items: r.items })),
      );
    Promise.allSettled([totals, getRewardsBalance()]).then(
      ([totalsRes, rewardsRes]) => {
        if (!active) return;
        const totalsValue = totalsRes.status === "fulfilled" ? totalsRes.value : null;
        if (totalsValue?.ok) {
          setEarnedTotal(totalsValue.earned);
          setPendingTotal(totalsValue.pending);
        } else if (totalsValue) {
          const mine = totalsValue.items.filter((p) => p.customerId === user.id);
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

  const [tab, setTab] = React.useState<"payments" | "rewards">("payments");
  React.useEffect(() => {
    const fromHash = () => {
      if (window.location.hash === "#rewards") setTab("rewards");
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  const selectTab = (key: "payments" | "rewards") => {
    setTab(key);
    window.history.replaceState(null, "", key === "rewards" ? "#rewards" : window.location.pathname + window.location.search);
  };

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
          <h1 className={portalType.pageTitle}>{t("title")}</h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
        </div>
        <div className="relative z-10 hidden lg:block w-[240px] xl:w-[280px] shrink-0">
          <MoneyWalletArtwork label={t("heroVisualAlt")} className="w-full h-auto" />
        </div>
      </section>

      {/* Three numbers in one plain strip; the tier is shown in full under Green Points */}
      <section
        aria-label={t("title")}
        className="grid grid-cols-1 divide-y divide-neutral-100 rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-5 sm:px-6">
          <p className="text-caption font-medium text-neutral-500">{t("summary.earned")}</p>
          <p className={`${portalType.statValue} text-neutral-900`}>
            {earnedTotal === null ? "–" : `৳${nf.format(earnedTotal)}`}
          </p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className="flex items-center gap-1.5 text-caption font-medium text-neutral-500">
            {hasPending && <AlertCircle className="h-3.5 w-3.5 text-warning-700" aria-hidden="true" />}
            <span>{t("summary.pending")}</span>
          </p>
          <p
            className={cn(
              portalType.statValue,
              hasPending ? "text-warning-700" : "text-neutral-900",
            )}
          >
            {pendingTotal === null ? "–" : `৳${nf.format(pendingTotal)}`}
          </p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className="text-caption font-medium text-neutral-500">{t("summary.points")}</p>
          <p className={`${portalType.statValue} text-[#147D64]`}>
            {rewards ? nf.format(rewards.greenPointsBalance) : "–"}
          </p>
          {rewards && (
            <p className="mt-0.5 text-caption font-semibold text-neutral-500">
              {tHome("tierMember", { tier: tHome(`tiers.${rewards.membershipLevel}`) })}
            </p>
          )}
        </div>
      </section>

      {/* Payments and Green Points as two tabs, so neither is squeezed beside the other */}
      <section className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label={t("title")}
          className="inline-flex self-start rounded-full border border-neutral-200 bg-white p-1 shadow-sm"
        >
          {(["payments", "rewards"] as const).map((key) => (
            <button
              key={key}
              id={`money-tab-${key}`}
              role="tab"
              type="button"
              aria-selected={tab === key}
              aria-controls="money-panel"
              onClick={() => selectTab(key)}
              className={cn(
                "min-h-[40px] rounded-full px-5 text-body-sm font-semibold transition-colors",
                tab === key ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t(key)}
            </button>
          ))}
        </div>

        <div id="money-panel" role="tabpanel" aria-labelledby={`money-tab-${tab}`}>
          {tab === "payments" ? (
            <div id="payments" className="flex flex-col gap-3">
              <p className="text-body-sm text-neutral-600">{t("paymentsSubtitle")}</p>
              {/* PaymentsSection reads ?status= from the payment gateway's return URL. */}
              <React.Suspense fallback={<PaymentsListSkeleton label={tList("loading")} />}>
                <PaymentsSection onPaymentUpdated={() => setSummaryRefreshKey((k) => k + 1)} />
              </React.Suspense>
            </div>
          ) : (
            <div id="rewards" className="flex flex-col gap-3">
              <p className="text-body-sm text-neutral-600">{t("rewardsSubtitle")}</p>
              <RewardsSection />
            </div>
          )}
        </div>
      </section>
    </HouseholdMain>
  );
}
