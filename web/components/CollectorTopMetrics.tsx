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
      color: "text-[#059669]", // emerald text
      bgColor: "bg-[#ECFDF5]", // emerald bg
      borderColor: "border-[#059669]", // emerald border
    },
    {
      title: "Materials Recovered",
      value: `${totalWeight.toFixed(0)} kg`,
      subtitle: "Lifetime total",
      icon: Recycle,
      color: "text-[#0D9488]", // teal text
      bgColor: "bg-[#F0FDFA]", // teal bg
      borderColor: "border-[#0D9488]", // teal border
    },
    {
      title: "Household Rating",
      value: averageRating ? `${averageRating.toFixed(1)}/5` : "0.0/5",
      subtitle: `Based on ${totalRatings} reviews`,
      icon: Star,
      color: "text-[#D97706]", // amber text
      bgColor: "bg-[#FFFBEB]", // amber bg
      borderColor: "border-[#D97706]", // amber border
    },
    {
      title: "Communities Served",
      value: communities.toString(),
      subtitle: "Active areas",
      icon: Users,
      color: "text-[#0284C7]", // sky text
      bgColor: "bg-[#F0F9FF]", // sky bg
      borderColor: "border-[#0284C7]", // sky border
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full">
      {metrics.map((metric, i) => {
        const IconComponent = metric.icon;
        return (
          <Card key={i} className={`p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 ${metric.borderColor} hover:shadow-md transition-shadow relative`}>
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">{metric.title}</p>
              <div className={`p-1.5 rounded-md ${metric.bgColor}`}>
                <IconComponent size={14} className={metric.color} />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              {metric.icon === Star && <Star size={18} className="text-amber-500 fill-amber-500 mb-0.5" />}
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metric.value}</h3>
            </div>
            <div className="mt-auto border-t border-[#F1F5F9] pt-2 flex justify-between items-end">
              <p className="text-[10px] text-[#94A3B8] leading-tight">{metric.subtitle}</p>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
