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
      .catch(() => {})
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
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F1F5F9] -m-4 md:-m-6 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      <div className="bg-white p-3 md:p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <h1 className="text-2xl md:text-[28px] font-bold text-[#0F172A] tracking-tight">Waste Collection Hotspots</h1>
        <p className="text-[14px] md:text-[15px] font-medium text-[#64748B] mt-1.5">Identifying high-density collection areas across the municipality.</p>
      </div>

      {hotspots.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Card className="p-4 bg-white border border-[#E2E8F0] shadow-sm flex flex-col h-[500px]">
            <h3 className="text-lg font-bold text-[#0F172A] mb-4">Top Collection Zones</h3>
            
            <div className="flex-1 w-full relative">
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
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#1E40AF' : '#60A5FA'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm overflow-hidden flex flex-col h-[500px]">
            <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h3 className="text-lg font-bold text-[#0F172A]">Ranked Zones</h3>
              <p className="text-sm text-[#475569] mt-1">Areas with the highest volume of pickup requests.</p>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {hotspots.map((h, i) => (
                <div key={h.area} className="flex items-center gap-4 p-3 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#60A5FA] hover:shadow-sm transition-all group">
                  <div className="w-8 h-8 rounded-full bg-[#F8FAFC] flex items-center justify-center text-[#1E40AF] font-bold text-xs shrink-0 group-hover:bg-[#E2E8F0] transition-colors">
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
                        className="h-full bg-[#166534] rounded-full"
                        style={{ width: `${(h.count / maxCount) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center flex-1 w-full max-w-4xl mx-auto py-8">
          <Card className="w-full p-8 md:p-10 bg-white border border-[#E2E8F0] shadow-sm rounded-xl">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              
              <div className="w-14 h-14 shrink-0 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shadow-sm">
                <MapPin size={28} className="text-[#475569]" />
              </div>
              
              <div className="flex-1 space-y-6">
                <div>
                  <h3 className="text-[20px] md:text-[22px] font-semibold text-[#0F172A]">Geographic Analytics Unavailable</h3>
                  <p className="mt-2 text-[#64748B] text-[14px] md:text-[15px] leading-relaxed max-w-2xl">
                    Waste hotspot analytics are currently unavailable because verified pickup location or area information has not yet been collected.
                  </p>
                </div>

                <div className="p-5 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                  <h4 className="text-[12px] font-bold text-[#475569] uppercase tracking-wider mb-4">
                    Future Capabilities
                  </h4>
                  <ul className="space-y-3 text-[14px] text-[#475569] font-medium">
                    <li className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]"></div>
                      Top Collection Zones
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]"></div>
                      Area-wise Waste Recovery
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]"></div>
                      Pickup Density Analysis
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]"></div>
                      Waste Category Distribution by Area
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]"></div>
                      Geographic Trend Visualization (when supported)
                    </li>
                  </ul>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <div className="px-3 py-1.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-md flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3B82F6] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2563EB]"></span>
                    </span>
                    <span className="text-[12px] font-semibold text-[#1E40AF]">
                      Status: Waiting for sufficient geographic data.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
