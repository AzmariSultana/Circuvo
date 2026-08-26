"use client";

import { useEffect, useState } from "react";
import { 
  getGovernmentOverview, 
  getGovernmentTrends, 
  getGovernmentInsights,
  getGovernmentCategories,
  type GovernmentOverview, 
  type WasteTrend,
  type WasteCategoryCount
} from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { 
  Users, Truck, CheckCircle, Percent, Scale, TrendingUp, 
  Star, Award, Clock, XCircle, Activity, Info, BarChart3, Timer,
  CalendarDays, PieChart as PieChartIcon
} from "lucide-react";
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

function StatCard({ title, value, icon: Icon, trend, color = "blue", description }: { title: string; value: string | number; icon: any; trend?: string; color?: "blue" | "green" | "emerald" | "red" | "orange" | "slate", description?: string }) {
  const colorMap = {
    blue: { bg: "bg-[#EFF6FF]", text: "text-[#2563EB]", border: "border-[#2563EB]", icon: "text-[#2563EB]" },
    green: { bg: "bg-[#F0FDF4]", text: "text-[#166534]", border: "border-[#166534]", icon: "text-[#166534]" },
    emerald: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", border: "border-[#059669]", icon: "text-[#059669]" },
    red: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#DC2626]", icon: "text-[#DC2626]" },
    orange: { bg: "bg-[#FFF7ED]", text: "text-[#EA580C]", border: "border-[#EA580C]", icon: "text-[#EA580C]" },
    slate: { bg: "bg-[#F8FAFC]", text: "text-[#475569]", border: "border-[#475569]", icon: "text-[#475569]" },
  };

  const colors = colorMap[color] || colorMap.blue;

  return (
    <Card className={`p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 ${colors.border} hover:shadow-md transition-shadow relative`}>
      <div className="flex justify-between items-start mb-2">
        <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">{title}</p>
        <div className={`p-1.5 rounded-md ${colors.bg}`}>
          <Icon size={14} className={colors.icon} />
        </div>
      </div>
      <div className="flex items-end gap-1.5 mb-1.5">
        <h3 className="text-xl font-bold text-[#0F172A] leading-none">{value}</h3>
        {trend && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${colors.bg} ${colors.text}`}>
            {trend}
          </span>
        )}
      </div>
      {description && (
        <p className="text-[10px] text-[#94A3B8] leading-tight mt-auto border-t border-[#F1F5F9] pt-2">
          {description}
        </p>
      )}
    </Card>
  );
}

function AverageCard({ title, value, unit, icon: Icon, desc }: { title: string, value: string, unit: string, icon: any, desc: string }) {
  return (
    <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#475569] hover:shadow-md transition-shadow relative">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 rounded bg-[#F8FAFC] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
          <Icon size={14} className="text-[#475569]" />
        </div>
        <p className="text-[11px] font-bold text-[#475569] uppercase tracking-wide">{title}</p>
      </div>
      <div className="flex items-baseline gap-1 mb-1">
        <p className="text-xl font-bold text-[#0F172A]">{value}</p>
        {unit && <p className="text-[10px] font-bold text-[#64748B]">{unit}</p>}
      </div>
      <p className="text-[10px] text-[#94A3B8] pt-2 border-t border-[#F1F5F9] mt-auto">{desc}</p>
    </Card>
  )
}



export default function GovernmentDashboard() {
  const [overview, setOverview] = useState<GovernmentOverview | null>(null);
  const [trends, setTrends] = useState<WasteTrend[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [categories, setCategories] = useState<WasteCategoryCount[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getGovernmentOverview(), 
      getGovernmentTrends(),
      getGovernmentInsights(),
      getGovernmentCategories()
    ])
      .then(([overviewData, trendsData, insightsData, categoriesData]) => {
        setOverview(overviewData);
        setTrends(trendsData.trends);
        const validInsights = insightsData.insights.filter(i => i && !i.includes("Data collection is ongoing"));
        setInsights(validInsights);
        setCategories(categoriesData.categories);
      })
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-2 bg-[#F1F5F9]">
        <div className="w-6 h-6 border-2 border-[#CBD5E1] border-t-[#0F172A] rounded-full animate-spin" />
        <p className="text-[#64748B] text-[11px] font-bold uppercase tracking-widest">Loading Platform...</p>
      </div>
    );
  }

  if (!overview) return null;

  const averageCollectionWeight = overview.completedPickups > 0 
    ? (overview.totalWasteCollected / overview.completedPickups) 
    : 0;

  const totalCatWeight = categories.reduce((sum, c) => sum + c.totalWeight, 0);
  
  const topCategory = categories.length > 0 
    ? [...categories].sort((a, b) => b.totalWeight - a.totalWeight)[0] 
    : null;

  return (
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F1F5F9] -m-6 md:-m-8 p-4 md:p-6 min-h-[calc(100vh-4rem)] font-sans">
      
      {/* Header */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Municipal Analytics Command Center</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">Enterprise operations and performance tracking</p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#475569] bg-[#F8FAFC] px-3 py-1.5 rounded-md border border-[#E2E8F0]">
          <CalendarDays size={14} />
          Last 30 Days
        </div>
      </div>

      {/* Top: Compact KPI Grid */}
      <section>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-4">
          <StatCard 
            title="Registered Households" 
            value={overview.totalHouseholds.toLocaleString()} 
            icon={Users} 
            trend={`${overview.activeHouseholds} Participating`}
            color="blue"
            description="Households with verified recycling activity"
          />
          <StatCard 
            title="Collectors" 
            value={overview.totalCollectors.toLocaleString()} 
            icon={Truck} 
            color="slate"
            description="Active personnel"
          />
          <StatCard 
            title="Waste (kg)" 
            value={overview.completedPickups > 0 ? overview.totalWasteCollected.toLocaleString() : "N/A"} 
            icon={Scale} 
            color="emerald"
            description="Verified recovery"
          />
          <StatCard 
            title="Completed" 
            value={overview.completedPickups.toLocaleString()} 
            icon={CheckCircle} 
            color="emerald"
            description="Successful pickups"
          />
          <StatCard 
            title="Completion %" 
            value={overview.totalPickups > 0 ? `${overview.pickupCompletionRate.toFixed(1)}%` : "N/A"} 
            icon={Percent} 
            color="emerald"
            description="Completed vs Requested"
          />
          <StatCard 
            title="Pending" 
            value={overview.totalPendingPickups.toLocaleString()} 
            icon={Clock} 
            color="orange"
            description="Awaiting assignment"
          />
          <StatCard 
            title="Cancelled" 
            value={overview.totalCancelledPickups.toLocaleString()} 
            icon={XCircle} 
            color="red"
            description="Aborted operations"
          />
          <StatCard 
            title="Participating (30d)" 
            value={overview.activeUsers.toLocaleString()} 
            icon={Activity} 
            trend={overview.newUsersLast7Days > 0 ? `+${overview.newUsersLast7Days} new` : undefined}
            color="blue"
            description="30-day recycling participation"
          />
        </div>
      </section>

      {/* Middle: Collection Trends & Smart Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Collection Trends */}
        <Card className="p-0 lg:p-0 bg-white shadow-sm border border-[#E2E8F0] rounded-md lg:col-span-2 flex flex-col h-[280px]">
          <div className="p-3 border-b border-[#E2E8F0] flex justify-between items-center bg-[#F8FAFC]">
            <h3 className="text-[12px] font-bold text-[#0F172A] uppercase tracking-wide">Daily Collection Volume</h3>
            <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded border border-[#E2E8F0] shadow-sm">
              <span className="w-2 h-2 rounded-full bg-[#166534]" />
              <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider">Completed Pickups</span>
            </div>
          </div>
          <div className="flex-1 w-full p-4 pt-5">
            {trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#166534" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#166534" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis 
                    dataKey="date" 
                    tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    tick={{ fontSize: 10, fill: '#64748B', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis 
                    tick={{ fontSize: 10, fill: '#64748B', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                    dx={-8}
                  />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '6px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px', padding: '8px' }}
                    labelFormatter={(val: any) => new Date(val).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    labelStyle={{ fontWeight: 'bold', color: '#0F172A', marginBottom: '4px' }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#166534" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400 text-[11px] font-medium">
                No trend data available.
              </div>
            )}
          </div>
        </Card>

        {/* Smart Insights */}
        <Card className="p-0 lg:p-0 bg-white border border-[#E2E8F0] shadow-sm rounded-md flex flex-col h-[280px]">
          <div className="p-3 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
            <h3 className="text-[12px] font-bold text-[#0F172A] uppercase tracking-wide">Automated Insights</h3>
            <Activity className="text-[#059669]" size={14} />
          </div>
          <div className="p-3 flex-1 flex flex-col gap-3 overflow-y-auto bg-white">
            {insights.length > 0 ? (
              insights.map((insight, idx) => (
                <div key={idx} className="flex items-start gap-2.5 p-3 rounded-md border border-[#F1F5F9] bg-[#F8FAFC]">
                  <div className="mt-0.5 shrink-0 bg-[#ECFDF5] p-1 rounded-full border border-[#A7F3D0]">
                    <Info size={12} className="text-[#059669]" />
                  </div>
                  <p className="text-[11px] text-[#334155] leading-relaxed font-medium">
                    {insight.split(/(\d+(?:\.\d+)?%|\d+ kg)/).map((part, i) => 
                      part.match(/(\d+(?:\.\d+)?%|\d+ kg)/) 
                        ? <strong key={i} className="text-[#0F172A] bg-white border border-[#E2E8F0] px-1 py-0.5 rounded">{part}</strong> 
                        : part
                    )}
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center p-4 flex-1 flex flex-col items-center justify-center">
                <p className="text-[11px] font-medium text-[#94A3B8]">Insufficient data to generate automated insights.</p>
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Bottom: Averages & Material Insights */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <AverageCard 
            title="Pickups / Home"
            value={overview.completedPickups > 0 && overview.totalHouseholds > 0 ? overview.averagePickupsPerHousehold.toFixed(1) : "N/A"}
            unit={overview.completedPickups > 0 && overview.totalHouseholds > 0 ? "avg" : ""}
            icon={CheckCircle}
            desc="Completed pickups per home"
          />
          <AverageCard 
            title="Collector Rating"
            value={overview.averageCollectorRating > 0 ? overview.averageCollectorRating.toFixed(1) : "N/A"}
            unit={overview.averageCollectorRating > 0 ? "/ 5.0" : ""}
            icon={Award}
            desc="Average post-pickup feedback"
          />
          <AverageCard 
            title="Avg. Weight"
            value={overview.completedPickups > 0 ? averageCollectionWeight.toFixed(1) : "N/A"}
            unit={overview.completedPickups > 0 ? "kg" : ""}
            icon={Scale}
            desc="Mean weight per completion"
          />
          <AverageCard 
            title="Completion Time"
            value={overview.completedPickups > 0 ? overview.averageCompletionHours.toFixed(1) : "N/A"}
            unit={overview.completedPickups > 0 ? "hrs" : ""}
            icon={Timer}
            desc="Request to collection time"
          />
          
          {topCategory && totalCatWeight > 0 && (
            <Card className="p-4 bg-white shadow-sm flex flex-col h-full rounded-md border-t-4 border-[#166534] hover:shadow-md transition-shadow relative">
              <div className="flex justify-between items-start mb-4">
                <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Top Material</p>
                <div className="p-1.5 rounded-md bg-[#F0FDF4]">
                  <PieChartIcon size={14} className="text-[#166534]" />
                </div>
              </div>
              <div className="mt-auto">
                <h3 className="text-xl font-bold text-[#0F172A] uppercase tracking-wide">{topCategory.category}</h3>
                <div className="flex items-end gap-1.5 mt-1">
                  <span className="text-[14px] font-bold text-[#166534]">{topCategory.totalWeight.toFixed(1)} kg</span>
                  <span className="text-[11px] font-medium text-[#64748B] mb-0.5">({((topCategory.totalWeight / totalCatWeight) * 100).toFixed(1)}% of total)</span>
                </div>
              </div>
            </Card>
          )}
        </div>
      </section>
      
    </div>
  );
}
