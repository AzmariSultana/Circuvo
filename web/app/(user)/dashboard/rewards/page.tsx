"use client";

import * as React from "react";
import { ClipboardList, Gift, Sparkles, ArrowDownRight, ArrowUpRight, CheckCircle2, Recycle, Users, Award, Target, Tag, ChevronDown, ChevronUp, History, Diamond } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useAuth } from "@/lib/auth/AuthContext";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { AuthApiError } from "@/lib/api/auth";
import {
  getRewardsBalance,
  getRewardsHistory,
  type GreenPointsTransaction,
  type RewardReason,
} from "@/lib/api/rewards";
import { formatBdt, cn } from "@/lib/utils";
import { useTranslations, useLocale } from "next-intl";

import { MembershipNotification } from "@/components/MembershipNotification";
import { PlatinumGiftModal } from "@/components/PlatinumGiftModal";
import { claimDiscount } from "@/lib/api/rewards";

type LoadState = "loading" | "ready" | "error";

function formatDateTime(iso: string, locale?: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })} · ${date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`;
}

function formatDateTime_old(iso: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · ${date.toLocaleTimeString(
    undefined,
    { hour: "2-digit", minute: "2-digit" },
  )}`;
}

type TransactionCategory = "ALL" | "PICKUP" | "REFERRAL" | "LOYALTY" | "MILESTONE" | "GIFT" | "DISCOUNT" | "BONUS" | "OTHER";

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

const GIFT_NAMES: Record<string, string> = {
  TREE_SAPLING: "Tree Sapling",
  ECO_TOTE_BAG: "Eco-friendly Tote Bag",
  REUSABLE_WATER_BOTTLE: "Reusable Water Bottle",
};

