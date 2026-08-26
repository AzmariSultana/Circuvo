"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Trophy, Recycle, Users, Star } from "lucide-react";
import { getMyStats } from "@/lib/api/users";
import { listCollectorHistory } from "@/lib/api/pickups";

export function CollectorMilestones({ averageRating, totalRatings }: { averageRating: number | null; totalRatings: number }) {
  const [totalWeight, setTotalWeight] = React.useState(0);
  const [totalPickups, setTotalPickups] = React.useState(0);
  const [communities, setCommunities] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    let pending = 2;

    const checkDone = () => {
      pending--;
      if (pending === 0 && !cancelled) setIsLoading(false);
    };

    getMyStats().then(res => {
      if (!cancelled) {
        const weight = res.categoryStats.reduce((sum, cat) => sum + cat.weight, 0);
        setTotalWeight(weight);
      }
    }).catch(() => {}).finally(checkDone);

    listCollectorHistory({ limit: 100 }).then(res => {
      if (!cancelled) {
        setTotalPickups(res.items.length);
        const uniqueAreas = new Set<string>();
        res.items.forEach(item => {
          if (item.pickupFormattedAddress) {
             const parts = item.pickupFormattedAddress.split(',');
             if (parts.length > 2) uniqueAreas.add(parts[parts.length - 2].trim());
          }
        });
        if (uniqueAreas.size > 0) setCommunities(uniqueAreas.size);
      }
    }).catch(() => {}).finally(checkDone);

    return () => { cancelled = true; };
  }, []);

  const getNextMilestone = (current: number, thresholds: number[]) => {
    for (const t of thresholds) {
      if (current < t) return t;
    }
    return thresholds[thresholds.length - 1];
  };

  const nextPickup = getNextMilestone(totalPickups, [50, 100, 250, 500, 1000]);
  const nextWeight = getNextMilestone(totalWeight, [500, 1000, 2500, 5000, 10000]);
  const nextCommunity = getNextMilestone(communities, [5, 10, 20, 50]);

  const milestones = [
    {
      title: "Pickup Excellence",
      subtitle: `${totalPickups} / ${nextPickup} pickups completed`,
      description: `Progress toward next milestone`,
      icon: Trophy,
      color: "text-amber-500",
      bgColor: "bg-amber-100",
    },
    {
      title: "Recycling Impact",
      subtitle: `${totalWeight.toFixed(0)} / ${nextWeight} kg recovered`,
      description: `Progress toward next impact goal`,
      icon: Recycle,
      color: "text-emerald-500",
      bgColor: "bg-emerald-100",
    },
    {
      title: "Community Growth",
      subtitle: `${communities} / ${nextCommunity} communities served`,
      description: `Expanding local impact`,
      icon: Users,
      color: "text-blue-500",
      bgColor: "bg-blue-100",
    },
    {
      title: "Trusted Collector",
      subtitle: `Verified by ${totalRatings} households`,
      description: `Maintained consistent service quality`,
      icon: Star,
      color: "text-purple-500",
      bgColor: "bg-purple-100",
    },
  ];

  if (isLoading) {
    return (
      <Card className="glass-panel p-8 border-0 shadow-sm rounded-2xl w-full flex flex-col mt-2">
        <p className="text-body-sm text-neutral-500 animate-pulse">Loading progress...</p>
      </Card>
    );
  }

  return (
    <Card className="glass-panel p-8 border-0 shadow-sm rounded-2xl w-full flex flex-col mt-2 animate-fade-in">
      <div className="mb-6">
        <h3 className="text-h4 font-heading text-neutral-900 flex items-center gap-2">
          🏆 Collector Progress
        </h3>
        <p className="text-sm text-neutral-500 mt-1">
          Tracking your reliability, trust, and expanding sustainability impact.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {milestones.map((milestone, i) => {
          const IconComponent = milestone.icon;
          return (
            <div key={i} className="flex items-start gap-4 p-5 rounded-xl border border-neutral-100 bg-white/50 hover:bg-white transition-colors shadow-sm">
              <div className={`p-3 rounded-full ${milestone.bgColor} shrink-0 mt-0.5`}>
                <IconComponent className={`h-6 w-6 ${milestone.color}`} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-neutral-900">{milestone.title}</p>
                <p className="text-xs font-semibold text-neutral-600 mt-1">{milestone.subtitle}</p>
                <p className="text-xs text-neutral-500 mt-1">{milestone.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
