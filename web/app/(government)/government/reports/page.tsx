"use client";

import { useEffect, useState } from "react";
import { 
  getGovernmentOverview, 
  getGovernmentSustainability,
  getGovernmentReports,
  type GovernmentOverview,
  type SustainabilityMetrics,
  type GovernmentReports
} from "@/lib/api/government";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/Button";
import { FileText, FileSpreadsheet, Download } from "lucide-react";

const ReportMetricRow = ({ label, value, highlightColor = 'gray', desc }: { label: string, value: string | number, highlightColor?: 'green' | 'blue' | 'gray', desc?: string }) => {
  const valueColor = highlightColor === 'green' ? 'text-[#059669]' : 
                     highlightColor === 'blue' ? 'text-[#2563EB]' : 
                     'text-[#0F172A]';
                     
  return (
    <div className="flex justify-between items-center py-3 border-b border-[#F1F5F9] last:border-0 hover:bg-[#F8FAFC] transition-colors -mx-4 px-4">
      <div className="flex flex-col">
        <span className="text-[14px] font-medium text-[#475569]">{label}</span>
        {desc && <span className="text-[11px] text-[#94A3B8] mt-0.5">{desc}</span>}
      </div>
      <span className={`text-[16px] md:text-[18px] font-semibold ${valueColor}`}>{value}</span>
    </div>
  );
};

