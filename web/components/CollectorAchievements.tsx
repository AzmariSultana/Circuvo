"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Trophy, Star, Recycle, Truck } from "lucide-react";

export function CollectorAchievements() {
  const achievements = [
    {
      title: "Successful Collector",
      description: "Completed 100+ pickups",
      icon: Trophy,
      color: "text-amber-500",
      bgColor: "bg-amber-100",
      borderColor: "border-amber-200",
    },
    {
      title: "Highly Rated",
      description: "Maintained 4.8+ rating",
      icon: Star,
      color: "text-yellow-500",
      bgColor: "bg-yellow-100",
      borderColor: "border-yellow-200",
    },
    {
      title: "Recycling Champion",
      description: "Recovered 500kg+ waste",
      icon: Recycle,
      color: "text-emerald-500",
      bgColor: "bg-emerald-100",
      borderColor: "border-emerald-200",
    },
    {
      title: "Pickup Milestone",
      description: "Active for 6+ months",
      icon: Truck,
      color: "text-blue-500",
      bgColor: "bg-blue-100",
      borderColor: "border-blue-200",
    },
  ];

  return (
    <Card className="glass-panel p-6 border-0 shadow-lg rounded-2xl md:col-span-1 lg:col-span-1 flex flex-col h-full animate-fade-in" style={{ animationDelay: "200ms" }}>
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h3 className="text-h4 font-heading text-neutral-900">Collector Achievements</h3>
          <p className="text-sm text-neutral-500 mt-1">
            Badges earned for your outstanding performance.
          </p>
        </div>
        <div className="text-xs font-semibold text-primary-600 bg-primary-50 px-3 py-1 rounded-full">
          4 Unlocked
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
        {achievements.map((achievement, i) => {
          const IconComponent = achievement.icon;
          return (
            <div 
              key={i} 
              className={`flex flex-col items-center text-center gap-2 p-5 rounded-xl border ${achievement.borderColor} bg-white/50 hover:bg-white transition-all shadow-sm`}
            >
              <div className={`p-3 rounded-full ${achievement.bgColor} shadow-sm shrink-0 mb-1`}>
                <IconComponent className={`h-6 w-6 ${achievement.color}`} />
              </div>
              <p className="text-[13px] leading-tight font-bold text-neutral-900">{achievement.title}</p>
              <p className="text-[11px] text-neutral-500 leading-tight">{achievement.description}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
