"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Star, Recycle, CheckCircle, Users } from "lucide-react";
import { getMyStats } from "@/lib/api/users";
import { listCollectorHistory } from "@/lib/api/pickups";

export function CollectorTopMetrics({ averageRating, totalRatings }: { averageRating: number | null, totalRatings: number }) {
  const [totalWeight, setTotalWeight] = React.useState(0);
  const [totalPickups, setTotalPickups] = React.useState(0);
  const [communities, setCommunities] = React.useState(1);

  React.useEffect(() => {
    let cancelled = false;
    
    getMyStats().then(res => {
      if (!cancelled) {
        const weight = res.categoryStats.reduce((sum, cat) => sum + cat.weight, 0);
        setTotalWeight(weight);
      }
    }).catch(() => {});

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
    }).catch(() => {});

    return () => { cancelled = true; };
  }, []);

  const metrics = [
    {
      title: "Successful Pickups",
      value: totalPickups.toString(),
      subtitle: "Verified collections",
      icon: CheckCircle,
      color: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      title: "Materials Recovered",
      value: `${totalWeight.toFixed(0)} kg`,
      subtitle: "Lifetime total",
      icon: Recycle,
      color: "text-teal-600",
      bgColor: "bg-teal-50",
    },
    {
      title: "Household Rating",
      value: averageRating ? `${averageRating.toFixed(1)}/5` : "0.0/5",
      subtitle: `Based on ${totalRatings} reviews`,
      icon: Star,
      color: "text-amber-500",
      bgColor: "bg-amber-50",
    },
    {
      title: "Communities Served",
      value: communities.toString(),
      subtitle: "Active areas",
      icon: Users,
      color: "text-sky-600",
      bgColor: "bg-sky-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">
      {metrics.map((metric, i) => {
        const IconComponent = metric.icon;
        return (
          <Card key={i} className="p-6 bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl flex flex-col gap-4 transition-all duration-300 hover:shadow-md hover:ring-neutral-200 hover:-translate-y-1">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-xl ${metric.bgColor}`}>
                <IconComponent className={`h-6 w-6 ${metric.color}`} />
              </div>
              <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">{metric.title}</p>
            </div>
            <div>
              <div className="flex items-center gap-2">
                {metric.icon === Star && <Star className="h-5 w-5 text-amber-500 fill-amber-500" />}
                <p className="text-3xl font-bold text-neutral-900 tracking-tight">{metric.value}</p>
              </div>
              <p className="text-sm font-medium text-neutral-400 mt-1">{metric.subtitle}</p>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
