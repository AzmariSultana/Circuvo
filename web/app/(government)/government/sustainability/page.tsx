"use client";

import { useEffect, useState } from "react";
import { getGovernmentOverview, getGovernmentSustainability, type GovernmentOverview, type SustainabilityMetrics } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Leaf, Recycle, Globe2, Building, Award, Clock, XCircle } from "lucide-react";

export default function GovernmentSustainability() {
  const [overview, setOverview] = useState<GovernmentOverview | null>(null);
  const [metrics, setMetrics] = useState<SustainabilityMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([getGovernmentOverview(), getGovernmentSustainability()])
      .then(([overviewData, metricsData]) => {
        setOverview(overviewData);
        setMetrics(metricsData);
      })
      .catch(() => {})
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

  if (!overview || !metrics) return null;

  return (
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -m-4 md:-m-6 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Sustainability Dashboard</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">Tracking waste recovery performance, recycling participation, green rewards, and SDG contributions.</p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#475569] bg-[#F1F5F9] px-3 py-1.5 rounded-md border border-[#E2E8F0]">
          <Globe2 size={14} className="text-[#166534]" />
          Platform Impact
        </div>
      </div>

      {/* KPI Grid */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#166534] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Total Recyclables</p>
              <div className="p-1.5 rounded-md bg-[#F0FDF4]">
                <Recycle size={14} className="text-[#166534]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              {metrics.verifiedRecyclingActivities > 0 ? (
                <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metrics.totalRecyclableMaterialsRecoveredKg.toLocaleString()} <span className="text-[12px] text-[#64748B]">kg</span></h3>
              ) : (
                <h3 className="text-sm font-bold text-[#64748B] leading-none">No data</h3>
              )}
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Verified recyclable materials collected
            </p>
          </Card>

          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#10B981] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Completed Pickups</p>
              <div className="p-1.5 rounded-md bg-[#ECFDF5]">
                <Leaf size={14} className="text-[#10B981]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metrics.verifiedRecyclingActivities.toLocaleString()}</h3>
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Pickup requests collected and confirmed complete
            </p>
          </Card>

          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#D97706] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Processing</p>
              <div className="p-1.5 rounded-md bg-[#FFFBEB]">
                <Clock size={14} className="text-[#D97706]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metrics.processingPickups.toLocaleString()}</h3>
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Pickup requests still pending, assigned, or in transit
            </p>
          </Card>

          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#DC2626] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Cancelled</p>
              <div className="p-1.5 rounded-md bg-[#FEF2F2]">
                <XCircle size={14} className="text-[#DC2626]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metrics.cancelledPickups.toLocaleString()}</h3>
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Pickup requests that were cancelled
            </p>
          </Card>

          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#2563EB] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Household Participation</p>
              <div className="p-1.5 rounded-md bg-[#EFF6FF]">
                <Building size={14} className="text-[#2563EB]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{overview.activeHouseholds.toLocaleString()}</h3>
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Unique households participating in recycling
            </p>
          </Card>

          <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#10B981] hover:shadow-md transition-shadow relative">
            <div className="flex justify-between items-start mb-2">
              <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Green Points Awarded</p>
              <div className="p-1.5 rounded-md bg-[#ECFDF5]">
                <Award size={14} className="text-[#10B981]" />
              </div>
            </div>
            <div className="flex items-end gap-1.5 mb-1.5">
              <h3 className="text-xl font-bold text-[#0F172A] leading-none">{metrics.totalGreenPointsAwarded.toLocaleString()}</h3>
            </div>
            <p className="text-[10px] text-[#64748B] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
              Reward points distributed through recycling activities
            </p>
          </Card>
        </div>
      </section>

      {/* SDG Contributions */}
      <section className="mt-2">
        <h2 className="text-[13px] font-bold text-[#1E293B] uppercase tracking-wide mb-4 px-1 flex items-center gap-2">
          SDG Contributions
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          
          <Card className="p-0 bg-white shadow-sm border border-[#E2E8F0] rounded-md flex flex-col h-full hover:shadow-md transition-shadow">
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded bg-[#FFF7ED] text-[#F59E0B] border border-[#FFEDD5] flex items-center justify-center shrink-0">
                  <span className="font-bold text-lg">11</span>
                </div>
                <h3 className="text-[13px] font-bold text-[#1E293B] leading-snug">Sustainable Cities and Communities</h3>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed mb-4">
                Making cities and communities more sustainable through organized household recycling and verified waste collection.
              </p>
            </div>
            <div className="bg-[#F1F5F9] border-t border-[#E2E8F0] p-4 flex flex-col mt-auto">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Impact Metric: Verified Completed Pickups</p>
              {overview.completedPickups > 0 ? (
                <p className="text-2xl font-bold text-[#F59E0B] mb-2">{overview.completedPickups.toLocaleString()}</p>
              ) : (
                <p className="text-[12px] font-medium text-[#64748B] mb-2">Data unavailable</p>
              )}
              <p className="text-[10px] text-[#64748B]">
                Verified waste collection activities completed through the Circuvo platform.
              </p>
            </div>
          </Card>

          <Card className="p-0 bg-white shadow-sm border border-[#E2E8F0] rounded-md flex flex-col h-full hover:shadow-md transition-shadow">
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded bg-[#FEF3C7] text-[#F59E0B] border border-[#FDE68A] flex items-center justify-center shrink-0">
                  <span className="font-bold text-lg">12</span>
                </div>
                <h3 className="text-[13px] font-bold text-[#1E293B] leading-snug">Responsible Consumption and Production</h3>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed mb-4">
                Promoting responsible consumption and production by encouraging households to recycle valuable materials through verified collection.
              </p>
            </div>
            <div className="bg-[#F1F5F9] border-t border-[#E2E8F0] p-4 flex flex-col mt-auto">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Impact Metric: Total Recyclable Materials Recovered</p>
              {metrics.verifiedRecyclingActivities > 0 ? (
                <p className="text-2xl font-bold text-[#F59E0B] mb-2">{metrics.totalRecyclableMaterialsRecoveredKg.toLocaleString()} <span className="text-[12px] text-[#F59E0B]">kg</span></p>
              ) : (
                <p className="text-[12px] font-medium text-[#64748B] mb-2">Data unavailable</p>
              )}
              <p className="text-[10px] text-[#64748B]">
                Total verified recyclable material collected through the Circuvo platform.
              </p>
            </div>
          </Card>

          <Card className="p-0 bg-white shadow-sm border border-[#E2E8F0] rounded-md flex flex-col h-full hover:shadow-md transition-shadow">
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0] flex items-center justify-center shrink-0">
                  <span className="font-bold text-lg">13</span>
                </div>
                <h3 className="text-[13px] font-bold text-[#1E293B] leading-snug">Climate Action</h3>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed mb-4">
                Supporting climate action by encouraging households to adopt responsible recycling habits and participate in sustainable waste management initiatives.
              </p>
            </div>
            <div className="bg-[#F1F5F9] border-t border-[#E2E8F0] p-4 flex flex-col mt-auto">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Impact Metric: Active Recycling Households</p>
              {overview.activeHouseholds > 0 ? (
                <p className="text-2xl font-bold text-[#166534] mb-2">{overview.activeHouseholds.toLocaleString()}</p>
              ) : (
                <p className="text-[12px] font-medium text-[#64748B] mb-2">Data unavailable</p>
              )}
              <p className="text-[10px] text-[#64748B]">
                Number of unique households actively participating in verified recycling activities.
              </p>
            </div>
          </Card>
          
        </div>
      </section>
    </div>
  );
}
