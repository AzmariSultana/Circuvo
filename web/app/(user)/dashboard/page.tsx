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
    .slice(0, 5);

  if (isLoading) {
    return (
      <PageContainer className="py-8 lg:py-10 max-w-6xl animate-pulse space-y-6">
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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      {/* 1. Header (Compact) */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight">
            {greeting}, {firstName}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            {t('greeting.subtitle')}
          </p>
        </div>
      </div>

      {/* 2. Primary Action */}
      <div className="mb-10">
        <PrimaryAction activePickup={nextActivePickup} />
      </div>

      {/* Grid Layout: Main vs Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10">
        
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-10">
          
          {/* 3. Impact */}
          <section>
            <ImpactSnapshot 
              totalRecycledKg={totalRecycled}
              co2OffsetKg={co2OffsetBase}
              treesPlanted={treesSavedBase}
            />
          </section>

          {/* 4. Quick Actions */}
          <section>
            <h2 className="text-lg font-bold text-neutral-900 mb-4">{t('quickActions.title')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <DashboardFeatureTile
                icon={Truck}
                label={t('quickActions.schedulePickup.label')}
                description={t('quickActions.schedulePickup.description')}
                href="/dashboard/analyze"
                className="p-5 border-neutral-200/60 bg-white hover:border-primary-200"
                iconContainerClassName="bg-primary-100 text-primary-600"
              />
              <DashboardFeatureTile
                icon={Camera}
                label={t('quickActions.scanWaste.label')}
                description={t('quickActions.scanWaste.description')}
                href="/waste-analysis"
                className="p-5 border-neutral-200/60 bg-white hover:border-purple-200"
                iconContainerClassName="bg-purple-100 text-purple-600"
              />
              <DashboardFeatureTile
                icon={BadgeCheck}
                label={t('quickActions.findCollector.label')}
                description={t('quickActions.findCollector.description')}
                href="/dashboard/collectors"
                className="p-5 border-neutral-200/60 bg-white hover:border-indigo-200"
                iconContainerClassName="bg-indigo-100 text-indigo-600"
              />
            </div>
          </section>
          
        </div>

        {/* Sidebar Column */}
        <div className="space-y-8">
          
          {/* 5. Rewards & Earnings (Compact) */}
          <section>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl p-5 border border-neutral-200/60 bg-gradient-to-br from-primary-50/50 to-white hover:border-primary-200 shadow-sm transition-colors group">
                <Link href="/dashboard/rewards" className="flex flex-col h-full justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Icon icon={Gift} size="sm" className="text-primary-600" />
                    <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest">{t('sidebar.points')}</span>
                  </div>
                  <div className="flex items-end justify-between mt-auto">
                    <div className="text-2xl font-black text-neutral-900 leading-none">{rewardsBalance}</div>
                    <div className="h-6 w-6 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 group-hover:bg-primary-600 group-hover:text-white transition-colors">
                      <Icon icon={ChevronRight} size="sm" />
                    </div>
                  </div>
                </Link>
              </div>

              <div className="rounded-2xl p-5 border border-neutral-200/60 bg-gradient-to-br from-emerald-50/50 to-white hover:border-emerald-200 shadow-sm transition-colors group">
                <Link href="/dashboard/payments" className="flex flex-col h-full justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Icon icon={Banknote} size="sm" className="text-emerald-600" />
                    <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest">{t('sidebar.earned')}</span>
                  </div>
                  <div className="flex items-end justify-between mt-auto">
                    <div className="text-2xl font-black text-neutral-900 leading-none">৳{totalEarnings.toFixed(0)}</div>
                    <div className="h-6 w-6 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <Icon icon={ChevronRight} size="sm" />
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          </section>

          {/* 6. Current Activity Timeline */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-neutral-900">{t('sidebar.activityTitle')}</h2>
              <Link href="/dashboard/pickups" className="text-sm font-semibold text-primary-600 hover:text-primary-700">
                {t('sidebar.viewAll')} &rarr;
              </Link>
            </div>
            
            {timelinePickups.length > 0 ? (
              <div className="space-y-4">
                {timelinePickups.map((rp) => {
                  const isCompleted = rp.status === "COMPLETED";
                  const isPending = rp.status === "PENDING";
                  return (
                    <div key={rp.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-full shrink-0 ${isCompleted ? 'bg-neutral-100 text-neutral-500' : 'bg-primary-100 text-primary-600'}`}>
                          <Icon icon={isCompleted ? CheckCircle2 : Clock} size="sm" />
                        </div>
                        <div className="w-px h-full bg-neutral-200 my-1" />
                      </div>
                      <div className="pb-4">
                        <div className="font-semibold text-neutral-900 mb-0.5 flex items-center gap-2">
                          {rp.isBulk ? t('sidebar.bulkPickup') : t('sidebar.smartPickup')}
                          {!isCompleted && (
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${isPending ? 'bg-amber-100 text-amber-700' : 'bg-primary-100 text-primary-700'}`}>
                              {PICKUP_STATUS_LABEL[rp.status]}
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-neutral-500">
                          {rp.items.map(i => i.category).join(', ')} &bull; {new Date(rp.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl p-6 text-center border border-dashed border-neutral-300 bg-transparent">
                <p className="text-sm text-neutral-500 mb-3">{t('sidebar.emptyActivity')}</p>
                <Link href="/dashboard/analyze" className="text-sm font-semibold text-primary-600 hover:underline">
                  {t('sidebar.scheduleEmpty')}
                </Link>
              </div>
            )}
          </section>

        </div>
      </div>
    </PageContainer>
  );
}
