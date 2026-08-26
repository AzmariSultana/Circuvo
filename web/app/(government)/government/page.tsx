"use client";

import { useEffect, useState } from "react";
import { getGovernmentOverview, getGovernmentTrends, type GovernmentOverview, type WasteTrend } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Users, Truck, CheckCircle, Percent, Scale, TrendingUp, Star, Award } from "lucide-react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  Area,
  AreaChart
} from "recharts";

function StatCard({ title, value, icon: Icon, trend }: { title: string; value: string | number; icon: any; trend?: string }) {
  return (
    <Card className="p-5 bg-white border border-neutral-100 shadow-sm relative overflow-hidden group">
      <div className="absolute right-0 top-0 w-24 h-24 bg-[#F8FAFC] rounded-bl-full opacity-50 transition-transform group-hover:scale-110" />
      <div className="relative z-10 flex justify-between items-start">
        <div>
          <p className="text-xs font-medium text-neutral-500 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-neutral-900">{value}</h3>
          {trend && (
            <p className="text-xs text-[#059669] font-medium mt-2 flex items-center gap-1">
              <TrendingUp size={12} /> {trend}
            </p>
          )}
        </div>
        <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#2563EB]">
          <Icon size={20} />
        </div>
      </div>
    </Card>
  );
}

export default function GovernmentDashboard() {
  const [overview, setOverview] = useState<GovernmentOverview | null>(null);
  const [trends, setTrends] = useState<WasteTrend[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([getGovernmentOverview(), getGovernmentTrends()])
      .then(([overviewData, trendsData]) => {
        setOverview(overviewData);
        setTrends(trendsData.trends);
      })
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#E2E8F0] border-t-[#2563EB] rounded-full animate-spin" />
        <p className="text-[#64748B] text-sm font-medium">Loading Municipal Data...</p>
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-6 animate-slide-up bg-[#F0F9FF] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="System Overview"
        subtitle="City-wide waste management and recycling operations."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard 
          title="Total Households" 
          value={overview.totalHouseholds.toLocaleString()} 
          icon={Users} 
          trend="Registered on platform"
        />
        <StatCard 
          title="Active Collectors" 
          value={overview.totalCollectors.toLocaleString()} 
          icon={Truck} 
        />
        <StatCard 
          title="Completed Pickups" 
          value={overview.completedPickups.toLocaleString()} 
          icon={CheckCircle} 
        />
        <StatCard 
          title="Recycling Rate" 
          value={`${overview.recyclingRate.toFixed(1)}%`} 
          icon={Percent} 
          trend="Based on completed requests"
        />
        <StatCard 
          title="Waste Recovered" 
          value={`${overview.totalWasteCollected.toLocaleString()} kg`} 
          icon={Scale} 
        />
        <StatCard 
          title="Active Requests" 
          value={overview.activePickups.toLocaleString()} 
          icon={TrendingUp} 
        />
      </div>

      <Card className="p-6 bg-white shadow-sm border border-[#E2E8F0] w-full">
          <div className="mb-6 flex justify-between items-end">
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Collection Trends (Last 30 Days)</h3>
              <p className="text-sm text-[#475569]">Daily completed pickups over the past month.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#2563EB]" />
              <span className="text-xs font-medium text-[#475569]">Completed Pickups</span>
            </div>
          </div>
          <div className="h-[280px] w-full">
            {trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
                  <XAxis 
                    dataKey="date" 
                    tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    tick={{ fontSize: 12, fill: '#888' }}
                    axisLine={false}
                    tickLine={false}
                    dy={10}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#888' }}
                    axisLine={false}
                    tickLine={false}
                    dx={-10}
                  />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    labelFormatter={(val: any) => new Date(val).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                  />
                  <Area type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400 text-sm">
                No trend data available for this period.
              </div>
            )}
          </div>
        </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 bg-[#0F172A] text-white shadow-xl flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center gap-2 text-[#34D399] mb-6">
              <TrendingUp size={20} />
              <h3 className="font-semibold tracking-wide">Smart Insights</h3>
            </div>
            <ul className="space-y-6">
              {overview.recyclingRate > 50 && (
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-[#34D399] shrink-0" />
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    The city's recycling rate stands at an impressive <strong className="text-white">{overview.recyclingRate.toFixed(1)}%</strong>, indicating strong participation.
                  </p>
                </li>
              )}
              {overview.totalWasteCollected > 0 && (
                <li className="flex items-start gap-3">
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-[#34D399] shrink-0" />
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    A total of <strong className="text-white">{overview.totalWasteCollected.toLocaleString()} kg</strong> of waste has been successfully diverted from landfills.
                  </p>
                </li>
              )}
              <li className="flex items-start gap-3">
                <div className="w-2 h-2 mt-1.5 rounded-full bg-[#34D399] shrink-0" />
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Platform adoption continues with <strong className="text-white">{overview.totalHouseholds.toLocaleString()}</strong> households actively participating in structured waste disposal.
                </p>
              </li>
            </ul>
          </div>
        </Card>

        <div className="lg:col-span-2 flex flex-col h-full">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#0F172A]">Platform Averages</h2>
            <p className="text-xs font-medium text-[#64748B] bg-white px-3 py-1 rounded-full border border-[#E2E8F0]">Updated daily</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
            <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm flex items-center gap-6 group hover:shadow-md transition-shadow h-full">
              <div className="w-16 h-16 rounded-2xl bg-[#F0FDF4] flex items-center justify-center shrink-0 border border-[#166534]/20 group-hover:scale-105 transition-transform">
                <Star size={28} className="text-[#059669]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#475569] uppercase tracking-wider mb-1">Household Rating</p>
                <div className="flex items-end gap-2">
                  <p className="text-4xl font-bold text-[#0F172A] leading-none">{overview.averageHouseholdRating.toFixed(1)}</p>
                  <p className="text-lg font-medium text-[#64748B] mb-0.5">/ 5.0</p>
                </div>
                <p className="text-xs text-[#64748B] mt-2">Verified household accounts</p>
              </div>
            </Card>

            <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm flex items-center gap-6 group hover:shadow-md transition-shadow h-full">
              <div className="w-16 h-16 rounded-2xl bg-[#F0F9FF] flex items-center justify-center shrink-0 border border-[#2563EB]/20 group-hover:scale-105 transition-transform">
                <Award size={28} className="text-[#2563EB]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#475569] uppercase tracking-wider mb-1">Collector Rating</p>
                <div className="flex items-end gap-2">
                  <p className="text-4xl font-bold text-[#0F172A] leading-none">{overview.averageCollectorRating.toFixed(1)}</p>
                  <p className="text-lg font-medium text-[#64748B] mb-0.5">/ 5.0</p>
                </div>
                <p className="text-xs text-[#64748B] mt-2">Based on post-pickup feedback</p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
