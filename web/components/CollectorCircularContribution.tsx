"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Recycle, ArrowRight, Leaf, Trees, Droplets } from "lucide-react";
import { getMyStats, type CollectorCategoryStat } from "@/lib/api/users";
import { Modal } from "@/components/Modal";
import { listCollectorHistory } from "@/lib/api/pickups";

export function CollectorCircularContribution() {
  const [totalWeight, setTotalWeight] = React.useState(0);
  const [categoryStats, setCategoryStats] = React.useState<CollectorCategoryStat[]>([]);
  const [totalPickups, setTotalPickups] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    let pending = 2;
    const checkDone = () => {
      pending--;
      if (pending === 0 && !cancelled) setIsLoading(false);
    };

    getMyStats()
      .then(res => {
        if (!cancelled) {
          const weight = res.categoryStats.reduce((sum, cat) => sum + cat.weight, 0);
          setTotalWeight(weight);
          setCategoryStats(res.categoryStats);
        }
      })
      .catch(() => { })
      .finally(checkDone);

    listCollectorHistory({ limit: 100 })
      .then(res => {
        if (!cancelled) {
          setTotalPickups(res.items.length);
        }
      })
      .catch(() => { })
      .finally(checkDone);

    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <Card
        className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-emerald-500 relative cursor-pointer hover:bg-neutral-50 transition-colors"
        onClick={() => setIsModalOpen(true)}
      >
        <div className="flex justify-between items-start mb-2">
          <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Circular Contribution</p>
          <div className="p-1.5 rounded-md bg-emerald-50">
            <Recycle size={14} className="text-emerald-600" />
          </div>
        </div>
        <div className="flex items-end gap-1.5 mb-1.5">
          {isLoading ? (
            <div className="h-6 w-16 bg-neutral-100 rounded animate-pulse" />
          ) : (
            <h3 className="text-xl font-bold text-[#0F172A] leading-none">{totalWeight.toFixed(0)} kg</h3>
          )}
        </div>
        <div className="mt-auto border-t border-[#F1F5F9] pt-2 flex justify-between items-end">
          <p className="text-[10px] text-[#94A3B8] leading-tight">Recovered · View impact</p>
          <ArrowRight className="h-3 w-3 text-emerald-500 shrink-0" />
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Your Environmental Impact"
      >
        <div className="flex flex-col gap-6 py-2">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-50 border border-emerald-100 rounded-md p-4 flex flex-col items-center text-center">
              <Leaf className="h-7 w-7 text-emerald-600 mb-2" />
              <p className="text-xl font-bold text-emerald-700">{totalWeight.toFixed(0)} kg</p>
              <p className="text-[10px] font-bold text-emerald-600/80 mt-1 uppercase tracking-wider">Waste Diverted</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-md p-4 flex flex-col items-center text-center">
              <Trees className="h-7 w-7 text-blue-600 mb-2" />
              <p className="text-xl font-bold text-blue-700">{(totalWeight * 2.1).toFixed(0)} kg</p>
              <p className="text-[10px] font-bold text-blue-600/80 mt-1 uppercase tracking-wider">Est. CO₂ Reduced</p>
            </div>
            <div className="bg-indigo-50 border border-indigo-100 rounded-md p-4 flex flex-col items-center text-center">
              <Recycle className="h-7 w-7 text-indigo-600 mb-2" />
              <p className="text-xl font-bold text-indigo-700">{totalPickups}</p>
              <p className="text-[10px] font-bold text-indigo-600/80 mt-1 uppercase tracking-wider">Total Pickups</p>
            </div>
            <div className="bg-cyan-50 border border-cyan-100 rounded-md p-4 flex flex-col items-center text-center">
              <Droplets className="h-7 w-7 text-cyan-600 mb-2" />
              <p className="text-xl font-bold text-cyan-700">{(totalWeight * 15).toFixed(0)} L</p>
              <p className="text-[10px] font-bold text-cyan-600/80 mt-1 uppercase tracking-wider">Est. Water Saved</p>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="mt-1">
            <h4 className="text-[12px] font-bold text-neutral-900 mb-3 border-b border-[#E2E8F0] pb-2 uppercase tracking-wide">Material Breakdown</h4>
            {categoryStats.length > 0 ? (
              <div className="flex flex-col gap-3">
                {categoryStats.sort((a, b) => b.weight - a.weight).map((cat, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-neutral-600 capitalize">{cat.category.toLowerCase().replace('_', ' ')}</span>
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-24 bg-neutral-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.max(5, (cat.weight / totalWeight) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[12px] font-bold text-neutral-900 w-12 text-right">{cat.weight.toFixed(1)}kg</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] font-medium text-neutral-500 italic">No breakdown available yet.</p>
            )}
          </div>

          <div className="bg-[#F8FAFC] p-4 rounded-md mt-1 border border-[#E2E8F0]">
            <p className="text-[11px] font-medium text-neutral-500 leading-relaxed">
              * The CO₂ reduction and water saved metrics are standard environmental estimates based on the weight and type of recyclable materials recovered. Your consistent effort keeps these valuable resources in the circular economy rather than landfills.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
