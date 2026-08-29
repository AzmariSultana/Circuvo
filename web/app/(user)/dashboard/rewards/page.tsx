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
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      <div className="mb-2">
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
          <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
            <div className="p-4 md:p-5 bg-gradient-to-br from-[#F8FAFC] to-[#F1F5F9] border-b border-[#E2E8F0]">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A] mb-1">{t("membershipStatus")}</h2>
                  <div className="flex items-center gap-3">
                    {membershipLevel === "BRONZE" && <div className="flex items-center justify-center w-8 h-8 rounded-md bg-orange-100 text-orange-600 border border-orange-200"><Award className="w-4 h-4" /></div>}
                    {membershipLevel === "SILVER" && <div className="flex items-center justify-center w-8 h-8 rounded-md bg-slate-200 text-slate-700 border border-slate-300"><Award className="w-4 h-4" /></div>}
                    {membershipLevel === "GOLD" && <div className="flex items-center justify-center w-8 h-8 rounded-md bg-yellow-200 text-yellow-700 border border-yellow-300"><Award className="w-4 h-4" /></div>}
                    {membershipLevel === "PLATINUM" && <div className="flex items-center justify-center w-8 h-8 rounded-md bg-purple-200 text-purple-700 border border-purple-300"><Diamond className="w-4 h-4" /></div>}
                    <span className="text-[14px] font-bold text-[#0F172A]">{t("member", { level: membershipLevel.charAt(0) + membershipLevel.slice(1).toLowerCase() })}</span>
                  </div>
                  <p className="mt-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("totalLifetimePoints")}</p>
                  <p className="text-2xl font-data font-bold text-[#0F172A]">{totalPoints.toLocaleString()}</p>
                </div>

                <div className="w-full md:w-1/2 bg-white p-4 rounded-md shadow-sm border border-[#E2E8F0]">
                  <h3 className="text-[10px] font-bold text-[#0F172A] mb-3 uppercase tracking-wider">{t("benefits")}</h3>
                  <ul className="flex flex-col gap-2">
                    {benefits.map((b, i) => (
                      <li key={i} className="flex items-center gap-2 text-[12px] font-medium text-[#475569]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-success-500" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              
              <div className="mt-4">
                {membershipLevel !== "PLATINUM" ? (
                  <>
                    <div className="flex justify-between items-end mb-1.5">
                      <p className="text-[11px] font-bold text-[#475569]">{t("progressToNext", { level: nextLevelName })}</p>
                    </div>
                    <div className="w-full bg-[#E2E8F0] rounded-full h-2 overflow-hidden">
                      <div className="bg-primary-500 h-2 rounded-full transition-all duration-1000" style={{ width: `${progressPercentage}%` }} />
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center gap-2 text-center p-3 bg-primary-50 text-primary-900 rounded-md font-bold text-[12px] border border-primary-100">
                    {t("maxMembershipAchieved")} <Sparkles className="w-4 h-4 text-primary-600" />
                  </div>
                )}
              </div>
            </div>
            
            {/* Gold Discount Section */}
            {(membershipLevel === "GOLD" || membershipLevel === "PLATINUM") && (
              <div className="p-4 md:p-5 bg-white border-t border-[#E2E8F0]">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  <div>
                    <h3 className="text-[14px] font-bold text-[#0F172A] flex items-center gap-2">
                      <div className="flex items-center justify-center w-7 h-7 rounded bg-yellow-100 text-yellow-700 border border-yellow-200"><Tag className="w-3.5 h-3.5" /></div> {t("ecoShopDiscountTitle")}
                    </h3>
                    <p className="text-[#64748B] text-[11px] font-medium mt-1.5 max-w-md">
                      {t("ecoShopDiscountDesc", { level: membershipLevel === "PLATINUM" ? "Platinum" : "Gold" })}
                    </p>
                    
                    {lastDiscountClaimDate && (
                      <div className="mt-3 p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] inline-block">
                        <p className="text-[10px] font-bold text-[#0F172A] uppercase tracking-wider mb-2">{t("couponStatus")}</p>
                        <p className="text-[11px] font-bold text-[#475569] flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-success-500" /> {t("coupon5Off")}
                        </p>
                        <div className="mt-2 text-[10px] font-bold text-[#64748B] grid grid-cols-2 gap-x-4 gap-y-1">
                          <span className="uppercase tracking-widest">{t("claimedOn")}</span>
                          <span className="text-[#0F172A]">{new Date(lastDiscountClaimDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          {nextDiscountEligibleDate && (
                            <>
                              <span className="uppercase tracking-widest">{t("nextEligibleClaim")}</span>
                              <span className="text-[#0F172A]">{new Date(nextDiscountEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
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
                      size="sm"
                    >
                      {isClaimingDiscount ? t("claiming") : (isEligibleForDiscount ? t("claimDiscount") : t("claimed"))}
                    </Button>
                    {!isEligibleForDiscount && nextDiscountEligibleDate && (
                      <p className="text-[10px] font-bold text-[#64748B] text-center mt-2">
                        {t("availableAgainOn", { date: new Date(nextDiscountEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) })}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Platinum Gift Section (HOUSEHOLD ONLY) */}
            {membershipLevel === "PLATINUM" && (
              <div className="p-4 md:p-5 bg-white border-t border-[#E2E8F0]">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  <div>
                    <h3 className="text-[14px] font-bold text-[#0F172A] flex items-center gap-2">
                      <div className="flex items-center justify-center w-7 h-7 rounded bg-pink-100 text-pink-700 border border-pink-200"><Gift className="w-3.5 h-3.5" /></div> {t("exclusiveEcoGiftTitle")}
                    </h3>
                    <p className="text-[#64748B] text-[11px] font-medium mt-1.5 max-w-md">
                      {t("exclusiveEcoGiftDesc")}
                    </p>
                    
                    {selectedGift && (
                      <div className="mt-3 p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] inline-block">
                        <p className="text-[10px] font-bold text-[#0F172A] uppercase tracking-wider mb-2">{t("giftStatus")}</p>
                        <p className="text-[11px] font-bold text-[#475569] flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-success-500" /> {GIFT_NAMES[selectedGift] || selectedGift}
                        </p>
                        <div className="mt-2 text-[10px] font-bold text-[#64748B] grid grid-cols-2 gap-x-4 gap-y-1">
                          <span className="uppercase tracking-widest">Claimed on:</span>
                          <span className="text-[#0F172A]">{new Date(giftClaimDate!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          {nextGiftEligibleDate && (
                            <>
                              <span className="uppercase tracking-widest">Next eligible claim:</span>
                              <span className="text-[#0F172A]">{new Date(nextGiftEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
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
                      size="sm"
                    >
                      {isEligibleForGift ? t("claimGift") : t("claimed")}
                    </Button>
                    {!isEligibleForGift && nextGiftEligibleDate && (
                      <p className="text-[10px] font-bold text-[#64748B] text-center mt-2">
                        {t("availableAgainOn", { date: new Date(nextGiftEligibleDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) })}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="relative overflow-hidden rounded-md bg-gradient-to-br from-primary-600 to-primary-800 p-6 shadow-sm border border-primary-500 text-center">
            <div className="absolute -top-16 -left-16 h-32 w-32 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
            <div className="absolute -bottom-16 -right-16 h-32 w-32 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
            
            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-white/20 backdrop-blur-md shadow-inner border border-white/10">
                <Icon icon={Gift} size="sm" className="text-white w-5 h-5" aria-hidden />
              </div>
              <div>
                <p className="text-[10px] font-bold text-primary-100 uppercase tracking-widest mb-1">{t("availableBalance")}</p>
                <div className="flex items-baseline justify-center gap-1.5">
                  <p className="font-data text-3xl font-bold text-white leading-none">{balance.toLocaleString()}</p>
                  <p className="font-data text-[12px] font-bold text-primary-200">{t("pts")}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{t("historyTitle")}</h2>
              <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("historySubtitle")}</p>
            </div>

            {unifiedTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-10 text-center bg-white border border-[#E2E8F0] rounded-md shadow-sm">
                <Icon icon={History} size="lg" className="text-[#94A3B8]" aria-hidden />
                <div>
                  <p className="text-[14px] font-bold text-[#0F172A]">{t("noHistoryYet")}</p>
                  <p className="mt-1 text-[11px] font-medium text-[#64748B]">
                    {t("noHistoryDesc")}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {(["ALL", "PICKUP", "REFERRAL", "LOYALTY", "BONUS"] as const)
                    .map(tab => (
                    <button
                      key={tab}
                      onClick={() => setFilterTab(tab)}
                      className={cn(
                        "px-3 py-1.5 rounded text-[10px] font-bold transition-colors uppercase tracking-wider",
                        filterTab === tab
                          ? "bg-primary-600 text-white"
                          : "bg-white text-[#64748B] hover:bg-[#F8FAFC] border border-[#E2E8F0]"
                      )}
                    >
                      {t(`filters.${tab.toLowerCase()}`)}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-6">
                  {groupedTransactions.map(group => (
                    <div key={group.label} className="flex flex-col gap-2.5">
                      <h3 className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{group.label}</h3>
                      <div className="flex flex-col gap-2">
                        {group.items.map(tx => {
                          const config = getCategoryConfig(tx.category);
                          const isExpanded = expandedIds.has(tx.id);
                          const isPickup = tx.category === "PICKUP" && tx.rewardReason;

                          return (
                            <div 
                              key={tx.id} 
                              className={cn(
                                "flex flex-col p-3 md:p-4 rounded-md transition-all border border-[#E2E8F0] bg-white",
                                isPickup && "cursor-pointer hover:shadow-sm"
                              )}
                              onClick={() => isPickup && toggleExpand(tx.id)}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="flex items-center gap-3">
                                  <div className={cn("flex items-center justify-center h-8 w-8 shrink-0 rounded-md", config.bg, config.color)}>
                                    <Icon icon={config.icon} size="sm" className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="text-[12px] font-bold text-[#0F172A]">{((t.raw("txDescriptions") || {}) as Record<string, string>)[tx.title] || tx.title}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-[10px] font-medium text-[#64748B]">{tx.subtitle}</p>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span
                                    className={cn(
                                      "font-data text-[14px] font-bold whitespace-nowrap",
                                      tx.points > 0 ? "text-success-600" : "text-[#0F172A]"
                                    )}
                                  >
                                    {tx.points > 0 ? "+" : ""}{tx.points.toLocaleString()} pts
                                  </span>
                                  {isPickup && (
                                    <div className="text-[#64748B]">
                                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {isPickup && isExpanded && tx.rewardReason && (
                                <div className="mt-3 md:pl-11 flex flex-col gap-2.5 border-t border-[#E2E8F0] pt-3" onClick={(e) => e.stopPropagation()}>
                                  {tx.rewardReason.materials.length > 0 && (
                                    <div>
                                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1.5">{t("materials")}</p>
                                      <div className="flex flex-col gap-1">
                                        {tx.rewardReason.materials.map((mat, i) => (
                                          <div key={i} className="flex justify-between items-center text-[11px] font-bold text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1.5 rounded">
                                            <span>{(tCats(`${mat.category}.label` as any) || mat.category).replace(`${mat.category}.label`, mat.category)} <span className="text-[#94A3B8] ml-1">({mat.weight} kg)</span></span>
                                            <span className="text-[#0F172A]">+{mat.points} pts</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  {tx.rewardReason.bonuses.length > 0 && (
                                    <div className="mt-1">
                                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1.5">{t("bonuses")}</p>
                                      <div className="flex flex-col gap-1">
                                        {tx.rewardReason.bonuses.map((bonus, i) => (
                                          <div key={i} className="flex justify-between items-center text-[11px] font-bold text-success-700 bg-success-50/50 border border-success-100 px-2.5 py-1.5 rounded">
                                            <span>{((t.raw("txBonuses") || {}) as Record<string, string>)[bonus.name] || bonus.name}</span>
                                            <span>+{bonus.points} pts</span>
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
          setGiftClaimed(true);
        }} 
      />
    </div>
    </PageContainer>
  );
}