export default function GovernmentReportsPage() {
  const [overview, setOverview] = useState<GovernmentOverview | null>(null);
  const [metrics, setMetrics] = useState<SustainabilityMetrics | null>(null);
  const [reports, setReports] = useState<GovernmentReports | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getGovernmentOverview(),
      getGovernmentSustainability(),
      getGovernmentReports()
    ])
      .then(([overviewData, metricsData, reportsData]) => {
        setOverview(overviewData);
        setMetrics(metricsData);
        setReports(reportsData);
      })
      .catch(() => {})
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

  if (!overview || !metrics || !reports) return null;

  const handleDownloadCSV = () => {
    const headers = ["Category", "Metric", "Value"];
    const rows = [
      ["Network Size", "Total Households", overview.totalHouseholds],
      ["Network Size", "Participating Households", overview.activeHouseholds],
      ...(overview.showCollectorDetails ? [["Network Size", "Total Collectors", overview.totalCollectors ?? 0]] : []),
      ["Network Size", "New Users (7d)", overview.newUsersLast7Days],
      ["Operations", "Total Pickups Processed", overview.totalPickups],
      ["Operations", "Completed Pickups", overview.completedPickups],
      ["Operations", "Pending Requests", overview.totalPendingPickups],
      ["Operations", "Cancelled Requests", overview.totalCancelledPickups],
      ["Operations", "Average Completion (Hours)", overview.completedPickups > 0 ? overview.averageCompletionHours.toFixed(1) : "N/A"],
      ["Operations", "Total Waste Recovered (kg)", overview.completedPickups > 0 ? overview.totalWasteCollected : "N/A"],
      ["Operations", "Avg. Pickups per Household", overview.completedPickups > 0 && overview.totalHouseholds > 0 ? overview.averagePickupsPerHousehold.toFixed(1) : "N/A"],
      ["Operations", "Pickup Completion Rate (%)", overview.totalPickups > 0 ? overview.pickupCompletionRate.toFixed(2) : "N/A"],
      ...(overview.showCollectorDetails
        ? [["Quality & Safety", "Average Collector Rating", (overview.averageCollectorRating ?? 0) > 0 ? overview.averageCollectorRating!.toFixed(2) : "N/A"]]
        : []),
      ["Sustainability", "Verified Recycling Activities", metrics.verifiedRecyclingActivities],
      ["Sustainability", "Green Points Issued", overview.totalGreenPointsIssued],
      ["Monthly Snapshot", "Monthly Completed Pickups", reports.monthly.completedPickups],
      ["Monthly Snapshot", "Monthly Waste (kg)", reports.monthly.totalWasteCollectedKg],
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

  const calculatedCompletionRate = overview.totalPickups > 0 
    ? `${((overview.completedPickups / overview.totalPickups) * 100).toFixed(1)}%` 
    : "Insufficient data for calculation";

  return (
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -m-4 md:-m-6 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-white p-5 rounded-md border border-[#E2E8F0] shadow-sm print:hidden">
        <div>
          <h1 className="text-[28px] md:text-[32px] font-bold text-[#0F172A] leading-tight">Analytics Reports</h1>
          <p className="text-[14px] md:text-[15px] text-[#64748B] mt-1">Generate and export system-wide operational reports.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={handlePrintPDF} className="bg-[#166534] hover:bg-[#14532D] text-white flex items-center gap-2 border-none px-5 py-2.5 rounded-md shadow-sm font-medium transition-colors h-10">
            <FileText size={16} />
            <span className="text-[13px] md:text-[14px]">Generate PDF</span>
          </Button>
          <Button onClick={handleDownloadCSV} variant="secondary" className="flex items-center gap-2 border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] bg-white px-5 py-2.5 rounded-md shadow-sm font-medium transition-colors h-10">
            <Download size={16} />
            <span className="text-[13px] md:text-[14px]">Export CSV</span>
          </Button>
        </div>
      </div>
      
      {/* Print-only Header */}
      <div className="hidden print:block mb-8 border-b-2 border-[#0F172A] pb-4">
        <h1 className="text-3xl font-bold text-[#0F172A]">Circuvo Official Analytics Report</h1>
        <p className="text-sm text-[#475569] mt-2">Generated on: {new Date().toLocaleDateString()}</p>
        <p className="text-sm text-[#475569]">Confidential - For internal government use only.</p>
      </div>

      {/* Report Information Section */}
      <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm rounded-md overflow-hidden print:border-none print:shadow-none print:rounded-none">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
          <div className="p-4 lg:p-5 bg-[#F8FAFC]">
            <p className="text-[12px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Report Period</p>
            <p className="text-[15px] font-bold text-[#0F172A]">Last 30 Days</p>
          </div>
          <div className="p-4 lg:p-5 bg-[#F8FAFC]">
            <p className="text-[12px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Generated Date</p>
            <p className="text-[15px] font-bold text-[#0F172A]">{new Date().toLocaleDateString()}</p>
          </div>
          <div className="p-4 lg:p-5 bg-[#F8FAFC]">
            <p className="text-[12px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Report Type</p>
            <p className="text-[15px] font-bold text-[#0F172A]">Municipal Waste Management Analytics</p>
          </div>
          <div className="p-4 lg:p-5 bg-[#F8FAFC]">
            <p className="text-[12px] font-bold text-[#64748B] uppercase tracking-wider mb-2">Data Source</p>
            <p className="text-[15px] font-bold text-[#0F172A]">Circuvo Analytics Database</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Network Overview */}
        <Card className="p-4 bg-white border border-[#E2E8F0] shadow-sm rounded-md overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
          <div className="border-b border-[#F1F5F9] pb-3 mb-1">
            <h2 className="text-[18px] md:text-[19px] font-semibold text-[#0F172A]">Network Overview</h2>
          </div>
          <div className="flex flex-col">
            <ReportMetricRow label="Registered Households" value={overview.totalHouseholds.toLocaleString()} />
            <ReportMetricRow label="Participating Households" value={overview.activeHouseholds.toLocaleString()} highlightColor="blue" desc="Households with verified recycling activity" />
            <ReportMetricRow label="Pickup Requests" value={overview.recentPickupRequests.toLocaleString()} />
            {overview.showCollectorDetails && (
              <ReportMetricRow label="Registered Collectors" value={(overview.totalCollectors ?? 0).toLocaleString()} />
            )}
          </div>
        </Card>

        {/* Operations Summary */}
        <Card className="p-4 bg-white border border-[#E2E8F0] shadow-sm rounded-md overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
          <div className="border-b border-[#F1F5F9] pb-3 mb-1">
            <h2 className="text-[18px] md:text-[19px] font-semibold text-[#0F172A]">Operations Summary</h2>
          </div>
          <div className="flex flex-col">
            <ReportMetricRow label="Total Pickup Requests" value={overview.totalPickups.toLocaleString()} />
            <ReportMetricRow label="Completed Pickups" value={overview.completedPickups.toLocaleString()} highlightColor="blue" />
            <ReportMetricRow label="Pending Requests" value={overview.totalPendingPickups.toLocaleString()} />
            <ReportMetricRow label="Cancelled Requests" value={overview.totalCancelledPickups.toLocaleString()} />
            <ReportMetricRow label="Average Completion Time" value={overview.completedPickups > 0 ? `${overview.averageCompletionHours.toFixed(1)} hrs` : "No data available"} />
          </div>
        </Card>

        {/* Sustainability Performance */}
        <Card className="p-4 bg-white border border-[#E2E8F0] shadow-sm rounded-md overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
          <div className="border-b border-[#F1F5F9] pb-3 mb-1">
            <h2 className="text-[18px] md:text-[19px] font-semibold text-[#0F172A]">Sustainability Performance</h2>
          </div>
          <div className="flex flex-col">
            <ReportMetricRow label="Total Waste Recovered" value={overview.completedPickups > 0 ? `${overview.totalWasteCollected.toLocaleString()} kg` : "No data available"} highlightColor="green" />
            <ReportMetricRow label="Verified Recycling Activities" value={metrics.verifiedRecyclingActivities.toLocaleString()} highlightColor="green" />
            <ReportMetricRow label="Green Points Issued" value={overview.totalGreenPointsIssued.toLocaleString()} highlightColor="green" />
          </div>
        </Card>

        {/* Quality Metrics */}
        <Card className="p-4 bg-white border border-[#E2E8F0] shadow-sm rounded-md overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
          <div className="border-b border-[#F1F5F9] pb-3 mb-1">
            <h2 className="text-[18px] md:text-[19px] font-semibold text-[#0F172A]">Quality Metrics</h2>
          </div>
          <div className="flex flex-col">
            <ReportMetricRow label="Pickup Completion Rate" value={calculatedCompletionRate} highlightColor="blue" desc="Completed Requests ÷ Total Requests" />
            {overview.showCollectorDetails && (
              <ReportMetricRow label="Average Collector Rating" value={(overview.averageCollectorRating ?? 0) > 0 ? `${overview.averageCollectorRating!.toFixed(2)} / 5.0` : "No data available"} />
            )}
          </div>
        </Card>

      </div>
      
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
