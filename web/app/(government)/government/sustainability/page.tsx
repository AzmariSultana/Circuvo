"use client";

import { useEffect, useState } from "react";
import { getGovernmentOverview, type GovernmentOverview } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Leaf, Recycle, Globe2, Building } from "lucide-react";
import Image from "next/image";

export default function GovernmentSustainability() {
  const [overview, setOverview] = useState<GovernmentOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getGovernmentOverview()
      .then(setOverview)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#E2E8F0] border-t-[#166534] rounded-full animate-spin" />
        <p className="text-[#475569] text-sm font-medium">Evaluating Sustainability Metrics...</p>
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-8 animate-slide-up bg-[#F0FDF4] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Sustainability Dashboard"
        subtitle="Tracking the municipality's environmental impact and SDG contributions."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-[0.03] text-[#166534] transform translate-x-1/4 translate-y-1/4">
            <Recycle size={180} />
          </div>
          <div className="relative z-10">
            <h3 className="text-[#475569] font-medium mb-2">Total Recyclables Recovered</h3>
            <p className="text-4xl font-bold text-[#0F172A]">{overview.totalWasteCollected.toLocaleString()} kg</p>
            <p className="text-sm text-[#64748B] mt-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#166534]" /> Verified waste diverted from landfills
            </p>
          </div>
        </Card>

        <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-[0.03] text-[#059669] transform translate-x-1/4 translate-y-1/4">
            <Leaf size={180} />
          </div>
          <div className="relative z-10">
            <h3 className="text-[#475569] font-medium mb-2">Circular Economy Actions</h3>
            <p className="text-4xl font-bold text-[#0F172A]">{overview.completedPickups.toLocaleString()}</p>
            <p className="text-sm text-[#64748B] mt-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#059669]" /> Completed verified pickups
            </p>
          </div>
        </Card>
        
        <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-[0.03] text-[#2563EB] transform translate-x-1/4 translate-y-1/4">
            <Building size={180} />
          </div>
          <div className="relative z-10">
            <h3 className="text-[#475569] font-medium mb-2">Household Participation</h3>
            <p className="text-4xl font-bold text-[#0F172A]">{overview.totalHouseholds.toLocaleString()}</p>
            <p className="text-sm text-[#64748B] mt-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Active homes in the ecosystem
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-12">
        <h2 className="text-2xl font-bold text-[#0F172A] mb-6 flex items-center gap-2">
          <Globe2 className="text-[#166534]" />
          SDG Contributions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-0 overflow-hidden border border-[#E2E8F0] shadow-sm flex flex-col group hover:shadow-md transition-shadow bg-white">
            <div className="h-2 bg-[#FD9D24]" />
            <div className="p-6 flex-1">
              <div className="w-16 h-16 rounded-xl bg-[#FD9D24]/10 flex items-center justify-center mb-4">
                <span className="font-bold text-[#FD9D24] text-xl">11</span>
              </div>
              <h3 className="text-lg font-bold text-[#0F172A] mb-2">Sustainable Cities</h3>
              <p className="text-[#475569] text-sm leading-relaxed mb-4">
                Making cities and human settlements inclusive, safe, resilient, and sustainable through structured waste collection.
              </p>
              <div className="mt-auto pt-4 border-t border-[#E2E8F0]">
                <p className="text-sm font-semibold text-[#0F172A]">Impact Metric:</p>
                <p className="text-2xl font-bold text-[#FD9D24] mt-1">{overview.activePickups + overview.completedPickups}</p>
                <p className="text-xs text-[#64748B]">Total urban interventions managed</p>
              </div>
            </div>
          </Card>

          <Card className="p-0 overflow-hidden border border-[#E2E8F0] shadow-sm flex flex-col group hover:shadow-md transition-shadow bg-white">
            <div className="h-2 bg-[#BF8B2E]" />
            <div className="p-6 flex-1">
              <div className="w-16 h-16 rounded-xl bg-[#BF8B2E]/10 flex items-center justify-center mb-4">
                <span className="font-bold text-[#BF8B2E] text-xl">12</span>
              </div>
              <h3 className="text-lg font-bold text-[#0F172A] mb-2">Responsible Consumption</h3>
              <p className="text-[#475569] text-sm leading-relaxed mb-4">
                Ensuring sustainable consumption and production patterns by recovering valuable recyclable materials.
              </p>
              <div className="mt-auto pt-4 border-t border-[#E2E8F0]">
                <p className="text-sm font-semibold text-[#0F172A]">Impact Metric:</p>
                <p className="text-2xl font-bold text-[#BF8B2E] mt-1">{overview.totalWasteCollected.toLocaleString()} kg</p>
                <p className="text-xs text-[#64748B]">Resources kept in circular loop</p>
              </div>
            </div>
          </Card>

          <Card className="p-0 overflow-hidden border border-[#E2E8F0] shadow-sm flex flex-col group hover:shadow-md transition-shadow bg-white">
            <div className="h-2 bg-[#3F7E44]" />
            <div className="p-6 flex-1">
              <div className="w-16 h-16 rounded-xl bg-[#3F7E44]/10 flex items-center justify-center mb-4">
                <span className="font-bold text-[#3F7E44] text-xl">13</span>
              </div>
              <h3 className="text-lg font-bold text-[#0F172A] mb-2">Climate Action</h3>
              <p className="text-[#475569] text-sm leading-relaxed mb-4">
                Taking urgent action to combat climate change and its impacts by reducing landfill methane emissions.
              </p>
              <div className="mt-auto pt-4 border-t border-[#E2E8F0]">
                <p className="text-sm font-semibold text-[#0F172A]">Impact Metric:</p>
                <p className="text-2xl font-bold text-[#3F7E44] mt-1">{overview.recyclingRate.toFixed(1)}%</p>
                <p className="text-xs text-[#64748B]">System-wide recycling efficiency</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
