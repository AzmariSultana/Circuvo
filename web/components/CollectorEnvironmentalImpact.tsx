"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { Recycle, Leaf, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

export function CollectorEnvironmentalImpact() {
  // Using static placeholder values for the UI presentation as requested
  const metrics = [
    {
      title: "Total Waste Collected",
      value: "1,250 kg",
      icon: Recycle,
      color: "text-emerald-500",
      bgColor: "bg-emerald-50",
    },
    {
      title: "Estimated CO₂ Reduction",
      value: "850 kg",
      icon: Leaf,
      color: "text-green-500",
      bgColor: "bg-green-50",
    },
    {
      title: "Waste Diverted from Landfill",
      value: "92%",
      icon: Trash2,
      color: "text-teal-500",
      bgColor: "bg-teal-50",
    },
  ];

  return (
    <Card className="glass-panel p-6 border-0 shadow-lg rounded-2xl md:col-span-2 lg:col-span-3 flex flex-col justify-center animate-fade-in">
      <div className="mb-6">
        <h3 className="text-h4 font-heading text-neutral-900">Environmental Impact</h3>
        <p className="text-sm text-neutral-500 mt-1">
          Your direct contribution to a greener planet.
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {metrics.map((metric, i) => {
          const IconComponent = metric.icon;
          return (
            <div 
              key={i} 
              className="flex items-center gap-4 p-5 rounded-xl bg-white border border-neutral-100 shadow-sm transition-transform hover:-translate-y-1"
            >
              <div className={`p-4 rounded-2xl ${metric.bgColor}`}>
                <IconComponent className={`h-8 w-8 ${metric.color}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-neutral-500 mb-1">{metric.title}</p>
                <p className="text-2xl font-bold text-neutral-900">{metric.value}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
