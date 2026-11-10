"use client";

import * as React from "react";
import {
  Gift,
  Sparkles,
  CheckCircle2,
  Recycle,
  Users,
  Award,
  Target,
  Tag,
  ChevronDown,
  ChevronUp,
  History,
  Diamond,
} from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { resolveApiError } from "@/lib/apiError";
import {
  getRewardsBalance,
  getRewardsHistory,
  claimDiscount,
  type GreenPointsTransaction,
  type RewardReason,
} from "@/lib/api/rewards";
import { cn } from "@/lib/utils";
import { useTranslations, useLocale } from "next-intl";

import { MembershipNotification } from "@/components/MembershipNotification";
import { PlatinumGiftModal } from "@/components/PlatinumGiftModal";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";

type LoadState = "loading" | "ready" | "error";

function formatDateTime(iso: string, intlLocale: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString(intlLocale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  })} · ${date.toLocaleTimeString(intlLocale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  })}`;
}

type TransactionCategory =
  | "ALL"
  | "PICKUP"
  | "REFERRAL"
  | "LOYALTY"
  | "MILESTONE"
  | "GIFT"
  | "DISCOUNT"
  | "BONUS"
  | "OTHER";

interface UnifiedTransaction {
  id: string;
  originalId: string;
  createdAt: string;
  points: number;
  category: TransactionCategory;
  title: string;
  subtitle: string;
  rewardReason?: RewardReason | null;
}

export function RewardsSection() {
  const t = useTranslations("rewardsPage");
  const tCats = useTranslations("wasteCategories");
  const tGift = useTranslations("platinumGiftModal");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = new Intl.NumberFormat(intlLocale);

  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [totalPoints, setTotalPoints] = React.useState<number>(0);
  const [membershipLevel, setMembershipLevel] = React.useState<"BRONZE" | "SILVER" | "GOLD" | "PLATINUM">("BRONZE");

  const [lastDiscountClaimDate, setLastDiscountClaimDate] = React.useState<string | null>(null);
  const [nextDiscountEligibleDate, setNextDiscountEligibleDate] = React.useState<string | null>(null);
  const [isClaimingDiscount, setIsClaimingDiscount] = React.useState(false);
  const [claimDiscountError, setClaimDiscountError] = React.useState<string | null>(null);

  const [selectedGift, setSelectedGift] = React.useState<string | null>(null);
  const [giftClaimDate, setGiftClaimDate] = React.useState<string | null>(null);
  const [nextGiftEligibleDate, setNextGiftEligibleDate] = React.useState<string | null>(null);

  const [isGiftModalOpen, setIsGiftModalOpen] = React.useState(false);

  const [greenPointsTransactions, setGreenPointsTransactions] = React.useState<GreenPointsTransaction[]>([]);

  const [filterTab, setFilterTab] = React.useState<TransactionCategory>("ALL");
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());
  const [retryKey, setRetryKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getRewardsBalance(), getRewardsHistory()])
      .then(([balanceResult, historyResult]) => {
        if (cancelled) return;
        setTotalPoints(balanceResult.totalGreenPoints);
        setMembershipLevel(balanceResult.membershipLevel);

        setLastDiscountClaimDate(balanceResult.lastDiscountClaimDate);
        setNextDiscountEligibleDate(balanceResult.nextDiscountEligibleDate);

        setSelectedGift(balanceResult.selectedGift);
        setGiftClaimDate(balanceResult.giftClaimDate);
        setNextGiftEligibleDate(balanceResult.nextGiftEligibleDate);

        setGreenPointsTransactions(historyResult.items);
        setLoadError(null);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(resolveApiError(err, tErrors, tFields, t("errors.loadGeneric")));
        setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [retryKey, t, tErrors, tFields]);

  // Calculate membership progress
  let nextLevelPoints = 501;
  let nextLevelKey: "SILVER" | "GOLD" | "PLATINUM" = "SILVER";
  let progressPercentage = 0;
  if (membershipLevel === "BRONZE") {
    nextLevelPoints = 501;
    nextLevelKey = "SILVER";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else if (membershipLevel === "SILVER") {
    nextLevelPoints = 1501;
    nextLevelKey = "GOLD";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else if (membershipLevel === "GOLD") {
    nextLevelPoints = 3000;
    nextLevelKey = "PLATINUM";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else {
    progressPercentage = 100;
  }
  progressPercentage = Math.min(Math.max(progressPercentage, 0), 100);

  // Benefits
  const benefits: string[] = [];
  if (membershipLevel === "BRONZE") {
    benefits.push(t("benefitsList.bronzeBadge"));
  } else if (membershipLevel === "SILVER") {
    benefits.push(t("benefitsList.extraPoints5"), t("benefitsList.silverBadge"));
  } else if (membershipLevel === "GOLD") {
    benefits.push(t("benefitsList.extraPoints10"), t("benefitsList.ecoShopDiscount"), t("benefitsList.goldBadge"));
  } else if (membershipLevel === "PLATINUM") {
    benefits.push(t("benefitsList.extraPoints15"), t("benefitsList.exclusiveEcoGifts"), t("benefitsList.platinumBadge"));
  }

  const isEligibleForDiscount =
    (membershipLevel === "GOLD" || membershipLevel === "PLATINUM") &&
    (!nextDiscountEligibleDate || new Date() >= new Date(nextDiscountEligibleDate));

  const isEligibleForGift =
    membershipLevel === "PLATINUM" &&
    (!nextGiftEligibleDate || new Date() >= new Date(nextGiftEligibleDate));

  async function handleClaimDiscount() {
    setIsClaimingDiscount(true);
    setClaimDiscountError(null);
    try {
      const result = await claimDiscount();
      setLastDiscountClaimDate(result.lastDiscountClaimDate);
      setNextDiscountEligibleDate(result.nextDiscountEligibleDate);
    } catch (err) {
      setClaimDiscountError(resolveApiError(err, tErrors, tFields, t("errors.claimDiscountFailed")));
    } finally {
      setIsClaimingDiscount(false);
    }
  }

  function getGiftName(giftKey: string): string {
    try {
      return (tGift as unknown as (k: string) => string)(`gifts.${giftKey}.name`) || giftKey;
    } catch {
      return giftKey;
    }
  }

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(intlLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });

  const unifiedTransactions = React.useMemo(() => {
    const list: UnifiedTransaction[] = [];

    greenPointsTransactions.forEach((tx) => {
      let category = tx.category as TransactionCategory;
      if (!category || category === "OTHER") {
        const lowerDesc = tx.description.toLowerCase();
        if (lowerDesc.includes("pickup")) category = "PICKUP";
        else if (lowerDesc.includes("referral")) category = "REFERRAL";
        else if (lowerDesc.includes("loyalty")) category = "LOYALTY";
        else if (lowerDesc.includes("milestone")) category = "MILESTONE";
        else if (lowerDesc.includes("gift")) category = "GIFT";
        else if (lowerDesc.includes("discount")) category = "DISCOUNT";
        else if (lowerDesc.includes("bonus")) category = "BONUS";
        else if (tx.type === "EARNED") category = "BONUS";
        else category = "OTHER";
      }

      list.push({
        id: `gp-${tx.id}`,
        originalId: tx.id,
        createdAt: tx.createdAt,
        points: tx.type === "EARNED" ? tx.points : -tx.points,
        category,
        title: tx.description,
        subtitle: formatDateTime(tx.createdAt, intlLocale),
        rewardReason: tx.rewardReason,
      });
    });

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [greenPointsTransactions, intlLocale]);

  const getCategoryConfig = (category: TransactionCategory) => {
    switch (category) {
      case "PICKUP":
        return { icon: Recycle, color: "text-primary-700", bg: "bg-primary-50" };
      case "REFERRAL":
        return { icon: Users, color: "text-info-700", bg: "bg-info-50" };
      case "LOYALTY":
        return { icon: Award, color: "text-primary-800", bg: "bg-primary-100" };
      case "MILESTONE":
        return { icon: Target, color: "text-warning-700", bg: "bg-warning-50" };
      case "GIFT":
        return { icon: Gift, color: "text-violet-700", bg: "bg-violet-50" };
      case "DISCOUNT":
        return { icon: Tag, color: "text-warning-700", bg: "bg-warning-50" };
      case "BONUS":
        return { icon: Sparkles, color: "text-info-700", bg: "bg-info-50" };
      default:
        return { icon: History, color: "text-neutral-700", bg: "bg-neutral-100" };
    }
  };

  const groupedTransactions = React.useMemo(() => {
    const filtered = unifiedTransactions.filter((tx) => filterTab === "ALL" || tx.category === filterTab);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const groups: { label: string; items: UnifiedTransaction[] }[] = [
      { label: t("groups.today"), items: [] },
      { label: t("groups.yesterday"), items: [] },
      { label: t("groups.earlier"), items: [] },
    ];

    filtered.forEach((tx) => {
      const txDate = new Date(tx.createdAt);
      txDate.setHours(0, 0, 0, 0);

      if (txDate.getTime() === today.getTime()) {
        groups[0].items.push(tx);
      } else if (txDate.getTime() === yesterday.getTime()) {
        groups[1].items.push(tx);
      } else {
        groups[2].items.push(tx);
      }
    });

    return groups.filter((g) => g.items.length > 0);
  }, [unifiedTransactions, filterTab, t]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const showDiscountPerk = membershipLevel === "GOLD" || membershipLevel === "PLATINUM";
  const showGiftPerk = membershipLevel === "PLATINUM";
  const hasActionablePerkNotice =
    (membershipLevel === "GOLD" && isEligibleForDiscount) ||
    (membershipLevel === "PLATINUM" && isEligibleForGift);

  return (
    <div className="flex flex-col gap-6">
      {loadState === "loading" && (
        <div
          role="status"
          aria-label={t("loading")}
          className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm animate-pulse"
        >
          <div className="h-5 w-[144px] rounded bg-neutral-200" />
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-neutral-200" />
            <div className="h-6 w-[176px] rounded bg-neutral-200" />
          </div>
          <div className="h-10 w-[224px] rounded bg-neutral-100" />
          <div className="h-2 w-full rounded-full bg-neutral-200" />
        </div>
      )}

      {loadState === "error" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              setLoadState("loading");
              setLoadError(null);
              setRetryKey((k) => k + 1);
            }}
            className="min-h-[48px] self-start rounded-xl border-2 border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {loadState === "ready" && (
        <div className="flex flex-col gap-6">
          {hasActionablePerkNotice && (
            <MembershipNotification
              level={membershipLevel}
              goldEligible={membershipLevel === "GOLD" && isEligibleForDiscount}
              platinumEligible={membershipLevel === "PLATINUM" && isEligibleForGift}
            />
          )}

          {/* Tier Progress & Benefits Card */}
          <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            <div className="border-b border-[#DFECE5] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {membershipLevel === "BRONZE" && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-warning-500/30 bg-warning-50 text-warning-700 shadow-sm">
                      <Award className="h-6 w-6" />
                    </div>
                  )}
                  {membershipLevel === "SILVER" && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-neutral-300 bg-white text-neutral-800 shadow-sm">
                      <Award className="h-6 w-6" />
                    </div>
                  )}
                  {membershipLevel === "GOLD" && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-warning-500/50 bg-warning-50 text-warning-700 shadow-sm">
                      <Award className="h-6 w-6" />
                    </div>
                  )}
                  {membershipLevel === "PLATINUM" && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#147D64] bg-[#147D64] text-white shadow-sm">
                      <Diamond className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-heading text-h4 font-bold text-[#152822]">
                      {membershipLevel !== "PLATINUM"
                        ? t("progressToNext", { level: t(`levels.${nextLevelKey}`) })
                        : t("maxMembershipAchieved")}
                    </h3>
                    {membershipLevel !== "PLATINUM" && (
                      <p className="mt-1 font-data text-body-sm font-semibold tabular-nums text-[#526B62]">
                        {nf.format(totalPoints)} / {nf.format(nextLevelPoints)} {t("pts")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#CBEAD9] bg-white/95 px-4 py-3 shadow-sm">
                  <p className="text-caption font-medium text-[#526B62]">{t("totalLifetimePoints")}</p>
                  <p className="mt-1 font-data text-data-lg font-bold tabular-nums text-[#147D64] leading-none">
                    {nf.format(totalPoints)}{" "}
                    <span className="text-caption font-semibold text-[#526B62]">{t("pts")}</span>
                  </p>
                </div>
              </div>

              {membershipLevel !== "PLATINUM" && (
                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-[#CBEAD9]">
                  <div
                    className="h-2.5 rounded-full bg-[#147D64] transition-all duration-1000"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              )}
            </div>

            {/* Tier Benefits Strip */}
            <div className="p-5 sm:p-6">
              <h4 className="font-heading text-body font-bold text-[#152822] mb-3">{t("benefits")}</h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {benefits.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-2xl border border-[#E6EFEA] bg-[#F7FCF9] px-4 py-3 text-body-sm font-medium text-[#152822]"
                  >
                    <CheckCircle2 className="h-5 w-5 text-[#147D64] shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Redeemable Tier Perks (Gold / Platinum) */}
          {(showDiscountPerk || showGiftPerk) && (
            <div
              className={cn(
                "grid grid-cols-1 gap-4",
                showDiscountPerk && showGiftPerk && "md:grid-cols-2",
              )}
            >
              {showDiscountPerk && (
                <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-warning-500/30 bg-warning-50 text-warning-700 shrink-0">
                        <Tag className="h-5 w-5" />
                      </div>
                      <h3 className="font-heading text-h4 font-bold text-neutral-900">
                        {t("ecoShopDiscountTitle")}
                      </h3>
                    </div>
                    <p className="text-body-sm text-neutral-600 mt-1 mb-4">
                      {t("ecoShopDiscountDesc", { level: t(`levels.${membershipLevel}`) })}
                    </p>

                    {lastDiscountClaimDate && (
                      <div className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                        <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500 mb-2">
                          {t("couponStatus")}
                        </p>
                        <p className="flex items-center gap-2 text-body-sm font-semibold text-neutral-900 mb-2">
                          <CheckCircle2 className="h-4 w-4 text-success-700 shrink-0" />
                          <span>{t("coupon5Off")}</span>
                        </p>
                        <div className="flex flex-col gap-1 text-body-sm">
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-600">{t("claimedOn")}</span>
                            <span className="font-semibold text-neutral-900">
                              {formatDate(lastDiscountClaimDate)}
                            </span>
                          </div>
                          {nextDiscountEligibleDate && (
                            <div className="flex justify-between gap-2">
                              <span className="text-neutral-600">{t("nextEligibleClaim")}</span>
                              <span className="font-semibold text-neutral-900">
                                {formatDate(nextDiscountEligibleDate)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {claimDiscountError && (
                      <div className="mb-3">
                        <ErrorBanner>{claimDiscountError}</ErrorBanner>
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => void handleClaimDiscount()}
                      disabled={!isEligibleForDiscount || isClaimingDiscount}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-primary-700 px-4 text-body font-semibold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                    >
                      {isClaimingDiscount
                        ? t("claiming")
                        : isEligibleForDiscount
                          ? t("claimDiscount")
                          : t("claimed")}
                    </button>
                    {!isEligibleForDiscount && nextDiscountEligibleDate && (
                      <p className="mt-2 text-center text-caption font-medium text-neutral-600">
                        {t("availableAgainOn", { date: formatDate(nextDiscountEligibleDate) })}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {showGiftPerk && (
                <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-50 text-violet-700 shrink-0">
                        <Gift className="h-5 w-5" />
                      </div>
                      <h3 className="font-heading text-h4 font-bold text-neutral-900">
                        {t("exclusiveEcoGiftTitle")}
                      </h3>
                    </div>
                    <p className="text-body-sm text-neutral-600 mt-1 mb-4">{t("exclusiveEcoGiftDesc")}</p>

                    {selectedGift && (
                      <div className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                        <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500 mb-2">
                          {t("giftStatus")}
                        </p>
                        <p className="flex items-center gap-2 text-body-sm font-semibold text-neutral-900 mb-2">
                          <CheckCircle2 className="h-4 w-4 text-success-700 shrink-0" />
                          <span>{getGiftName(selectedGift)}</span>
                        </p>
                        <div className="flex flex-col gap-1 text-body-sm">
                          {giftClaimDate && (
                            <div className="flex justify-between gap-2">
                              <span className="text-neutral-600">{t("claimedOn")}</span>
                              <span className="font-semibold text-neutral-900">{formatDate(giftClaimDate)}</span>
                            </div>
                          )}
                          {nextGiftEligibleDate && (
                            <div className="flex justify-between gap-2">
                              <span className="text-neutral-600">{t("nextEligibleClaim")}</span>
                              <span className="font-semibold text-neutral-900">
                                {formatDate(nextGiftEligibleDate)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setIsGiftModalOpen(true)}
                      disabled={!isEligibleForGift}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-primary-700 px-4 text-body font-semibold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                    >
                      {isEligibleForGift ? t("claimGift") : t("claimed")}
                    </button>
                    {!isEligibleForGift && nextGiftEligibleDate && (
                      <p className="mt-2 text-center text-caption font-medium text-neutral-600">
                        {t("availableAgainOn", { date: formatDate(nextGiftEligibleDate) })}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Transaction History */}
          <div className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
            <div>
              <h3 className="font-heading text-h4 font-bold text-neutral-900">{t("historyTitle")}</h3>
              <p className="mt-1 text-body-sm text-neutral-600">{t("historySubtitle")}</p>
            </div>

            {unifiedTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 px-4 py-10 text-center">
                <Icon icon={History} size="lg" className="text-neutral-500" aria-hidden />
                <div>
                  <p className="font-heading text-body font-bold text-neutral-900">{t("noHistoryYet")}</p>
                  <p className="mt-1 text-body-sm text-neutral-600">{t("noHistoryDesc")}</p>
                </div>
              </div>
            ) : (
              <>
                {/* Filter pills */}
                <div className="flex flex-wrap gap-2">
                  {(["ALL", "PICKUP", "REFERRAL", "LOYALTY", "BONUS"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterTab(tab)}
                      className={cn(
                        "min-h-[48px] rounded-xl px-4 py-2 text-body-sm font-semibold transition-colors",
                        filterTab === tab
                          ? "bg-primary-700 text-white shadow-sm"
                          : "border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100",
                      )}
                    >
                      {t(`filters.${tab.toLowerCase()}`)}
                    </button>
                  ))}
                </div>

                {/* Grouped transaction list */}
                <div className="flex flex-col gap-5">
                  {groupedTransactions.map((group) => (
                    <div key={group.label} className="flex flex-col gap-2">
                      <h4 className="text-caption font-semibold uppercase tracking-wide text-neutral-500">
                        {group.label}
                      </h4>
                      <div className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
                        {group.items.map((tx) => {
                          const config = getCategoryConfig(tx.category);
                          const isExpanded = expandedIds.has(tx.id);
                          const isPickup = Boolean(tx.category === "PICKUP" && tx.rewardReason);

                          return (
                            <div key={tx.id} className="flex flex-col">
                              {isPickup ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(tx.id)}
                                  aria-expanded={isExpanded}
                                  className="flex min-h-[64px] w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-neutral-50"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={cn(
                                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                                        config.bg,
                                        config.color,
                                      )}
                                    >
                                      <Icon icon={config.icon} size="md" className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate text-body-sm sm:text-body font-semibold text-neutral-900">
                                        {((t.raw("txDescriptions") || {}) as Record<string, string>)[tx.title] || tx.title}
                                      </p>
                                      <p className="text-caption sm:text-body-sm text-neutral-500">{tx.subtitle}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span
                                      className={cn(
                                        "font-data text-body font-bold whitespace-nowrap tabular-nums",
                                        tx.points > 0 ? "text-success-700" : "text-neutral-900",
                                      )}
                                    >
                                      {tx.points > 0 ? "+" : ""}
                                      {nf.format(tx.points)} {t("pts")}
                                    </span>
                                    <div className="text-neutral-500">
                                      {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                                    </div>
                                  </div>
                                </button>
                              ) : (
                                <div className="flex min-h-[64px] items-center justify-between gap-4 p-4">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={cn(
                                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                                        config.bg,
                                        config.color,
                                      )}
                                    >
                                      <Icon icon={config.icon} size="md" className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate text-body-sm sm:text-body font-semibold text-neutral-900">
                                        {((t.raw("txDescriptions") || {}) as Record<string, string>)[tx.title] || tx.title}
                                      </p>
                                      <p className="text-caption sm:text-body-sm text-neutral-500">{tx.subtitle}</p>
                                    </div>
                                  </div>
                                  <span
                                    className={cn(
                                      "font-data text-body font-bold whitespace-nowrap tabular-nums shrink-0",
                                      tx.points > 0 ? "text-success-700" : "text-neutral-900",
                                    )}
                                  >
                                    {tx.points > 0 ? "+" : ""}
                                    {nf.format(tx.points)} {t("pts")}
                                  </span>
                                </div>
                              )}

                              {/* Expanded pickup breakdown */}
                              {isPickup && isExpanded && tx.rewardReason && (
                                <div className="flex flex-col gap-3 border-t border-neutral-200 bg-neutral-50/70 px-4 py-4">
                                  {tx.rewardReason.materials.length > 0 && (
                                    <div>
                                      <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500 mb-2">
                                        {t("materials")}
                                      </p>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {tx.rewardReason.materials.map((mat, i) => (
                                          <div
                                            key={i}
                                            className="flex items-center justify-between gap-2 rounded-xl border border-[#DFECE5] bg-white px-3 py-2.5 text-body-sm font-semibold text-[#152822]"
                                          >
                                            <span className="flex items-center gap-2 min-w-0">
                                              <MaterialCategorySticker category={mat.category} className="h-7 w-8 shrink-0" />
                                              <span className="truncate">
                                                {((tCats as unknown as (k: string) => string)(`${mat.category}.label`) ||
                                                  mat.category
                                                ).replace(`${mat.category}.label`, mat.category)}{" "}
                                                <span className="font-normal text-[#526B62]">
                                                  ({nf.format(mat.weight)} {t("unitKg")})
                                                </span>
                                              </span>
                                            </span>
                                            <span className="font-data text-[#147D64] tabular-nums shrink-0">
                                              +{nf.format(mat.points)} {t("pts")}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  {tx.rewardReason.bonuses.length > 0 && (
                                    <div>
                                      <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500 mb-2">
                                        {t("bonuses")}
                                      </p>
                                      <div className="flex flex-col gap-2">
                                        {tx.rewardReason.bonuses.map((bonus, i) => (
                                          <div
                                            key={i}
                                            className="flex items-center justify-between rounded-xl border border-success-500/30 bg-success-50 px-3 py-2 text-body-sm font-semibold text-success-700"
                                          >
                                            <span>
                                              {((t.raw("txBonuses") || {}) as Record<string, string>)[bonus.name] ||
                                                bonus.name}
                                            </span>
                                            <span className="font-data tabular-nums">
                                              +{nf.format(bonus.points)} {t("pts")}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <PlatinumGiftModal
        isOpen={isGiftModalOpen}
        onClose={() => setIsGiftModalOpen(false)}
        onClaimed={(gift, date, nextDate) => {
          setSelectedGift(gift);
          setGiftClaimDate(date);
          setNextGiftEligibleDate(nextDate);
        }}
      />
    </div>
  );
}
