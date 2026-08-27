"use client";

import * as React from "react";
import Link from "next/link";
import { getOverview, getOverviewTrends, type AdminOverview, type AdminOverviewTrends } from "@/lib/api/admin";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { Route, Clock, CheckCircle2, UserCheck, ScanSearch, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  Line,
  LineChart,
} from "recharts";

function StatCard({
  title,
  value,
  icon,
  href,
  tone = "neutral",
}: {
  title: string;
  value: number;
  icon: LucideIcon;
  href: string;
  tone?: "neutral" | "amber" | "success";
}) {
  const toneClasses = {
    neutral: "text-neutral-900",
    amber: "text-amber-600",
    success: "text-success-600",
  }[tone];

  return (
    <Link href={href} className="block focus:outline-none focus-visible:shadow-focus rounded-2xl">
      <Card className="p-6 h-full hover:border-role-admin-500 hover:shadow-md transition-all cursor-pointer">
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-body-sm font-semibold text-neutral-500 uppercase tracking-wider">{title}</h3>
          <Icon icon={icon} size="sm" className="text-neutral-300" />
        </div>
        <p className={`text-h2 font-bold ${toneClasses}`}>{value}</p>
      </Card>
    </Link>
  );
}

const EMPTY_TRENDS: AdminOverviewTrends = { pickupsCompleted: [], complaintsFiled: [] };

function mergeTrends(trends: AdminOverviewTrends) {
  const byDate = new Map<string, { date: string; pickups: number; complaints: number }>();
  for (const p of trends.pickupsCompleted) {
    byDate.set(p.date, { date: p.date, pickups: p.count, complaints: byDate.get(p.date)?.complaints ?? 0 });
  }
  for (const c of trends.complaintsFiled) {
    const existing = byDate.get(c.date);
    byDate.set(c.date, { date: c.date, pickups: existing?.pickups ?? 0, complaints: c.count });
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export default function AdminOverviewPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminOverview");

  const [overview, setOverview] = React.useState<AdminOverview | null>(null);
  const [trends, setTrends] = React.useState<AdminOverviewTrends>(EMPTY_TRENDS);
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isAuthLoading || !user || user.role !== "ADMIN") return;

    const loadData = () => {
      Promise.all([getOverview(), getOverviewTrends()])
        .then(([overviewRes, trendsRes]) => {
          setOverview(overviewRes);
          setTrends(trendsRes);
          setError(null);
        })
        .catch((err: any) => setError(err.message || t("errors.loadFailed")))
        .finally(() => setIsDataLoading(false));
    };

    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [isAuthLoading, user, t]);

  if (isAuthLoading || isDataLoading || !user || user.role !== "ADMIN") {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  const chartData = mergeTrends(trends);

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />

      {error && <ErrorBanner title={t("actionFailed")} className="mb-8">{error}</ErrorBanner>}

      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-10">
          <StatCard title={t("stats.activeRoutes")} value={overview.activeRoutes} icon={Route} href="/admin/waste-analysis" />
          <StatCard title={t("stats.pendingPickups")} value={overview.pendingPickups} icon={Clock} href="/admin/waste-analysis" tone="amber" />
          <StatCard title={t("stats.completedToday")} value={overview.completedPickupsToday} icon={CheckCircle2} href="/admin/waste-analysis" tone="success" />
          <StatCard title={t("stats.pendingCollectors")} value={overview.pendingCollectors} icon={UserCheck} href="/admin/collectors" tone="amber" />
          <StatCard title={t("stats.pendingWasteReviews")} value={overview.pendingWasteAnalysisReviews} icon={ScanSearch} href="/admin/waste-analysis" tone="amber" />
        </div>
      )}

      <Card className="p-0 bg-white shadow-sm border border-neutral-100 rounded-2xl overflow-hidden">
        <div className="p-4 md:p-6 border-b border-neutral-100">
          <h2 className="text-h4 text-neutral-900">{t("trends.title")}</h2>
          <p className="text-body-sm text-neutral-500">{t("trends.subtitle")}</p>
        </div>
        <div className="p-4 md:p-6 h-[320px]">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  tick={{ fontSize: 11, fill: "#64748B", fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  dy={8}
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748B", fontWeight: 500 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: "8px", border: "1px solid #E2E8F0", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)", fontSize: "12px" }}
                  labelFormatter={(val: any) => new Date(val).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line type="monotone" dataKey="pickups" name={t("trends.pickupsLabel")} stroke="#A855F7" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="complaints" name={t("trends.complaintsLabel")} stroke="#C6392F" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-neutral-400 text-body-sm">{t("trends.empty")}</div>
          )}
        </div>
      </Card>
    </PageContainer>
  );
}
