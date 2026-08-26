import * as React from "react";
import { Leaf, Wind, Package } from "lucide-react";
import { Icon } from "@/components/Icon";
import { Card } from "@/components/Card";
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
    <div className="rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-primary-50/50 to-white border border-primary-100/50 shadow-sm relative overflow-hidden">
      <div className="absolute top-0 right-0 -mt-10 -mr-10 h-40 w-40 rounded-full bg-primary-400/10 blur-3xl pointer-events-none" />
      
      <div className="flex flex-col md:flex-row gap-8 justify-between">
        {/* Main Stat */}
        <div className="flex-1">
          <span className="text-xs font-bold text-primary-700 uppercase tracking-widest mb-3 flex items-center gap-2">
            <Icon icon={Leaf} size="sm" /> {t('title')}
          </span>
          <div className="text-4xl sm:text-5xl font-black text-neutral-900 tracking-tight mb-2">
            {totalRecycledKg.toFixed(1)} <span className="text-xl text-neutral-500 font-semibold">{t('unit')}</span>
          </div>
          <p className="text-sm font-medium text-neutral-500 mb-6">{t('totalWaste')}</p>

          {/* Goal Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-primary-700">{t('goal')}</span>
              <span className="text-neutral-500">{totalRecycledKg.toFixed(1)} / {goalKg} {t('unit')}</span>
            </div>
            <div className="h-2.5 w-full bg-primary-100/50 rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary-500 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Supporting Stats */}
        <div className="flex-1 flex flex-col justify-center gap-5 md:border-l md:border-neutral-100 md:pl-8">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 shrink-0">
              <Icon icon={Wind} size="md" />
            </div>
            <div>
              <div className="text-xl font-bold text-neutral-900">{co2OffsetKg.toFixed(1)} {t('unit')}</div>
              <div className="text-sm font-medium text-neutral-500">{t('co2Avoided')}</div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 shrink-0">
              <Icon icon={Leaf} size="md" />
            </div>
            <div>
              <div className="text-xl font-bold text-neutral-900">{treesPlanted.toFixed(2)}</div>
              <div className="text-sm font-medium text-neutral-500">{t('treesPlanted')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