export default function RewardsView() {
  const t = useTranslations("rewardsPage");
  const tCats = useTranslations("wasteCategories");
  const locale = useLocale();
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [balance, setBalance] = React.useState<number>(0);
  const [totalPoints, setTotalPoints] = React.useState<number>(0);
  const [membershipLevel, setMembershipLevel] = React.useState<"BRONZE" | "SILVER" | "GOLD" | "PLATINUM">("BRONZE");
  const [membershipBadge, setMembershipBadge] = React.useState<string>("Bronze Badge");
  
  const [lastDiscountClaimDate, setLastDiscountClaimDate] = React.useState<string | null>(null);
  const [nextDiscountEligibleDate, setNextDiscountEligibleDate] = React.useState<string | null>(null);
  const [discountCouponClaimed, setDiscountCouponClaimed] = React.useState(false);
  const [isClaimingDiscount, setIsClaimingDiscount] = React.useState(false);

  const [selectedGift, setSelectedGift] = React.useState<string | null>(null);
  const [giftClaimDate, setGiftClaimDate] = React.useState<string | null>(null);
  const [nextGiftEligibleDate, setNextGiftEligibleDate] = React.useState<string | null>(null);
  const [giftClaimed, setGiftClaimed] = React.useState(false);
  
  const [isGiftModalOpen, setIsGiftModalOpen] = React.useState(false);

  const [greenPointsTransactions, setGreenPointsTransactions] = React.useState<GreenPointsTransaction[]>([]);

  const [filterTab, setFilterTab] = React.useState<TransactionCategory>("ALL");
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());

  const fetchAll = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    return Promise.all([getRewardsBalance(), getRewardsHistory()])
      .then(([balanceResult, historyResult]) => {
        setBalance(balanceResult.greenPointsBalance);
        setTotalPoints(balanceResult.totalGreenPoints);
        setMembershipLevel(balanceResult.membershipLevel);
        setMembershipBadge(balanceResult.membershipBadge);

        setLastDiscountClaimDate(balanceResult.lastDiscountClaimDate);
        setNextDiscountEligibleDate(balanceResult.nextDiscountEligibleDate);
        setDiscountCouponClaimed(balanceResult.discountCouponClaimed);
        
        setSelectedGift(balanceResult.selectedGift);
        setGiftClaimDate(balanceResult.giftClaimDate);
        setNextGiftEligibleDate(balanceResult.nextGiftEligibleDate);
        setGiftClaimed(balanceResult.giftClaimed);

        setGreenPointsTransactions(historyResult.items);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        setLoadError(
          err instanceof AuthApiError
            ? t("errors.loadAuth")
            : t("errors.loadGeneric"),
        );
        setLoadState("error");
      });
  }, []);

  React.useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Calculate membership progress
  let nextLevelPoints = 501;
  let nextLevelName = "Silver";
  let progressPercentage = 0;
  if (membershipLevel === "BRONZE") {
    nextLevelPoints = 501;
    nextLevelName = "Silver";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else if (membershipLevel === "SILVER") {
    nextLevelPoints = 1501;
    nextLevelName = "Gold";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else if (membershipLevel === "GOLD") {
    nextLevelPoints = 3000;
    nextLevelName = "Platinum";
    progressPercentage = (totalPoints / nextLevelPoints) * 100;
  } else {
    progressPercentage = 100;
  }
  progressPercentage = Math.min(Math.max(progressPercentage, 0), 100);

  // Benefits
  const benefits = [];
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
    try {
      const result = await claimDiscount();
      setLastDiscountClaimDate(result.lastDiscountClaimDate);
      setNextDiscountEligibleDate(result.nextDiscountEligibleDate);
      setDiscountCouponClaimed(result.discountCouponClaimed);
    } catch (err) {
      alert(t("errors.claimDiscountFailed"));
    } finally {
      setIsClaimingDiscount(false);
    }
  }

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
        subtitle: formatDateTime(tx.createdAt, locale),
        rewardReason: tx.rewardReason,
      });
    });

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [greenPointsTransactions]);

  const getCategoryConfig = (category: TransactionCategory) => {
    switch (category) {
      case "PICKUP": return { icon: Recycle, color: "text-emerald-600", bg: "bg-emerald-100" };
      case "REFERRAL": return { icon: Users, color: "text-blue-600", bg: "bg-blue-100" };
      case "LOYALTY": return { icon: Award, color: "text-purple-600", bg: "bg-purple-100" };
      case "MILESTONE": return { icon: Target, color: "text-orange-600", bg: "bg-orange-100" };
      case "GIFT": return { icon: Gift, color: "text-pink-600", bg: "bg-pink-100" };
      case "DISCOUNT": return { icon: Tag, color: "text-yellow-600", bg: "bg-yellow-100" };
      case "BONUS": return { icon: Sparkles, color: "text-indigo-600", bg: "bg-indigo-100" };
      default: return { icon: History, color: "text-neutral-600", bg: "bg-neutral-100" };
    }
  };

  const groupedTransactions = React.useMemo(() => {
    const filtered = unifiedTransactions.filter(tx => filterTab === "ALL" || tx.category === filterTab);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const groups: { label: string; items: UnifiedTransaction[] }[] = [
      { label: t("groups.today"), items: [] },
      { label: t("groups.yesterday"), items: [] },
      { label: t("groups.earlier"), items: [] },
    ];
    
    filtered.forEach(tx => {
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
    
    return groups.filter(g => g.items.length > 0);
  }, [unifiedTransactions, filterTab]);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title={t("title")} 
        subtitle={t("subtitle")} 
      />

      <div className="mb-6">
        <MembershipNotification 
          level={membershipLevel} 
          goldEligible={membershipLevel === "GOLD" && isEligibleForDiscount}
          goldNextDate={membershipLevel === "GOLD" && !isEligibleForDiscount ? nextDiscountEligibleDate : null}
          platinumEligible={membershipLevel === "PLATINUM" && isEligibleForGift}
          platinumNextDate={membershipLevel === "PLATINUM" && !isEligibleForGift ? nextGiftEligibleDate : null}
          
        />
      </div>

      {loadState === "loading" && (
        <Card className="text-center">
          <p className="text-body-sm text-neutral-500">{t("loading")}</p>
        </Card>
      )}

      {loadState === "error" && <ErrorBanner>{loadError}</ErrorBanner>}

      {loadState === "ready" && (
        <div className="flex flex-col gap-8">
          
          {/* Membership Card */}
          <Card className="overflow-hidden animate-slide-up">
            <div className="p-6 md:p-8 bg-gradient-to-br from-neutral-50 to-neutral-100 border-b border-neutral-200">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h2 className="text-h3 text-neutral-900 mb-1">{t("membershipStatus")}</h2>
                  <div className="flex items-center gap-3">
                    {membershipLevel === "BRONZE" && <div className="flex items-center justify-center w-10 h-10 rounded-full bg-orange-100 text-orange-600"><Award className="w-5 h-5" /></div>}
                    {membershipLevel === "SILVER" && <div className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-200 text-slate-700"><Award className="w-5 h-5" /></div>}
                    {membershipLevel === "GOLD" && <div className="flex items-center justify-center w-10 h-10 rounded-full bg-yellow-200 text-yellow-700"><Award className="w-5 h-5" /></div>}
                    {membershipLevel === "PLATINUM" && <div className="flex items-center justify-center w-10 h-10 rounded-full bg-purple-200 text-purple-700"><Diamond className="w-5 h-5" /></div>}
                    <span className="text-lg font-semibold text-neutral-900">{t("member", { level: membershipLevel.charAt(0) + membershipLevel.slice(1).toLowerCase() })}</span>
                  </div>
                  <p className="mt-4 text-body-sm text-neutral-500">{t("totalLifetimePoints")}</p>
                  <p className="text-3xl font-data font-bold text-neutral-900">{totalPoints.toLocaleString()}</p>
                </div>

                <div className="w-full md:w-1/2 bg-white p-5 rounded-2xl shadow-sm border border-neutral-100">
                  <h3 className="text-sm font-semibold text-neutral-900 mb-3 uppercase tracking-wider">{t("benefits")}</h3>
                  <ul className="flex flex-col gap-2">
                    {benefits.map((b, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-neutral-700">
                        <CheckCircle2 className="w-4 h-4 text-success-500" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              
              <div>
                {membershipLevel !== "PLATINUM" ? (
                  <>
                    <div className="flex justify-between items-end mb-2">
                      <p className="text-sm font-medium text-neutral-700">{t("progressToNext", { level: nextLevelName })}</p>
                    </div>
                    <div className="w-full bg-neutral-200 rounded-full h-3 overflow-hidden">
                      <div className="bg-primary-500 h-3 rounded-full transition-all duration-1000" style={{ width: `${progressPercentage}%` }} />
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center gap-2 text-center p-4 bg-primary-50 text-primary-900 rounded-xl font-medium border border-primary-100">
                    {t("maxMembershipAchieved")} <Sparkles className="w-5 h-5 text-primary-600" />
                  </div>
                )}
              </div>
            </div>
            
            {/* Gold Discount Section */}
            {(membershipLevel === "GOLD" || membershipLevel === "PLATINUM") && (
              <div className="p-6 md:p-8 bg-white border-t border-neutral-100">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  <div>
                    <h3 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-yellow-100 text-yellow-700"><Tag className="w-4 h-4" /></div> {t("ecoShopDiscountTitle")}
                    </h3>
                    <p className="text-neutral-500 text-sm mt-1 max-w-md">
                      {t("ecoShopDiscountDesc", { level: membershipLevel === "PLATINUM" ? "Platinum" : "Gold" })}
                    </p>
                    
                    {lastDiscountClaimDate && (
                      <div className="mt-4 p-4 rounded-xl border border-neutral-100 bg-neutral-50 inline-block">
                        <p className="text-sm font-semibold text-neutral-900 mb-2">{t("couponStatus")}</p>
                        <p className="text-sm text-neutral-700 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-success-500" /> {t("coupon5Off")}
                        </p>
                        <div className="mt-2 text-xs text-neutral-500 grid grid-cols-2 gap-x-4 gap-y-1">
                          <span>{t("claimedOn")}</span>
                          <span className="font-medium text-neutral-700">{new Date(lastDiscountClaimDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                          {nextDiscountEligibleDate && (
                            <>
                              <span>{t("nextEligibleClaim")}</span>
                              <span className="font-medium text-neutral-700">{new Date(nextDiscountEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <Button 
                      onClick={handleClaimDiscount} 
                      disabled={!isEligibleForDiscount || isClaimingDiscount}
                      className="whitespace-nowrap"
                    >
                      {isClaimingDiscount ? t("claiming") : (isEligibleForDiscount ? t("claimDiscount") : t("claimed"))}
                    </Button>
                    {!isEligibleForDiscount && nextDiscountEligibleDate && (
                      <p className="text-xs text-neutral-500 text-center mt-2">
                        {t("availableAgainOn", { date: new Date(nextDiscountEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) })}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Platinum Gift Section (HOUSEHOLD ONLY) */}
            {membershipLevel === "PLATINUM" && (
              <div className="p-6 md:p-8 bg-white border-t border-neutral-100">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  <div>
                    <h3 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-pink-100 text-pink-700"><Gift className="w-4 h-4" /></div> {t("exclusiveEcoGiftTitle")}
                    </h3>
                    <p className="text-neutral-500 text-sm mt-1 max-w-md">
                      {t("exclusiveEcoGiftDesc")}
                    </p>
                    
                    {selectedGift && (
                      <div className="mt-4 p-4 rounded-xl border border-neutral-100 bg-neutral-50 inline-block">
                        <p className="text-sm font-semibold text-neutral-900 mb-2">{t("giftStatus")}</p>
                        <p className="text-sm text-neutral-700 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-success-500" /> {GIFT_NAMES[selectedGift] || selectedGift}
                        </p>
                        <div className="mt-2 text-xs text-neutral-500 grid grid-cols-2 gap-x-4 gap-y-1">
                          <span>Claimed on:</span>
                          <span className="font-medium text-neutral-700">{new Date(giftClaimDate!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                          {nextGiftEligibleDate && (
                            <>
                              <span>Next eligible claim:</span>
                              <span className="font-medium text-neutral-700">{new Date(nextGiftEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <Button 
                      onClick={() => setIsGiftModalOpen(true)} 
                      disabled={!isEligibleForGift}
                      className="whitespace-nowrap"
                    >
                      {isEligibleForGift ? t("claimGift") : t("claimed")}
                    </Button>
                    {!isEligibleForGift && nextGiftEligibleDate && (
                      <p className="text-xs text-neutral-500 text-center mt-2">
                        {t("availableAgainOn", { date: new Date(nextGiftEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) })}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>


          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-600 to-primary-900 p-8 shadow-xl text-center animate-slide-up">
            <div className="absolute -top-24 -left-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
            <div className="absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
            
            <div className="relative z-10 flex flex-col items-center gap-4">
              <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-white/20 backdrop-blur-md shadow-inner">
                <Icon icon={Gift} size="xl" className="text-white" aria-hidden />
              </div>
              <div>
                <p className="text-body-sm text-primary-100 uppercase tracking-widest font-semibold mb-2">{t("availableBalance")}</p>
                <div className="flex items-baseline justify-center gap-2">
                  <p className="font-data text-display text-white">{balance.toLocaleString()}</p>
                  <p className="font-data text-data-lg text-primary-200">{t("pts")}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div>
              <h2 className="text-h3 text-neutral-900">{t("historyTitle")}</h2>
              <p className="mt-1 text-body-sm text-neutral-500">{t("historySubtitle")}</p>
            </div>

            {unifiedTransactions.length === 0 ? (
              <Card className="flex flex-col items-center gap-3 py-10 text-center">
                <Icon icon={History} size="lg" className="text-neutral-400" aria-hidden />
                <div>
                  <p className="text-h4 text-neutral-900">{t("noHistoryYet")}</p>
                  <p className="mt-1 text-body-sm text-neutral-500">
                    {t("noHistoryDesc")}
                  </p>
                </div>
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {(["ALL", "PICKUP", "REFERRAL", "LOYALTY", "BONUS"] as const)
                    .map(tab => (
                    <button
                      key={tab}
                      onClick={() => setFilterTab(tab)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-sm font-medium transition-colors",
                        filterTab === tab
                          ? "bg-primary-600 text-white"
                          : "bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200"
                      )}
                    >
                      {t(`filters.${tab.toLowerCase()}`)}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-8">
                  {groupedTransactions.map(group => (
                    <div key={group.label} className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider">{group.label}</h3>
                      <div className="flex flex-col gap-3">
                        {group.items.map(tx => {
                          const config = getCategoryConfig(tx.category);
                          const isExpanded = expandedIds.has(tx.id);
                          const isPickup = tx.category === "PICKUP" && tx.rewardReason;

                          return (
                            <Card 
                              key={tx.id} 
                              className={cn(
                                "flex flex-col p-4 md:p-5 rounded-2xl transition-all border-neutral-100 bg-white/60 backdrop-blur-sm",
                                isPickup && "cursor-pointer hover:shadow-md"
                              )}
                              onClick={() => isPickup && toggleExpand(tx.id)}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="flex items-center gap-4">
                                  <div className={cn("flex items-center justify-center h-10 w-10 shrink-0 rounded-full", config.bg, config.color)}>
                                    <Icon icon={config.icon} size="sm" />
                                  </div>
                                  <div>
                                    <p className="text-body font-medium text-neutral-900">{((t.raw("txDescriptions") || {}) as Record<string, string>)[tx.title] || tx.title}</p>
                                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                      <p className="text-caption text-neutral-500">{tx.subtitle}</p>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span
                                    className={cn(
                                      "font-data text-data-lg whitespace-nowrap",
                                      tx.points > 0 ? "text-success-700" : "text-neutral-900"
                                    )}
                                  >
                                    {tx.points > 0 ? "+" : ""}{tx.points.toLocaleString()} pts
                                  </span>
                                  {isPickup && (
                                    <div className="text-neutral-400">
                                      {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {isPickup && isExpanded && tx.rewardReason && (
                                <div className="mt-4 md:pl-14 flex flex-col gap-3 border-t border-neutral-100 pt-4" onClick={(e) => e.stopPropagation()}>
                                  {tx.rewardReason.materials.length > 0 && (
                                    <div>
                                      <p className="text-caption font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("materials")}</p>
                                      <div className="flex flex-col gap-1.5">
                                        {tx.rewardReason.materials.map((mat, i) => (
                                          <div key={i} className="flex justify-between items-center text-body-sm text-neutral-700 bg-neutral-50 px-3 py-2 rounded-lg">
                                            <span>{(tCats(`${mat.category}.label` as any) || mat.category).replace(`${mat.category}.label`, mat.category)} <span className="text-neutral-400 ml-1">({mat.weight} kg)</span></span>
                                            <span className="font-medium text-neutral-900">+{mat.points} pts</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  {tx.rewardReason.bonuses.length > 0 && (
                                    <div className="mt-2">
                                      <p className="text-caption font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("bonuses")}</p>
                                      <div className="flex flex-col gap-1.5">
                                        {tx.rewardReason.bonuses.map((bonus, i) => (
                                          <div key={i} className="flex justify-between items-center text-body-sm text-neutral-700 bg-success-50/50 px-3 py-2 rounded-lg">
                                            <span>{((t.raw("txBonuses") || {}) as Record<string, string>)[bonus.name] || bonus.name}</span>
                                            <span className="font-medium text-success-700">+{bonus.points} pts</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </Card>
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
          setGiftClaimed(true);
        }} 
      />
    </PageContainer>
  );
}
