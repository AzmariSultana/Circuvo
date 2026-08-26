"use client";

import { useEffect, useState } from "react";
import { getGovernmentCategories, type WasteCategoryCount } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from "recharts";

const COLORS = ['#166534', '#059669', '#2563EB', '#0F172A', '#34D399', '#475569', '#60A5FA'];

export default function GovernmentCategories() {
  const [categories, setCategories] = useState<WasteCategoryCount[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getGovernmentCategories()
      .then(data => setCategories(data.categories))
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

  const total = categories.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="space-y-8 animate-slide-up bg-[#F0FDF4] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Waste Categories"
        subtitle="Breakdown of collected waste items by material type."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 bg-white border border-[#E2E8F0] shadow-sm">
          <h3 className="text-lg font-bold text-[#0F172A] mb-6">Material Distribution</h3>
          
          <div className="h-[400px] w-full">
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
                    dataKey="count"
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
                    formatter={(value: any) => [`${value} items`, 'Count']}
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
          <div className="p-6 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h3 className="text-lg font-bold text-[#0F172A]">Category Statistics</h3>
            <p className="text-sm text-[#475569] mt-1">Detailed breakdown by count.</p>
          </div>
          
          <div className="flex-1 overflow-y-auto p-2">
            {categories.length > 0 ? (
              <table className="w-full text-sm text-left">
                <tbody>
                  {categories.map((c, i) => (
                    <tr key={c.category} className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-4 py-3 font-medium text-[#0F172A] flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        {c.category}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0F172A]">
                        {c.count.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-[#475569]">
                        {total > 0 ? ((c.count / total) * 100).toFixed(1) : 0}%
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
