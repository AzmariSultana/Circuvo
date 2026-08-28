import * as React from "react";
import Link from "next/link";
import { Truck, ArrowRight, Clock } from "lucide-react";
import { Icon } from "@/components/Icon";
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
    return (
      <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] border-l-4 border-l-primary-600 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">
              {new Date(activePickup.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary-50 text-primary-700 border border-primary-100">
              {PICKUP_STATUS_LABEL[activePickup.status]}
            </span>
          </div>
          <h2 className="text-[14px] font-bold text-[#0F172A] leading-snug">
            {t('activeTitle')}
          </h2>
          <p className="text-[11px] text-[#475569] mt-0.5">
            {t('activeSubtitle', { materials: activePickup.items.map(i => i.category).join(', '), id: activePickup.id.substring(0,8).toUpperCase() })}
          </p>
        </div>
        
        <Link 
          href={`/dashboard/active-pickups`} 
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#0F172A] hover:bg-[#1E293B] text-white text-[11px] font-bold uppercase tracking-wide rounded transition-colors shrink-0"
        >
          {t('trackPickup')} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] border-l-4 border-l-neutral-800 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-[14px] font-bold text-[#0F172A] leading-snug">
          {t('inactiveTitle')}
        </h2>
        <p className="text-[11px] text-[#475569] mt-0.5">
          {t('inactiveSubtitle')}
        </p>
      </div>
      
      <Link 
        href="/dashboard/pickups/new" 
        className="flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[11px] font-bold uppercase tracking-wide rounded transition-colors shrink-0"
      >
        <Truck className="w-3.5 h-3.5" /> {t('scheduleNow')}
      </Link>
    </div>
  );
}
