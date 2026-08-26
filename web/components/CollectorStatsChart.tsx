"use client";

import * as React from "react";
import { Card } from "@/components/Card";
import { getMyStats, type CollectorCategoryStat, type CollectorDailyStat } from "@/lib/api/users";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { format } from "date-fns";
import { useTranslations } from "next-intl";

// Premium, professional palette with forest greens, elegant teals, soft blues, and warm ambers
const COLORS = ["#047857", "#0f766e", "#0369a1", "#4338ca", "#b45309", "#be123c", "#1d4ed8", "#15803d", "#0e7490"];

export function CollectorStatsChart() {
  const t = useTranslations("collectorStats");
  const [dailyStats, setDailyStats] = React.useState<CollectorDailyStat[]>([]);
  const [categoryStats, setCategoryStats] = React.useState<CollectorCategoryStat[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    getMyStats()
      .then((res) => {
        if (!cancelled) {
          setDailyStats(res.dailyStats);
          setCategoryStats(res.categoryStats);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
        <Card className="h-80 flex items-center justify-center bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl animate-pulse">
          <p className="text-body-sm text-neutral-400">{t("loadingCharts")}</p>
        </Card>
        <Card className="h-80 flex items-center justify-center bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl animate-pulse">
          <p className="text-body-sm text-neutral-400">{t("loadingCharts")}</p>
        </Card>
      </div>
    );
  }

  const hasCategoryData = categoryStats.some((c) => c.weight > 0);

  return (
    <>
      {/* 7-Day Collection Bar Chart */}
      <Card className="p-7 flex flex-col h-[400px] bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl md:col-span-2 lg:col-span-1">
        <h3 className="text-h4 text-neutral-900 mb-6 font-heading tracking-tight">{t("wasteCollectedTitle")}</h3>
        <div className="flex-1 w-full h-full min-h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dailyStats}
              margin={{ top: 5, right: 10, left: -20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
              <XAxis 
                dataKey="date" 
                tickFormatter={(dateStr) => format(new Date(dateStr), "EEE")}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a3a3a3", fontSize: 12, fontWeight: 500 }}
                dy={10}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a3a3a3", fontSize: 12, fontWeight: 500 }}
                tickFormatter={(value) => `${value}kg`}
              />
              <Tooltip 
                cursor={{ fill: "#fafafa" }}
                contentStyle={{ borderRadius: "12px", border: "1px solid #e5e5e5", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.05)" }}
                labelFormatter={(label) => format(new Date(label as string), "MMM d, yyyy")}
                formatter={(value: any) => [`${Number(value || 0).toFixed(1)} kg`, t("collected")]}
              />
              <Bar 
                dataKey="weight" 
                fill="url(#colorUv)" 
                radius={[6, 6, 0, 0]}
                barSize={32}
              />
              <defs>
                <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#047857" stopOpacity={0.9}/>
                  <stop offset="95%" stopColor="#047857" stopOpacity={0.2}/>
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Category Bar Chart */}
      <Card className="p-7 flex flex-col h-[400px] bg-white border-0 ring-1 ring-neutral-200/60 shadow-sm rounded-2xl md:col-span-2 lg:col-span-1">
        <h3 className="text-h4 text-neutral-900 mb-6 font-heading tracking-tight">{t("wasteByCategoryTitle")}</h3>
        <div className="flex-1 w-full h-full min-h-[250px]">
          {hasCategoryData ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryStats}
                margin={{ top: 5, right: 10, left: -20, bottom: 60 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
                <XAxis 
                  dataKey="category" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a3a3a3", fontSize: 11, angle: -45, textAnchor: 'end', fontWeight: 500 }}
                  dy={15}
                  dx={-5}
                  interval={0}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a3a3a3", fontSize: 12, fontWeight: 500 }}
                  tickFormatter={(value) => `${value}kg`}
                />
                <Tooltip 
                  cursor={{ fill: "#fafafa" }}
                  contentStyle={{ borderRadius: "12px", border: "1px solid #e5e5e5", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.05)" }}
                  formatter={(value: any) => [`${Number(value || 0).toFixed(1)} kg`, t("totalWeight")]}
                />
                <Bar 
                  dataKey="weight" 
                  radius={[6, 6, 0, 0]}
                  maxBarSize={60}
                >
                  {categoryStats.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center pb-8">
              <p className="text-body text-neutral-400 font-medium">{t("noCategoriesYet")}</p>
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
