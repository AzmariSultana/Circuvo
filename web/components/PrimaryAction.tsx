import * as React from "react";
import Link from "next/link";
import { Truck, ArrowRight, Clock } from "lucide-react";
import { Icon } from "@/components/Icon";
import { Card } from "@/components/Card";
import { StatusPill } from "@/components/StatusPill";
import { PICKUP_STATUS_TONE, usePickupStatusLabel } from "@/lib/pickupStatus";
import type { PickupRequestSummary } from "@/lib/api/pickups";
import { useTranslations } from 'next-intl';

interface PrimaryActionProps {
  activePickup: PickupRequestSummary | null;
}

export function PrimaryAction({ activePickup }: PrimaryActionProps) {
  const t = useTranslations('dashboard.primaryAction');
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  if (activePickup) {
    // We have an active pickup requiring attention or just in progress
    return (
      <div className="rounded-2xl p-6 sm:p-8 bg-primary-600 border-none shadow-md relative overflow-hidden group">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 h-48 w-48 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <StatusPill tone={PICKUP_STATUS_TONE[activePickup.status]} className="bg-white/20 text-white border-none backdrop-blur-md">
                {PICKUP_STATUS_LABEL[activePickup.status]}
              </StatusPill>
              <span className="text-primary-100 text-sm font-medium">
                {new Date(activePickup.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-1">
              {t('activeTitle')}
            </h2>
            <p className="text-primary-100 text-sm max-w-md">
              {t('activeSubtitle', { materials: activePickup.items.map(i => i.category).join(', '), id: activePickup.id.substring(0,8).toUpperCase() })}
            </p>
          </div>
          
          <Link 
            href={`/dashboard/active-pickups`} 
            className="flex items-center gap-2 px-6 py-3 bg-white text-primary-700 rounded-xl font-bold hover:bg-primary-50 transition-colors shrink-0 group-hover:scale-105"
          >
            {t('trackPickup')} <Icon icon={ArrowRight} size="sm" />
          </Link>
        </div>
      </div>
    );
  }

  // No active pickup, suggest scheduling one
  return (
    <div className="rounded-2xl p-6 sm:p-8 bg-neutral-900 border-none shadow-md relative overflow-hidden group">
      <div className="absolute top-0 right-0 -mt-10 -mr-10 h-48 w-48 rounded-full bg-primary-500/20 blur-3xl pointer-events-none" />
      
      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">
            {t('inactiveTitle')}
          </h2>
          <p className="text-neutral-400 text-sm max-w-md">
            {t('inactiveSubtitle')}
          </p>
        </div>
        
        <Link 
          href="/dashboard/pickups/new" 
          className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-500 transition-colors shrink-0 group-hover:scale-105 shadow-sm shadow-primary-900/50"
        >
          <Icon icon={Truck} size="sm" /> {t('scheduleNow')}
        </Link>
      </div>
    </div>
  );
}
