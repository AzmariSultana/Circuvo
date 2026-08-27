"use client";

import { useEffect, useState } from "react";
import { getGovernmentCategories, type WasteCategoryCount } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from "recharts";
import { Scale, Hash } from "lucide-react";

const COLORS = ['#166534', '#059669', '#2563EB', '#0F172A', '#34D399', '#475569', '#60A5FA'];

export default function GovernmentCategories() {
  const [categories, setCategories] = useState<WasteCategoryCount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"weight" | "count">("weight");

  useEffect(() => {
    getGovernmentCategories()
      .then(data => setCategories(data.categories))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#E2E8F0] border-t-[#166534] rounded-full animate-spin" />
        <p className="text-[#475569] text-sm font-medium">Loading Category Data...</p>
      </div>
    );
  }

  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);
  const totalWeight = categories.reduce((sum, c) => sum + c.totalWeight, 0);

  return (
    <div className="space-y-4 animate-slide-up bg-[#F1F5F9] -m-4 md:-m-6 p-4 md:p-5 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Waste Categories"
        subtitle="Breakdown of collected waste items by material type and weight."
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="p-4 xl:col-span-2 bg-white border border-[#E2E8F0] shadow-sm flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-[#0F172A]">Material Distribution</h3>
            <div className="flex bg-[#F1F5F9] rounded-lg p-1">
              <button
                onClick={() => setViewMode("weight")}
                className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  viewMode === "weight" ? "bg-white text-[#166534] shadow-sm" : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Scale size={16} /> By Weight
              </button>
              <button
                onClick={() => setViewMode("count")}
                className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  viewMode === "count" ? "bg-white text-[#2563EB] shadow-sm" : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Hash size={16} /> By Count
              </button>
            </div>
          </div>
          
          <div className="flex-1 min-h-[400px] w-full">
            {categories.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={150}
                    innerRadius={80}
                    fill="#8884d8"
                    dataKey={viewMode === "weight" ? "totalWeight" : "count"}
                    nameKey="category"
                    paddingAngle={2}
                    label={({ cx, cy, midAngle, innerRadius, outerRadius, percent, index }: any) => {
                      const RADIAN = Math.PI / 180;
                      if (midAngle === undefined || percent === undefined) return null;
                      const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      
                      if (percent < 0.05) return null;
                      
                      return (
                        <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" className="text-xs font-bold">
                          {`${(percent * 100).toFixed(0)}%`}
                        </text>
                      );
                    }}
                  >
                    {categories.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: any) => [
                      viewMode === "weight" ? `${Number(value).toFixed(1)} kg` : `${value} items`, 
                      viewMode === "weight" ? 'Weight' : 'Count'
                    ]}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400">
                No category data available.
              </div>
            )}
          </div>
        </Card>

        <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h3 className="text-lg font-bold text-[#0F172A]">Category Statistics</h3>
            <p className="text-sm text-[#475569] mt-1">Detailed breakdown by count and weight.</p>
          </div>
          
          <div className="flex-1 overflow-auto p-2 w-full">
            {categories.length > 0 ? (
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[#64748B] uppercase bg-white border-b border-[#F1F5F9]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Category</th>
                    <th className="px-4 py-2 font-medium text-right">Items</th>
                    <th className="px-4 py-2 font-medium text-right">Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c, i) => (
                    <tr key={c.category} className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-4 py-3 font-medium text-[#0F172A] flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="truncate">{c.category}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold text-[#0F172A]">{c.count.toLocaleString()}</span>
                        <br />
                        <span className="text-xs text-[#64748B]">
                          {totalCount > 0 ? ((c.count / totalCount) * 100).toFixed(1) : 0}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold text-[#0F172A]">{c.totalWeight.toFixed(1)} kg</span>
                        <br />
                        <span className="text-xs text-[#64748B]">
                          {totalWeight > 0 ? ((c.totalWeight / totalWeight) * 100).toFixed(1) : 0}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-center text-neutral-400 text-sm">No data available</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
