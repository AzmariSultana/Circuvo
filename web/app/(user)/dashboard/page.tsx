"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, Package, Truck, BadgeCheck, Clock, CheckCircle2, ChevronRight, Gift, Banknote } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { DashboardFeatureTile } from "@/components/DashboardFeatureTile";
import { StatusPill } from "@/components/StatusPill";
import { Card } from "@/components/Card";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { PICKUP_STATUS_TONE, usePickupStatusLabel } from "@/lib/pickupStatus";
import { getRewardsBalance } from "@/lib/api/rewards";
import { getTrackingSocket, PICKUP_JOIN_EVENT, PICKUP_STATUS_EVENT, type PickupStatusPayload } from "@/lib/socket";
import { useAuth } from "@/lib/auth/AuthContext";
import { Icon } from "@/components/Icon";
import { PrimaryAction } from "@/components/PrimaryAction";
import { ImpactSnapshot } from "@/components/ImpactSnapshot";
import { useTranslations } from 'next-intl';

export default function UserDashboardPage() {
  const { user } = useAuth();
  const t = useTranslations('dashboard');
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const [pickups, setPickups] = React.useState<PickupRequestSummary[]>([]);
  const [rewardsBalance, setRewardsBalance] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [rewardsData, setRewardsData] = React.useState<any>(null);

  const fetchData = React.useCallback(async () => {
    try {
      const [pickupsData, fetchedRewards] = await Promise.all([
        listPickups().catch(() => ({ items: [], nextCursor: null })),
        getRewardsBalance().catch(() => ({ greenPointsBalance: 0, membershipLevel: user?.membershipLevel || "BRONZE" })),
      ]);
      setPickups(pickupsData.items);
      setRewardsBalance(fetchedRewards.greenPointsBalance);
      setRewardsData(fetchedRewards);
    } catch (err) {
      console.error("Failed to load dashboard stats", err);
    } finally {
      setIsLoading(false);
    }
  }, [user?.membershipLevel]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Live status updates: a full refetch on COMPLETED so weights/earnings/points
  // (not just the status label) reflect what the collector/household just did.
  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleStatus(payload: PickupStatusPayload) {
      if (payload.status === "COMPLETED") {
        void fetchData();
        return;
      }
      setPickups((prev) => prev.map((p) => (p.id === payload.pickupRequestId ? { ...p, status: payload.status } : p)));
    }

    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
    };
  }, [fetchData]);

  // Join the tracking room for all active pickups so the listener above actually
  // receives their status broadcasts.
  React.useEffect(() => {
    const socket = getTrackingSocket();
    pickups
      .filter((p) => p.status !== "COMPLETED" && p.status !== "CANCELLED")
      .forEach((p) => socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: p.id }));
  }, [pickups]);

  const displayName = user?.fullName?.trim() || t('greeting.defaultUser');
  const firstName = displayName.split(" ")[0];

  const hour = new Date().getHours();
  let greeting = t('greeting.evening');
  if (hour >= 5 && hour < 12) {
    greeting = t('greeting.morning');
  } else if (hour >= 12 && hour < 17) {
    greeting = t('greeting.afternoon');
  }

  // Activity & Impact Calculation
  const completedPickups = pickups.filter(p => p.status === "COMPLETED");
  let totalRecycled = 0;
  let co2OffsetBase = 0;
  let treesSavedBase = 0;
  let totalEarnings = 0;

  completedPickups.forEach(p => {
    p.items.forEach(item => {
      const w = item.exactWeightKg || 0;
      const bidPerKg = p.bidAmountsPerKg?.[item.category] || 0;
      totalRecycled += w;
      totalEarnings += w * bidPerKg;
      switch (item.category) {
        case "PAPER": treesSavedBase += w * 0.017; co2OffsetBase += w * 1.0; break;
        case "PLASTIC": co2OffsetBase += w * 1.5; break;
        case "METAL": co2OffsetBase += w * 2.5; break;
        case "GLASS": co2OffsetBase += w * 0.3; break;
        case "ORGANIC": co2OffsetBase += w * 0.5; break;
        case "ELECTRONIC": co2OffsetBase += w * 1.0; break;
        default: co2OffsetBase += w * 0.5; break;
      }
    });
  });

  // Next active pickup
  const activePickupList = pickups.filter((p) => !["COMPLETED", "CANCELLED"].includes(p.status));
  const statusPriority: Record<string, number> = {
    VERIFYING_WEIGHTS: 4,
    ARRIVED: 3,
    EN_ROUTE: 2,
    ASSIGNED: 1,
    PENDING: 0,
  };
  const sortedActivePickups = [...activePickupList].sort((a, b) => {
    return (statusPriority[b.status] || 0) - (statusPriority[a.status] || 0);
  });
  const nextActivePickup = sortedActivePickups.length > 0 ? sortedActivePickups[0] : null;

  // Timeline (mixed recent and active)
  const timelinePickups = [...pickups]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  if (isLoading) {
    return (
      <PageContainer className="py-8 lg:py-10 animate-pulse space-y-6">
        <div className="h-8 bg-neutral-200 rounded w-1/4 mb-8" />
        <div className="h-32 bg-neutral-200 rounded-2xl w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-64 bg-neutral-200 rounded-2xl" />
          <div className="h-64 bg-neutral-200 rounded-2xl" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* 1. Header (Compact) */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {greeting}, {firstName}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t('greeting.subtitle')}
          </p>
        </div>
      </div>

      {/* 2. Primary Action */}
      <PrimaryAction activePickup={nextActivePickup} />

      {/* Grid Layout: Main vs Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 mt-2 w-full">
        
        {/* Main Column */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          
          {/* 3. Impact */}
          <ImpactSnapshot 
            totalRecycledKg={totalRecycled}
            co2OffsetKg={co2OffsetBase}
            treesPlanted={treesSavedBase}
          />

          {/* 4. Quick Actions */}
          <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9]">
              <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t('quickActions.title')}</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
              <Link href="/dashboard/analyze" className="p-4 flex flex-col items-start gap-3 hover:bg-[#F8FAFC] transition-colors group">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-50 text-primary-600 transition-transform duration-300 group-hover:scale-110 border border-primary-100">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[12px] font-bold text-[#0F172A]">{t('quickActions.schedulePickup.label')}</h3>
                  <p className="text-[10px] text-[#64748B] mt-0.5">{t('quickActions.schedulePickup.description')}</p>
                </div>
              </Link>
              
              <Link href="/vision-ai" className="p-4 flex flex-col items-start gap-3 hover:bg-[#F8FAFC] transition-colors group">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-purple-50 text-purple-600 transition-transform duration-300 group-hover:scale-110 border border-purple-100">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[12px] font-bold text-[#0F172A]">{t('quickActions.scanWaste.label')}</h3>
                  <p className="text-[10px] text-[#64748B] mt-0.5">{t('quickActions.scanWaste.description')}</p>
                </div>
              </Link>

              <Link href="/dashboard/collectors" className="p-4 flex flex-col items-start gap-3 hover:bg-[#F8FAFC] transition-colors group">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 transition-transform duration-300 group-hover:scale-110 border border-indigo-100">
                  <BadgeCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[12px] font-bold text-[#0F172A]">{t('quickActions.findCollector.label')}</h3>
                  <p className="text-[10px] text-[#64748B] mt-0.5">{t('quickActions.findCollector.description')}</p>
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="flex flex-col gap-4">
          
          {/* 5. Rewards & Earnings (Compact) */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-primary-500 rounded-md p-4 flex flex-col justify-center h-[85px] hover:bg-[#F8FAFC] transition-colors group cursor-pointer" onClick={() => window.location.href = '/dashboard/rewards'}>
              <div className="flex justify-between items-start mb-1">
                <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t('sidebar.points')}</p>
                <Gift className="w-3.5 h-3.5 text-primary-500 group-hover:scale-110 transition-transform" />
              </div>
              <div className="flex items-end gap-1.5 mb-1.5">
                <h3 className="text-xl font-bold text-[#0F172A] leading-none">{rewardsBalance}</h3>
              </div>
            </div>

            <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 rounded-md p-4 flex flex-col justify-center h-[85px] hover:bg-[#F8FAFC] transition-colors group cursor-pointer" onClick={() => window.location.href = '/dashboard/payments'}>
              <div className="flex justify-between items-start mb-1">
                <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t('sidebar.earned')}</p>
                <Banknote className="w-3.5 h-3.5 text-emerald-500 group-hover:scale-110 transition-transform" />
              </div>
              <div className="flex items-end gap-1.5 mb-1.5">
                <h3 className="text-xl font-bold text-[#0F172A] leading-none">৳{totalEarnings.toFixed(0)}</h3>
              </div>
            </div>
          </div>

          {/* 6. Current Activity Timeline */}
          <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center justify-between">
              <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t('sidebar.activityTitle')}</h2>
              <Link href="/dashboard/pickups" className="text-[10px] font-bold uppercase tracking-widest text-primary-600 hover:text-primary-700">
                {t('sidebar.viewAll')}
              </Link>
            </div>
            
            <div className="p-4">
              {timelinePickups.length > 0 ? (
                <div className="space-y-4">
                  {timelinePickups.map((rp) => {
                    const isCompleted = rp.status === "COMPLETED";
                    const isPending = rp.status === "PENDING";
                    return (
                      <div key={rp.id} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className={`flex h-6 w-6 items-center justify-center rounded-full shrink-0 ${isCompleted ? 'bg-neutral-100 text-neutral-500' : 'bg-primary-50 text-primary-600 border border-primary-100'}`}>
                            <Icon icon={isCompleted ? CheckCircle2 : Clock} size="sm" className="w-3.5 h-3.5" />
                          </div>
                          <div className="w-px h-full bg-[#E2E8F0] my-1" />
                        </div>
                        <div className="pb-4 pt-0.5">
                          <div className="text-[11px] font-bold text-[#0F172A] mb-1 flex items-center gap-2">
                            {t('sidebar.smartPickup')}
                            {!isCompleted && (
                              <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${isPending ? 'bg-amber-50 text-amber-700 border-amber-100' : 'bg-primary-50 text-primary-700 border-primary-100'}`}>
                                {PICKUP_STATUS_LABEL[rp.status]}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold text-[#64748B]">
                            {rp.items.map(i => i.category).join(', ')} &bull; {new Date(rp.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-md p-6 text-center border border-dashed border-[#E2E8F0] bg-[#F8FAFC]">
                  <p className="text-[11px] text-[#64748B] mb-3">{t('sidebar.emptyActivity')}</p>
                  <Link href="/dashboard/analyze" className="text-[11px] font-bold text-primary-600 hover:underline uppercase tracking-wide">
                    {t('sidebar.scheduleEmpty')}
                  </Link>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
    </PageContainer>
  );
}
