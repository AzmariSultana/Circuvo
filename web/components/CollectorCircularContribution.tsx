"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Recycle, ArrowRight, Leaf, Trees, Droplets } from "lucide-react";
import { getMyStats, type CollectorCategoryStat } from "@/lib/api/users";
import { Button } from "@/components/Button";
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
      .catch(() => {})
      .finally(checkDone);
      
    listCollectorHistory({ limit: 100 })
      .then(res => {
        if (!cancelled) {
          setTotalPickups(res.items.length);
        }
      })
      .catch(() => {})
      .finally(checkDone);

    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <Card className="glass-panel p-8 border-0 shadow-sm rounded-2xl w-full animate-fade-in relative overflow-hidden" style={{ animationDelay: "100ms" }}>
        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
          <Recycle className="h-48 w-48 text-emerald-900" />
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start md:items-center gap-6">
            <div className="p-5 bg-emerald-50 text-emerald-600 rounded-2xl shrink-0 hidden sm:flex">
              <Recycle className="h-10 w-10" />
            </div>
            <div>
              <h3 className="text-h3 font-heading text-neutral-900 mb-2">Circular Contribution</h3>
              <p className="text-body text-neutral-600">Your verified pickups have helped recover:</p>
              
              <div className="my-4">
                {isLoading ? (
                  <div className="h-10 w-32 bg-neutral-100 rounded animate-pulse" />
                ) : (
                  <p className="text-3xl font-bold text-emerald-600">
                    {totalWeight.toFixed(0)} <span className="text-xl font-semibold">kg recyclable materials</span>
                  </p>
                )}
              </div>
              
              <p className="text-sm text-neutral-500 max-w-lg leading-relaxed">
                Keeping valuable resources in circulation and reducing landfill waste. Thank you for your impact on a sustainable future.
              </p>
            </div>
          </div>
          
          <div className="shrink-0 pt-2 md:pt-0">
            <Button 
              variant="secondary" 
              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 w-full md:w-auto"
              onClick={() => setIsModalOpen(true)}
            >
              View Impact
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Your Environmental Impact"
      >
        <div className="flex flex-col gap-6 py-2">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-emerald-50 rounded-xl p-4 flex flex-col items-center text-center">
              <Leaf className="h-8 w-8 text-emerald-600 mb-2" />
              <p className="text-2xl font-bold text-emerald-700">{totalWeight.toFixed(0)} kg</p>
              <p className="text-xs font-semibold text-emerald-600/80 mt-1 uppercase tracking-wider">Waste Diverted</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 flex flex-col items-center text-center">
              <Trees className="h-8 w-8 text-blue-600 mb-2" />
              <p className="text-2xl font-bold text-blue-700">{(totalWeight * 2.1).toFixed(0)} kg</p>
              <p className="text-xs font-semibold text-blue-600/80 mt-1 uppercase tracking-wider">Est. CO₂ Reduced</p>
            </div>
            <div className="bg-indigo-50 rounded-xl p-4 flex flex-col items-center text-center">
              <Recycle className="h-8 w-8 text-indigo-600 mb-2" />
              <p className="text-2xl font-bold text-indigo-700">{totalPickups}</p>
              <p className="text-xs font-semibold text-indigo-600/80 mt-1 uppercase tracking-wider">Total Pickups</p>
            </div>
            <div className="bg-cyan-50 rounded-xl p-4 flex flex-col items-center text-center">
              <Droplets className="h-8 w-8 text-cyan-600 mb-2" />
              <p className="text-2xl font-bold text-cyan-700">{(totalWeight * 15).toFixed(0)} L</p>
              <p className="text-xs font-semibold text-cyan-600/80 mt-1 uppercase tracking-wider">Est. Water Saved</p>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="mt-2">
            <h4 className="text-sm font-bold text-neutral-900 mb-3 border-b border-neutral-100 pb-2">Material Breakdown</h4>
            {categoryStats.length > 0 ? (
              <div className="flex flex-col gap-3">
                {categoryStats.sort((a,b) => b.weight - a.weight).map((cat, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-sm font-medium text-neutral-600 capitalize">{cat.category.toLowerCase().replace('_', ' ')}</span>
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-24 bg-neutral-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 rounded-full" 
                          style={{ width: `${Math.max(5, (cat.weight / totalWeight) * 100)}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-neutral-900 w-12 text-right">{cat.weight.toFixed(1)}kg</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-neutral-500 italic">No breakdown available yet.</p>
            )}
          </div>
          
          <div className="bg-neutral-50 p-4 rounded-xl mt-2 border border-neutral-100">
            <p className="text-xs text-neutral-500 leading-relaxed">
              * The CO₂ reduction and water saved metrics are standard environmental estimates based on the weight and type of recyclable materials recovered. Your consistent effort keeps these valuable resources in the circular economy rather than landfills.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
