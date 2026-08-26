"use client";

import { useEffect, useState } from "react";
import { getGovernmentOverview, type GovernmentOverview } from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/Button";
import { FileText, Download, FileSpreadsheet } from "lucide-react";

export default function GovernmentReports() {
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
        <p className="text-[#475569] text-sm font-medium">Compiling Report Data...</p>
      </div>
    );
  }

  if (!overview) return null;

  const handleDownloadCSV = () => {
    const headers = ["Metric", "Value"];
    const rows = [
      ["Total Households", overview.totalHouseholds],
      ["Total Collectors", overview.totalCollectors],
      ["Completed Pickups", overview.completedPickups],
      ["Total Waste Collected (kg)", overview.totalWasteCollected],
      ["Recycling Rate (%)", overview.recyclingRate.toFixed(2)],
      ["Average Household Rating", overview.averageHouseholdRating.toFixed(2)],
      ["Average Collector Rating", overview.averageCollectorRating.toFixed(2)],
    ];
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Circuvo_Analytics_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <div className="space-y-8 animate-slide-up bg-[#F1F5F9] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)] print:m-0 print:space-y-4 print:bg-white print:rounded-none">
      <div className="print:hidden">
        <PageHeader
          title="Analytics Reports"
          subtitle="Generate and export system-wide operational reports."
        />
      </div>
      
      {/* Print-only Header */}
      <div className="hidden print:block mb-8 border-b-2 border-[#0F172A] pb-4">
        <h1 className="text-3xl font-bold text-[#0F172A]">Circuvo Official Analytics Report</h1>
        <p className="text-sm text-[#475569] mt-2">Generated on: {new Date().toLocaleDateString()}</p>
        <p className="text-sm text-[#475569]">Confidential - For internal government use only.</p>
      </div>

      <div className="flex items-center gap-4 mb-8 print:hidden">
        <Button onClick={handlePrintPDF} variant="primary" className="bg-[#166534] hover:bg-[#14532D] flex items-center gap-2">
          <FileText size={18} />
          Export to PDF
        </Button>
        <Button onClick={handleDownloadCSV} variant="secondary" className="flex items-center gap-2">
          <FileSpreadsheet size={18} />
          Export to CSV
        </Button>
      </div>

      <Card className="p-8 bg-white border border-[#E2E8F0] shadow-sm print:shadow-none print:border-none print:p-0">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] flex items-center justify-center text-[#166534] print:hidden">
            <FileText size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#0F172A]">Platform Performance Summary</h3>
            <p className="text-sm text-[#475569]">Current operational metrics and averages.</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] text-[#475569] font-semibold border-b border-[#E2E8F0]">
              <tr>
                <th className="px-6 py-4">Metric Category</th>
                <th className="px-6 py-4">Data Point</th>
                <th className="px-6 py-4 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              <tr className="hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Network Size</td>
                <td className="px-6 py-4 text-[#475569]">Registered Households</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.totalHouseholds.toLocaleString()}</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A] border-b border-[#E2E8F0]">Network Size</td>
                <td className="px-6 py-4 text-[#475569]">Active Collectors</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.totalCollectors.toLocaleString()}</td>
              </tr>
              <tr className="bg-[#F8FAFC]/50 hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Operations</td>
                <td className="px-6 py-4 text-[#475569]">Total Pickups Processed</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.totalPickups.toLocaleString()}</td>
              </tr>
              <tr className="bg-[#F8FAFC]/50 hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Operations</td>
                <td className="px-6 py-4 text-[#475569]">Completed Pickups</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.completedPickups.toLocaleString()}</td>
              </tr>
              <tr className="bg-[#F8FAFC]/50 hover:bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Operations</td>
                <td className="px-6 py-4 text-[#475569]">Total Waste Recovered</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.totalWasteCollected.toLocaleString()} kg</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Quality & Safety</td>
                <td className="px-6 py-4 text-[#475569]">Average Household Rating</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.averageHouseholdRating.toFixed(2)} / 5</td>
              </tr>
              <tr className="hover:bg-[#F8FAFC]">
                <td className="px-6 py-4 font-medium text-[#0F172A]">Quality & Safety</td>
                <td className="px-6 py-4 text-[#475569]">Average Collector Rating</td>
                <td className="px-6 py-4 text-right font-semibold text-[#0F172A]">{overview.averageCollectorRating.toFixed(2)} / 5</td>
              </tr>
              <tr className="bg-[#0F172A] text-white">
                <td className="px-6 py-4 font-bold" colSpan={2}>Overall System Efficiency (Recycling Rate)</td>
                <td className="px-6 py-4 text-right font-bold text-[#34D399]">{overview.recyclingRate.toFixed(2)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      
      <style jsx global>{`
        @media print {
          body { background: white !important; }
          nav, aside, header { display: none !important; }
          main { padding: 0 !important; margin: 0 !important; }
        }
      `}</style>
    </div>
  );
}
