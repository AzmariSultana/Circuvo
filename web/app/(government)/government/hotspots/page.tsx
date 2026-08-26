"use client";

import { useEffect, useState } from "react";
import { getGovernmentHotspots, type WasteHotspot } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from "recharts";
import { MapPin } from "lucide-react";

export default function GovernmentHotspots() {
  const [hotspots, setHotspots] = useState<WasteHotspot[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getGovernmentHotspots()
      .then(data => setHotspots(data.hotspots))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#E2E8F0] border-t-[#2563EB] rounded-full animate-spin" />
        <p className="text-[#475569] text-sm font-medium">Analyzing Hotspots...</p>
      </div>
    );
  }

  const maxCount = hotspots.length > 0 ? Math.max(...hotspots.map(h => h.count)) : 1;

  return (
    <div className="space-y-8 animate-slide-up bg-[#F8FAFC] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Waste Collection Hotspots"
        subtitle="Identifying high-density collection areas across the municipality."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm flex flex-col h-[500px]">
          <h3 className="text-lg font-bold text-[#0F172A] mb-6">Top Collection Zones</h3>
          
          <div className="flex-1 w-full relative">
            {hotspots.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hotspots} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f5f5f5" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} />
                  <YAxis 
                    dataKey="area" 
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 11, fill: '#555', fontWeight: 500 }}
                    width={100}
                  />
                  <RechartsTooltip 
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={24}>
                    {hotspots.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#2563EB' : '#60A5FA'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-neutral-400">
                No hotspot data available.
              </div>
            )}
          </div>
        </Card>

        <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm overflow-hidden flex flex-col h-[500px]">
          <div className="p-6 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h3 className="text-lg font-bold text-[#0F172A]">Ranked Zones</h3>
            <p className="text-sm text-[#475569] mt-1">Areas with the highest volume of pickup requests.</p>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {hotspots.length > 0 ? (
              hotspots.map((h, i) => (
                <div key={h.area} className="flex items-center gap-4 p-3 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#60A5FA] hover:shadow-sm transition-all group">
                  <div className="w-8 h-8 rounded-full bg-[#F8FAFC] flex items-center justify-center text-[#2563EB] font-bold text-xs shrink-0 group-hover:bg-[#E2E8F0] transition-colors">
                    #{i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">{h.area}</p>
                    <div className="flex items-center gap-1 mt-1 text-xs text-[#475569]">
                      <MapPin size={12} />
                      <span>{h.count} requests</span>
                    </div>
                  </div>
                  <div className="w-24 shrink-0">
                    <div className="h-2 w-full bg-[#F8FAFC] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[#059669] rounded-full"
                        style={{ width: `${(h.count / maxCount) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full flex items-center justify-center text-neutral-400 text-sm">
                No data available
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
