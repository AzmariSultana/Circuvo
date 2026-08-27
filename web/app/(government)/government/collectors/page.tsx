"use client";

import { useEffect, useState } from "react";
import { getGovernmentCollectors, type GovernmentCollectorData } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { Truck, Search, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function GovernmentCollectorsPage() {
  const [collectors, setCollectors] = useState<GovernmentCollectorData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    getGovernmentCollectors()
      .then(data => setCollectors(data.collectors))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const filteredCollectors = collectors.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.assignedArea.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -m-4 md:-m-6 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/government" className="text-[#64748B] hover:text-[#0F172A] transition-colors">
              <ArrowLeft size={16} />
            </Link>
            <h1 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <Truck size={20} className="text-[#2563EB]" />
              Collectors Directory
            </h1>
          </div>
          <p className="text-[11px] font-medium text-[#64748B] mt-1 md:ml-6">Comprehensive oversight of all registered collection personnel</p>
        </div>
        <div className="relative w-full md:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input 
            type="text" 
            placeholder="Search name, ID or area..." 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full text-[12px] pl-8 pr-3 py-2 border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]"
          />
        </div>
      </div>

      {/* Main Content */}
      <Card className="bg-white rounded-md border border-[#E2E8F0] shadow-sm overflow-hidden flex-1 p-0">
        {isLoading ? (
          <div className="h-64 flex flex-col items-center justify-center space-y-2">
            <div className="w-6 h-6 border-2 border-[#CBD5E1] border-t-[#0F172A] rounded-full animate-spin" />
            <p className="text-[#64748B] text-[11px] font-bold uppercase tracking-widest">Loading Records...</p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Collector</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Contact</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Assigned Area</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Pickups</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Collected</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Stock</th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-right">Handovers<br/><span className="text-[9px] font-normal lowercase">(Pending/Accepted)</span></th>
                  <th className="p-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredCollectors.length > 0 ? (
                  filteredCollectors.map(collector => (
                    <tr key={collector.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="p-3">
                        <div className="text-[13px] font-bold text-[#0F172A]">{collector.name}</div>
                        <div className="text-[10px] text-[#64748B] font-mono mt-0.5">ID: {collector.id}</div>
                      </td>
                      <td className="p-3">
                        <div className="text-[12px] text-[#334155]">{collector.email}</div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">{collector.phone}</div>
                      </td>
                      <td className="p-3">
                        <span className="text-[12px] font-medium text-[#334155] bg-[#F1F5F9] px-2 py-1 rounded-sm border border-[#E2E8F0] inline-block max-w-[150px] truncate" title={collector.assignedArea}>
                          {collector.assignedArea}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <span className="text-[13px] font-bold text-[#0F172A]">{collector.totalCompletedPickups}</span>
                      </td>
                      <td className="p-3 text-right">
                        <span className="text-[13px] font-bold text-[#166534]">{collector.totalWasteCollected.toFixed(1)} kg</span>
                      </td>
                      <td className="p-3 text-right">
                        <span className="text-[13px] font-bold text-[#EA580C]">{collector.currentStock.toFixed(1)} kg</span>
                      </td>
                      <td className="p-3 text-right">
                        <span className="text-[12px] font-bold text-[#475569]">
                          <span className="text-[#DC2626]" title="Pending">{collector.pendingHandovers}</span> / <span className="text-[#059669]" title="Accepted">{collector.acceptedHandovers}</span>
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                          collector.status === 'Active' 
                            ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]' 
                            : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                        }`}>
                          {collector.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[#64748B] text-[13px]">
                      No collectors found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
