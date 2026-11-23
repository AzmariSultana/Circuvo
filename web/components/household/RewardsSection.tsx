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

const HISTORY_PREVIEW = 5;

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
  // Only the latest entries show until the household asks for the rest.
  const [showAllHistory, setShowAllHistory] = React.useState(false);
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
    const filtered = unifiedTransactions
      .filter((tx) => filterTab === "ALL" || tx.category === filterTab)
      .slice(0, showAllHistory ? undefined : HISTORY_PREVIEW);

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
  }, [unifiedTransactions, filterTab, showAllHistory, t]);
  const filteredCount = unifiedTransactions.filter((tx) => filterTab === "ALL" || tx.category === filterTab).length;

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
          {/* Membership: tier, progress and benefits in one plain section */}
          <section className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                    membershipLevel === "PLATINUM" ? "bg-[#147D64] text-white" : "bg-[#EAF7F0] text-[#147D64]",
                  )}
                >
                  {membershipLevel === "PLATINUM" ? <Diamond className="h-5 w-5" /> : <Award className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading text-h4 font-bold text-neutral-900">
                    {membershipLevel !== "PLATINUM"
                      ? t("progressToNext", { level: t(`levels.${nextLevelKey}`) })
                      : t("maxMembershipAchieved")}
                  </h3>
                  <p className="mt-0.5 text-caption text-neutral-500">
                    {membershipLevel !== "PLATINUM"
                      ? `${nf.format(totalPoints)} / ${nf.format(nextLevelPoints)} ${t("pts")}`
                      : `${t("totalLifetimePoints")}: ${nf.format(totalPoints)} ${t("pts")}`}
                  </p>
                </div>
              </div>
            </div>

            {membershipLevel !== "PLATINUM" && (
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-2 rounded-full bg-[#147D64] transition-all duration-1000"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            )}

            <div className="mt-5 border-t border-neutral-100 pt-4">
              <h4 className="text-caption font-semibold text-neutral-500">{t("benefits")}</h4>
              <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                {benefits.map((b, i) => (
                  <li key={i} className="flex items-center gap-2 text-body-sm font-medium text-neutral-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#147D64]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Tier perks (Gold / Platinum): one row each, with its own claim button */}
          {(showDiscountPerk || showGiftPerk) && (
            <section className="rounded-3xl border border-[#DFECE5] bg-white px-5 sm:px-6 shadow-sm">
              <ul className="divide-y divide-neutral-100">
                {showDiscountPerk && (
                  <li className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
                        <Tag className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-body-sm font-semibold text-neutral-900">{t("ecoShopDiscountTitle")}</h3>
                        <p className="mt-0.5 text-caption text-neutral-600">
                          {t("ecoShopDiscountDesc", { level: t(`levels.${membershipLevel}`) })}
                        </p>
                        {lastDiscountClaimDate && (
                          <p className="mt-1 flex items-center gap-1.5 text-caption font-medium text-success-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {t("coupon5Off")} · {t("claimedOn")} {formatDate(lastDiscountClaimDate)}
                            </span>
                          </p>
                        )}
                        {claimDiscountError && (
                          <div className="mt-2">
                            <ErrorBanner>{claimDiscountError}</ErrorBanner>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <button
                        type="button"
                        onClick={() => void handleClaimDiscount()}
                        disabled={!isEligibleForDiscount || isClaimingDiscount}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white hover:bg-[#0F6550] disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500 transition-colors"
                      >
                        {isClaimingDiscount
                          ? t("claiming")
                          : isEligibleForDiscount
                            ? t("claimDiscount")
                            : t("claimed")}
                      </button>
                      {!isEligibleForDiscount && nextDiscountEligibleDate && (
                        <p className="mt-1 text-caption text-neutral-500">
                          {t("availableAgainOn", { date: formatDate(nextDiscountEligibleDate) })}
                        </p>
                      )}
                    </div>
                  </li>
                )}

                {showGiftPerk && (
                  <li className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                        <Gift className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-body-sm font-semibold text-neutral-900">{t("exclusiveEcoGiftTitle")}</h3>
                        <p className="mt-0.5 text-caption text-neutral-600">{t("exclusiveEcoGiftDesc")}</p>
                        {selectedGift && (
                          <p className="mt-1 flex items-center gap-1.5 text-caption font-medium text-success-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {getGiftName(selectedGift)}
                              {giftClaimDate ? ` · ${t("claimedOn")} ${formatDate(giftClaimDate)}` : ""}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <button
                        type="button"
                        onClick={() => setIsGiftModalOpen(true)}
                        disabled={!isEligibleForGift}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white hover:bg-[#0F6550] disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500 transition-colors"
                      >
                        {isEligibleForGift ? t("claimGift") : t("claimed")}
                      </button>
                      {!isEligibleForGift && nextGiftEligibleDate && (
                        <p className="mt-1 text-caption text-neutral-500">
                          {t("availableAgainOn", { date: formatDate(nextGiftEligibleDate) })}
                        </p>
                      )}
                    </div>
                  </li>
                )}
              </ul>
            </section>
          )}

          {/* Points history: filters and a plain list */}
          <section className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-heading text-h4 font-bold text-neutral-900">{t("historyTitle")}</h3>
                <p className="mt-0.5 text-caption text-neutral-500">{t("historySubtitle")}</p>
              </div>
              {unifiedTransactions.length > 0 && (
                <div className="inline-flex flex-wrap gap-1 self-start rounded-full border border-neutral-200 bg-white p-1">
                  {(["ALL", "PICKUP", "REFERRAL", "LOYALTY", "BONUS"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setFilterTab(tab);
                        setShowAllHistory(false);
                      }}
                      aria-pressed={filterTab === tab}
                      className={cn(
                        "min-h-[36px] rounded-full px-3.5 text-caption font-semibold transition-colors",
                        filterTab === tab ? "bg-[#147D64] text-white" : "text-neutral-600 hover:text-neutral-900",
                      )}
                    >
                      {t(`filters.${tab.toLowerCase()}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {unifiedTransactions.length === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-4 py-10 text-center">
                <Icon icon={History} size="lg" className="text-neutral-500" aria-hidden />
                <div>
                  <p className="font-heading text-body font-bold text-neutral-900">{t("noHistoryYet")}</p>
                  <p className="mt-1 text-body-sm text-neutral-600">{t("noHistoryDesc")}</p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                {/* A filter with no matching entries would otherwise leave the list blank. */}
                {groupedTransactions.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-neutral-300 px-4 py-6 text-center text-body-sm text-neutral-600">
                    {t("noFilteredHistory")}
                  </p>
                )}
                {groupedTransactions.map((group) => (
                  <div key={group.label}>
                    <h4 className="text-caption font-semibold text-neutral-500">{group.label}</h4>
                    <ul className="mt-1 divide-y divide-neutral-100">
                      {group.items.map((tx) => {
                        const config = getCategoryConfig(tx.category);
                        const isExpanded = expandedIds.has(tx.id);
                        const isPickup = Boolean(tx.category === "PICKUP" && tx.rewardReason);
                        const title = ((t.raw("txDescriptions") || {}) as Record<string, string>)[tx.title] || tx.title;
                        const rowInner = (
                          <>
                            <div className="flex min-w-0 items-center gap-3">
                              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", config.bg, config.color)}>
                                <Icon icon={config.icon} size="md" className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-body-sm font-semibold text-neutral-900">{title}</p>
                                <p className="text-caption text-neutral-500">{tx.subtitle}</p>
                              </div>
                            </div>
                            <span className="flex shrink-0 items-center gap-1.5">
                              <span
                                className={cn(
                                  "font-data text-body-sm font-bold whitespace-nowrap tabular-nums",
                                  tx.points > 0 ? "text-success-700" : "text-neutral-900",
                                )}
                              >
                                {tx.points > 0 ? "+" : ""}
                                {nf.format(tx.points)} {t("pts")}
                              </span>
                              {isPickup &&
                                (isExpanded ? (
                                  <ChevronUp className="h-4 w-4 text-neutral-400" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 text-neutral-400" />
                                ))}
                            </span>
                          </>
                        );

                        return (
                          <li key={tx.id}>
                            {isPickup ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(tx.id)}
                                aria-expanded={isExpanded}
                                className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-xl px-2 py-3 text-left transition-colors hover:bg-[#F8FCFA]"
                              >
                                {rowInner}
                              </button>
                            ) : (
                              <div className="flex items-center justify-between gap-4 py-3">{rowInner}</div>
                            )}

                            {/* Expanded pickup breakdown */}
                            {isPickup && isExpanded && tx.rewardReason && (
                              <div className="mb-3 ml-12 flex flex-col gap-3 rounded-2xl bg-[#F6FBF8] px-4 py-3">
                                {tx.rewardReason.materials.length > 0 && (
                                  <div>
                                    <p className="text-caption font-semibold text-neutral-500">{t("materials")}</p>
                                    <ul className="mt-1 divide-y divide-[#E3F0E9]">
                                      {tx.rewardReason.materials.map((mat, i) => (
                                        <li key={i} className="flex items-center justify-between gap-2 py-2 text-body-sm">
                                          <span className="flex min-w-0 items-center gap-2">
                                            <MaterialCategorySticker category={mat.category} className="h-6 w-7 shrink-0" />
                                            <span className="truncate font-medium text-neutral-900">
                                              {((tCats as unknown as (k: string) => string)(`${mat.category}.label`) ||
                                                mat.category
                                              ).replace(`${mat.category}.label`, mat.category)}{" "}
                                              <span className="font-normal text-neutral-500">
                                                ({nf.format(mat.weight)} {t("unitKg")})
                                              </span>
                                            </span>
                                          </span>
                                          <span className="shrink-0 font-data font-semibold tabular-nums text-[#147D64]">
                                            +{nf.format(mat.points)} {t("pts")}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {tx.rewardReason.bonuses.length > 0 && (
                                  <div>
                                    <p className="text-caption font-semibold text-neutral-500">{t("bonuses")}</p>
                                    <ul className="mt-1">
                                      {tx.rewardReason.bonuses.map((bonus, i) => (
                                        <li key={i} className="flex items-center justify-between py-1.5 text-body-sm font-medium text-success-700">
                                          <span>
                                            {((t.raw("txBonuses") || {}) as Record<string, string>)[bonus.name] || bonus.name}
                                          </span>
                                          <span className="font-data tabular-nums">
                                            +{nf.format(bonus.points)} {t("pts")}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {filteredCount > HISTORY_PREVIEW && (
              <div className="mt-3 flex justify-center border-t border-neutral-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAllHistory((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-body-sm font-semibold text-[#147D64] hover:bg-[#F4FBF7] transition-colors"
                >
                  <span>{showAllHistory ? t("showLess") : t("showMore", { count: filteredCount - HISTORY_PREVIEW })}</span>
                </button>
              </div>
            )}
          </section>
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
