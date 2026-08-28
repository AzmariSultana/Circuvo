import * as React from "react";
import { Leaf, Wind, Package } from "lucide-react";
import { useTranslations } from 'next-intl';

interface ImpactSnapshotProps {
  totalRecycledKg: number;
  co2OffsetKg: number;
  treesPlanted: number;
  goalKg?: number;
}

export function ImpactSnapshot({
  totalRecycledKg,
  co2OffsetKg,
  treesPlanted,
  goalKg = 50,
}: ImpactSnapshotProps) {
  const t = useTranslations('dashboard.impactSnapshot');
  const progress = Math.min(100, Math.max(0, (totalRecycledKg / goalKg) * 100));

  return (
    <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center justify-between">
        <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide flex items-center gap-2">
          <Leaf className="w-3.5 h-3.5 text-emerald-600" /> {t('title')}
        </h2>
      </div>
      
      <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
        
        {/* Main Stat & Progress */}
        <div className="md:col-span-2">
          <div className="flex items-end gap-2 mb-1">
            <div className="text-3xl font-black text-[#0F172A] leading-none tracking-tight">
              {totalRecycledKg.toFixed(1)}
            </div>
            <div className="text-[11px] font-bold text-[#64748B] mb-0.5">{t('unit')}</div>
          </div>
          <p className="text-[11px] text-[#475569] mb-4">{t('totalWaste')}</p>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-[#64748B]">
              <span>{t('goal')}</span>
              <span>{totalRecycledKg.toFixed(1)} / {goalKg} {t('unit')}</span>
            </div>
            <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
              <div 
                className="h-full bg-emerald-500 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Supporting Stats */}
        <div className="pt-4 md:pt-0 md:pl-6 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-sky-50 text-sky-600 shrink-0 border border-sky-100">
              <Wind className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[14px] font-bold text-[#0F172A] leading-none mb-1">{co2OffsetKg.toFixed(1)} <span className="text-[10px] text-[#64748B]">{t('unit')}</span></div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">{t('co2Avoided')}</div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-emerald-50 text-emerald-600 shrink-0 border border-emerald-100">
              <Leaf className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[14px] font-bold text-[#0F172A] leading-none mb-1">{treesPlanted.toFixed(2)}</div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">{t('treesPlanted')}</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
