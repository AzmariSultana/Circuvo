"use client";

import { getGovReportExports, logGovReportExport } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  FileText,
  Info,
  RefreshCw,
  Settings,
  ShieldOff,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentReports,
  type AnalyticsRange,
  type GovernmentReportResponse,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];

function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function ReportMetricRow({
  label,
  value,
  highlightColor = "default",
}: {
  label: string;
  value: string;
  highlightColor?: "green" | "blue" | "default";
}) {
  const colorClass =
    highlightColor === "green"
      ? "text-success-700"
      : highlightColor === "blue"
        ? "text-info-700"
        : "text-neutral-900";

  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-neutral-100 last:border-0">
      <span className="text-body-sm font-medium text-neutral-700">{label}</span>
      <span className={cn("font-data tabular-nums text-body font-bold shrink-0", colorClass)}>
        {value}
      </span>
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="h-[96px] rounded-2xl border border-neutral-200 bg-white p-5" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white p-5" />
        <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white p-5" />
      </div>
    </div>
  );
}

function GovernmentReportsContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government/reports";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentReports");
  const tWaste = useTranslations("wasteCategories");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [historyKey, setHistoryKey] = React.useState(0);
  const rawRange = searchParams.get("range");
  const range: AnalyticsRange = RANGES.includes(rawRange as AnalyticsRange)
    ? (rawRange as AnalyticsRange)
    : "month";

  const [report, setReport] = React.useState<GovernmentReportResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const requestCounterRef = React.useRef(0);

  const updateRange = (nextRange: AnalyticsRange) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("range", nextRange);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const loadData = React.useCallback(
    async (opts?: { silent?: boolean }) => {
      const requestId = ++requestCounterRef.current;
      if (!opts?.silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setIsDisabled(false);
      setError(null);

      try {
        const res = await getGovernmentReports(range);
        if (requestId !== requestCounterRef.current) return;
        setReport(res);
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) return;
        if (err instanceof AuthApiError && err.code === "REPORTS_SHARING_DISABLED") {
          setIsDisabled(true);
          setReport(null);
        } else {
          setError(resolveApiError(err, tErrors, tFields, t("loadError")));
        }
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [range, t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadData({ silent: Boolean(report) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );
  const nf2 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [intlLocale],
  );
  const formatDate = React.useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      }).format(new Date(iso)),
    [intlLocale],
  );

  const formatCategory = (cat: string) => (isWasteCategory(cat) ? tWaste(`${cat}.label`) : cat);

  const omittedLabels = React.useMemo(() => {
    if (!report) return [];
    const list: string[] = [];
    if (!report.permissions.showOverviewSummary) list.push(t("omitted.overview"));
    if (!report.permissions.showWasteAnalysisReport) list.push(t("omitted.waste"));
    if (!report.permissions.showHotspotsAndTrends) list.push(t("omitted.hotspots"));
    if (!report.permissions.showCollectorDetails) list.push(t("omitted.collectors"));
    if (!report.permissions.showHandovers) list.push(t("omitted.handovers"));
    return list;
  }, [report, t]);

  const handleDownloadCSV = () => {
    if (!report) return;
    const rows: (string | number)[][] = [
      [t("csv.headers.section"), t("csv.headers.metric"), t("csv.headers.value")],
      [t("csv.sections.meta"), t("csv.metrics.city"), report.meta.city],
      [t("csv.sections.meta"), t("csv.metrics.range"), t(`ranges.${report.meta.range}` as Parameters<typeof t>[0])],
      [t("csv.sections.meta"), t("csv.metrics.generatedAt"), formatDate(report.meta.generatedAt)],
    ];

    if (report.participation) {
      rows.push(
        [t("csv.sections.network"), t("csv.metrics.participatingHouseholds"), report.participation.participatingHouseholds],
        [t("csv.sections.network"), t("csv.metrics.registeredHouseholds"), report.participation.registeredCityHouseholds],
        [t("csv.sections.network"), t("csv.metrics.avgPickupsPerHousehold"), report.participation.avgPickupsPerHousehold],
      );
    }
    if (report.operations) {
      rows.push(
        [t("csv.sections.operations"), t("csv.metrics.totalPickupsRequested"), report.operations.totalPickupsRequested],
        [t("csv.sections.operations"), t("csv.metrics.completedPickups"), report.operations.completedPickups],
        [t("csv.sections.operations"), t("csv.metrics.inFlightPickups"), report.operations.inFlightPickups],
        [t("csv.sections.operations"), t("csv.metrics.cancelledPickups"), report.operations.cancelledPickups],
        [t("csv.sections.operations"), t("csv.metrics.completionRate"), report.operations.completionRatePercent],
        [
          t("csv.sections.operations"),
          t("csv.metrics.avgCompletionHours"),
          report.operations.avgCompletionHours ?? t("noData"),
        ],
      );
    }
    if (report.thisMonth && report.allTime) {
      rows.push(
        [t("csv.sections.periodComparison"), t("csv.metrics.thisMonthCompleted"), report.thisMonth.completedPickups],
        [t("csv.sections.periodComparison"), t("csv.metrics.thisMonthHouseholds"), report.thisMonth.participatingHouseholds],
        ...(report.thisMonth.totalWasteRecoveredKg !== undefined
          ? [[t("csv.sections.periodComparison"), t("csv.metrics.thisMonthWasteKg"), report.thisMonth.totalWasteRecoveredKg]]
          : []),
        ...(report.thisMonth.acceptedHandoversKg !== undefined
          ? [[t("csv.sections.periodComparison"), t("csv.metrics.thisMonthHandoversKg"), report.thisMonth.acceptedHandoversKg]]
          : []),
        [t("csv.sections.periodComparison"), t("csv.metrics.allTimeCompleted"), report.allTime.completedPickups],
        [t("csv.sections.periodComparison"), t("csv.metrics.allTimeHouseholds"), report.allTime.participatingHouseholds],
        ...(report.allTime.totalWasteRecoveredKg !== undefined
          ? [[t("csv.sections.periodComparison"), t("csv.metrics.allTimeWasteKg"), report.allTime.totalWasteRecoveredKg]]
          : []),
        ...(report.allTime.acceptedHandoversKg !== undefined
          ? [[t("csv.sections.periodComparison"), t("csv.metrics.allTimeHandoversKg"), report.allTime.acceptedHandoversKg]]
          : []),
      );
    }
    if (report.recovery) {
      rows.push(
        [t("csv.sections.recovery"), t("csv.metrics.totalWasteKg"), report.recovery.totalWasteRecoveredKg],
        [t("csv.sections.recovery"), t("csv.metrics.avgWeightPerPickupKg"), report.recovery.avgWeightPerPickupKg],
        [t("csv.sections.recovery"), t("csv.metrics.landfillDivertedKg"), report.recovery.landfillDivertedKg],
      );
    }
    if (report.collectors) {
      rows.push(
        [t("csv.sections.collectors"), t("csv.metrics.approvedCollectors"), report.collectors.approvedCollectors],
        [
          t("csv.sections.collectors"),
          t("csv.metrics.avgCollectorRating"),
          report.collectors.avgCollectorRating !== null ? report.collectors.avgCollectorRating.toFixed(2) : t("noData"),
        ],
        [t("csv.sections.collectors"), t("csv.metrics.collectorStockOnHandKg"), report.collectors.collectorStockOnHandKg],
      );
    }
    if (report.handovers) {
      rows.push(
        [t("csv.sections.handovers"), t("csv.metrics.pendingHandoversCount"), report.handovers.pendingHandoversCount],
        [t("csv.sections.handovers"), t("csv.metrics.pendingHandoversKg"), report.handovers.pendingHandoversKg],
        [t("csv.sections.handovers"), t("csv.metrics.acceptedHandoversCount"), report.handovers.acceptedHandoversCount],
        [t("csv.sections.handovers"), t("csv.metrics.acceptedHandoversKg"), report.handovers.acceptedHandoversKg],
        [t("csv.sections.handovers"), t("csv.metrics.rejectedHandoversCount"), report.handovers.rejectedHandoversCount],
      );
    }
    if (report.categories) {
      for (const c of report.categories) {
        rows.push([
          t("csv.sections.categories"),
          formatCategory(c.category),
          `${c.totalWeightKg.toFixed(1)} kg (${c.itemCount} items, ${c.sharePercent.toFixed(1)}%)`,
        ]);
      }
    }
    if (report.hotspots) {
      for (const h of report.hotspots) {
        rows.push([
          t("csv.sections.hotspots"),
          h.area,
          `${h.totalRequests} requests (${h.completionRatePercent.toFixed(1)}%${
            h.recoveredKg !== null ? `, ${h.recoveredKg.toFixed(1)} kg` : ""
          })`,
        ]);
      }
    }

    const csvText = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([`\uFEFF${csvText}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Circuvo_Municipal_Report_${report.meta.city}_${report.meta.range}_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    void logGovReportExport({ format: "CSV", range }).then(() => setHistoryKey((k) => k + 1)).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      {/* Screen Header + Actions */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 print:hidden">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-2">
              <FileText className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
              {L("অফিসিয়াল অডিট রিপোর্ট", "Official Municipal & Environmental Audit Exports")}
            </span>
            <h1 className="text-h2 font-extrabold text-neutral-900">{t("title")}</h1>
            <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void loadData({ silent: true })}
              disabled={isLoading || isRefreshing}
              className="min-h-[48px] bg-white gap-2"
            >
              <RefreshCw className={cn("h-4 w-4", (isLoading || isRefreshing) && "animate-spin")} aria-hidden="true" />
              <span>{t("actions.refresh")}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={handleDownloadCSV}
              disabled={!report || isDisabled}
              className="min-h-[48px] bg-white gap-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t("actions.exportCsv")}</span>
            </Button>
            <Button
              onClick={() => {
                void logGovReportExport({ format: "PDF", range }).then(() => setHistoryKey((k) => k + 1)).catch(() => undefined);
                window.print();
              }}
              disabled={!report || isDisabled}
              className="min-h-[48px] gap-2"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{t("actions.generatePdf")}</span>
            </Button>
          </div>
        </div>

        {!isDisabled && (
          <div className="inline-flex flex-wrap w-fit rounded-xl border border-neutral-200 bg-neutral-50 p-1" role="group" aria-label={t("ranges.label")}>
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={range === item}
                onClick={() => updateRange(item)}
                className={cn(
                  "min-h-[40px] rounded-lg px-3 text-caption font-semibold transition-colors",
                  range === item ? "bg-primary-700 text-white shadow-sm" : "text-neutral-700 hover:bg-white",
                )}
              >
                {t(`ranges.${item}` as Parameters<typeof t>[0])}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Print-only Briefing Header */}
      {report && (
        <div className="hidden print:block border-b-2 border-neutral-900 pb-4 mb-6">
          <h1 className="text-h2 font-bold text-neutral-900">{t("print.title")}</h1>
          <p className="text-body-sm text-neutral-700 mt-1">
            {t("print.generatedOn", { date: formatDate(report.meta.generatedAt) })} · {report.meta.city} ·{" "}
            {t(`ranges.${report.meta.range}` as Parameters<typeof t>[0])}
          </p>
          <p className="text-caption text-neutral-600 mt-1">{t("print.confidential")}</p>
        </div>
      )}

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[48px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !report && !isDisabled ? (
        <ReportsSkeleton />
      ) : isDisabled ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 shadow-sm flex flex-col items-center text-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <ShieldOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-h4 font-bold text-neutral-900">{t("disabledTitle")}</h2>
          <p className="text-body-sm text-neutral-600 max-w-md">{t("disabledDescription")}</p>
          <Link
            href="/government/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50 mt-2"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{t("settingsLink")}</span>
          </Link>
        </div>
      ) : report ? (
        <div className="space-y-6">
          {/* Metadata Banner */}
          <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200">
              <div className="p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                  {t("meta.periodLabel")}
                </p>
                <p className="text-body-sm font-bold text-neutral-900 mt-1">
                  {t(`ranges.${report.meta.range}` as Parameters<typeof t>[0])}
                </p>
              </div>
              <div className="p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                  {t("meta.generatedDateLabel")}
                </p>
                <p className="text-body-sm font-bold text-neutral-900 mt-1">
                  {formatDate(report.meta.generatedAt)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                  {t("meta.jurisdictionLabel")}
                </p>
                <p className="text-body-sm font-bold text-neutral-900 mt-1">{report.meta.city}</p>
              </div>
              <div className="p-4">
                <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
                  {t("meta.dataSourceLabel")}
                </p>
                <p className="text-body-sm font-bold text-neutral-900 mt-1">{t("meta.dataSourceValue")}</p>
              </div>
            </div>
          </div>

          {/* Admin Sharing Notice when any section is omitted */}
          {omittedLabels.length > 0 && (
            <div className="rounded-2xl border border-info-500 bg-info-50 p-4 flex items-start gap-3 print:hidden">
              <Info className="h-5 w-5 text-info-700 shrink-0 mt-1" aria-hidden="true" />
              <div className="text-body-sm text-info-700">
                <p className="font-semibold">{t("omittedNotice.title")}</p>
                <p className="mt-1">
                  {t("omittedNotice.description", { sections: omittedLabels.join(", ") })}
                </p>
              </div>
            </div>
          )}

          {/* Participation & Operations */}
          {(report.participation || report.operations) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {report.participation && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <h2 className="text-h4 font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-2">
                    {t("sections.network.title")}
                  </h2>
                  <ReportMetricRow
                    label={t("sections.network.participatingHouseholds")}
                    value={nf.format(report.participation.participatingHouseholds)}
                    highlightColor="blue"
                  />
                  <ReportMetricRow
                    label={t("sections.network.registeredHouseholds")}
                    value={nf.format(report.participation.registeredCityHouseholds)}
                  />
                  <ReportMetricRow
                    label={t("sections.network.avgPickupsPerHousehold")}
                    value={nf1.format(report.participation.avgPickupsPerHousehold)}
                  />
                </div>
              )}

              {report.operations && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <h2 className="text-h4 font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-2">
                    {t("sections.operations.title")}
                  </h2>
                  <ReportMetricRow
                    label={t("sections.operations.totalPickups")}
                    value={nf.format(report.operations.totalPickupsRequested)}
                  />
                  <ReportMetricRow
                    label={t("sections.operations.completedPickups")}
                    value={nf.format(report.operations.completedPickups)}
                    highlightColor="green"
                  />
                  <ReportMetricRow
                    label={t("sections.operations.pendingRequests")}
                    value={nf.format(report.operations.inFlightPickups)}
                  />
                  <ReportMetricRow
                    label={t("sections.operations.cancelledRequests")}
                    value={nf.format(report.operations.cancelledPickups)}
                  />
                  <ReportMetricRow
                    label={t("sections.operations.completionRate")}
                    value={`${nf1.format(report.operations.completionRatePercent)}%`}
                    highlightColor="blue"
                  />
                  <ReportMetricRow
                    label={t("sections.operations.avgCompletionTime")}
                    value={
                      report.operations.avgCompletionHours !== null
                        ? t("units.hrsValue", { hours: nf1.format(report.operations.avgCompletionHours) })
                        : t("noData")
                    }
                  />
                </div>
              )}
            </div>
          )}

          {/* This Month vs All-Time */}
          {report.thisMonth && report.allTime && (
            <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
              <div className="border-b border-neutral-200 bg-neutral-50 p-4">
                <h2 className="text-h4 font-semibold text-neutral-900">{t("sections.comparison.title")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-body-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                      <th scope="col" className="px-5 py-3">{t("sections.comparison.metric")}</th>
                      <th scope="col" className="px-5 py-3 text-right">{t("sections.comparison.thisMonth")}</th>
                      <th scope="col" className="px-5 py-3 text-right">{t("sections.comparison.allTime")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    <tr>
                      <td className="px-5 py-3 font-medium text-neutral-800">{t("sections.comparison.completedPickups")}</td>
                      <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                        {nf.format(report.thisMonth.completedPickups)}
                      </td>
                      <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                        {nf.format(report.allTime.completedPickups)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3 font-medium text-neutral-800">{t("sections.comparison.participatingHouseholds")}</td>
                      <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                        {nf.format(report.thisMonth.participatingHouseholds)}
                      </td>
                      <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                        {nf.format(report.allTime.participatingHouseholds)}
                      </td>
                    </tr>
                    {report.thisMonth.totalWasteRecoveredKg !== undefined &&
                      report.allTime.totalWasteRecoveredKg !== undefined && (
                        <tr>
                          <td className="px-5 py-3 font-medium text-neutral-800">{t("sections.comparison.wasteKg")}</td>
                          <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-success-700">
                            {t("units.kgValue", { weight: nf1.format(report.thisMonth.totalWasteRecoveredKg) })}
                          </td>
                          <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-success-700">
                            {t("units.kgValue", { weight: nf1.format(report.allTime.totalWasteRecoveredKg) })}
                          </td>
                        </tr>
                      )}
                    {report.thisMonth.acceptedHandoversKg !== undefined &&
                      report.allTime.acceptedHandoversKg !== undefined && (
                        <tr>
                          <td className="px-5 py-3 font-medium text-neutral-800">{t("sections.comparison.handoversKg")}</td>
                          <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                            {t("units.kgValue", { weight: nf1.format(report.thisMonth.acceptedHandoversKg) })}
                          </td>
                          <td className="px-5 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                            {t("units.kgValue", { weight: nf1.format(report.allTime.acceptedHandoversKg) })}
                          </td>
                        </tr>
                      )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Recovery + Fleet + Handovers */}
          {(report.recovery || report.collectors || report.handovers) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {report.recovery && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <h2 className="text-h4 font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-2">
                    {t("sections.recovery.title")}
                  </h2>
                  <ReportMetricRow
                    label={t("sections.recovery.totalWasteRecovered")}
                    value={t("units.kgValue", { weight: nf1.format(report.recovery.totalWasteRecoveredKg) })}
                    highlightColor="green"
                  />
                  <ReportMetricRow
                    label={t("sections.recovery.avgWeightPerPickup")}
                    value={t("units.kgValue", { weight: nf1.format(report.recovery.avgWeightPerPickupKg) })}
                  />
                  <ReportMetricRow
                    label={t("sections.recovery.landfillDiverted")}
                    value={t("units.kgValue", { weight: nf1.format(report.recovery.landfillDivertedKg) })}
                  />
                </div>
              )}

              {report.collectors && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <h2 className="text-h4 font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-2">
                    {t("sections.collectors.title")}
                  </h2>
                  <ReportMetricRow
                    label={t("sections.collectors.approvedCollectors")}
                    value={nf.format(report.collectors.approvedCollectors)}
                  />
                  <ReportMetricRow
                    label={t("sections.collectors.avgRating")}
                    value={
                      report.collectors.avgCollectorRating !== null
                        ? t("units.ratingWithCount", {
                            rating: nf2.format(report.collectors.avgCollectorRating),
                            count: nf.format(report.collectors.collectorRatingCount),
                          })
                        : t("noData")
                    }
                    highlightColor="blue"
                  />
                  <ReportMetricRow
                    label={t("sections.collectors.stockOnHand")}
                    value={t("units.kgValue", { weight: nf1.format(report.collectors.collectorStockOnHandKg) })}
                  />
                </div>
              )}

              {report.handovers && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <h2 className="text-h4 font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-2">
                    {t("sections.handovers.title")}
                  </h2>
                  <ReportMetricRow
                    label={t("sections.handovers.pending")}
                    value={t("units.countAndKg", {
                      count: nf.format(report.handovers.pendingHandoversCount),
                      kg: nf1.format(report.handovers.pendingHandoversKg),
                    })}
                  />
                  <ReportMetricRow
                    label={t("sections.handovers.accepted")}
                    value={t("units.countAndKg", {
                      count: nf.format(report.handovers.acceptedHandoversCount),
                      kg: nf1.format(report.handovers.acceptedHandoversKg),
                    })}
                    highlightColor="green"
                  />
                  <ReportMetricRow
                    label={t("sections.handovers.rejected")}
                    value={nf.format(report.handovers.rejectedHandoversCount)}
                  />
                </div>
              )}
            </div>
          )}

          {/* Categories & Hotspots Tables */}
          {(report.categories || report.hotspots) && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {report.categories && (
                <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
                  <div className="border-b border-neutral-200 bg-neutral-50 p-4">
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("sections.categories.title")}</h2>
                  </div>
                  <div className="overflow-x-auto">
                    {report.categories.length > 0 ? (
                      <table className="w-full text-left border-collapse text-body-sm">
                        <thead>
                          <tr className="border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                            <th scope="col" className="px-4 py-3">{t("sections.categories.category")}</th>
                            <th scope="col" className="px-4 py-3 text-right">{t("sections.categories.items")}</th>
                            <th scope="col" className="px-4 py-3 text-right">{t("sections.categories.weight")}</th>
                            <th scope="col" className="px-4 py-3 text-right">{t("sections.categories.share")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {report.categories.map((cat) => (
                            <tr key={cat.category}>
                              <td className="px-4 py-3 font-medium text-neutral-900">
                                {formatCategory(cat.category)}
                              </td>
                              <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-700">
                                {nf.format(cat.itemCount)}
                              </td>
                              <td className="px-4 py-3 text-right font-data tabular-nums font-semibold text-neutral-900">
                                {t("units.kgValue", { weight: nf1.format(cat.totalWeightKg) })}
                              </td>
                              <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-700">
                                {nf1.format(cat.sharePercent)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="p-6 text-center text-body-sm text-neutral-600">{t("noData")}</div>
                    )}
                  </div>
                </div>
              )}

              {report.hotspots && (
                <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
                  <div className="border-b border-neutral-200 bg-neutral-50 p-4">
                    <h2 className="text-h4 font-semibold text-neutral-900">{t("sections.hotspots.title")}</h2>
                  </div>
                  <div className="overflow-x-auto">
                    {report.hotspots.length > 0 ? (
                      <table className="w-full text-left border-collapse text-body-sm">
                        <thead>
                          <tr className="border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                            <th scope="col" className="px-4 py-3">{t("sections.hotspots.area")}</th>
                            <th scope="col" className="px-4 py-3 text-right">{t("sections.hotspots.requests")}</th>
                            <th scope="col" className="px-4 py-3 text-right">{t("sections.hotspots.rate")}</th>
                            {report.hotspots.some((h) => h.recoveredKg !== null) && (
                              <th scope="col" className="px-4 py-3 text-right">{t("sections.hotspots.recovered")}</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {report.hotspots.map((hotspot) => (
                            <tr key={hotspot.area}>
                              <td className="px-4 py-3 font-medium text-neutral-900">{hotspot.area}</td>
                              <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-900">
                                {nf.format(hotspot.totalRequests)}
                              </td>
                              <td className="px-4 py-3 text-right font-data tabular-nums text-neutral-700">
                                {nf1.format(hotspot.completionRatePercent)}%
                              </td>
                              {report.hotspots?.some((h) => h.recoveredKg !== null) && (
                                <td className="px-4 py-3 text-right font-data tabular-nums font-semibold text-success-700">
                                  {hotspot.recoveredKg !== null
                                    ? t("units.kgValue", { weight: nf1.format(hotspot.recoveredKg) })
                                    : "-"}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="p-6 text-center text-body-sm text-neutral-600">{t("noData")}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 text-[14px] text-neutral-700 shadow-sm">
        <p className="font-semibold text-neutral-900">{L("তথ্যের সীমা", "Data coverage & limitations")}</p>
        <p className="mt-1">
          {L(
            "এই রিপোর্টে শুধু Circuvo-তে রেকর্ড হওয়া পিকআপ ও হস্তান্তর আছে — শহরের মোট বর্জ্য নয়। ওজন দাঁড়িপাল্লায় মাপা; ডিলারের কাছে বিক্রিকে রিসাইকেল হয়েছে বলে ধরা হয় না, আর কোনো কার্বন হিসাব দেওয়া হয় না। যেসব এলাকায় Circuvo নেই সেখানে তথ্য না থাকা মানে শূন্য রিসাইক্লিং নয়।",
            "Covers pickups and handovers recorded on Circuvo only — not total municipal waste. Weights are scale readings; sales to dealers are not counted as recycled, and no carbon figures are given. Areas without Circuvo data are not areas with zero recycling.",
          )}
        </p>
      </section>

      <ReportHistory refreshKey={historyKey} />
    </div>
  );
}

export default function GovernmentReportsPage() {
  const t = useTranslations("governmentReports");
  return (
    <React.Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      }
    >
      <GovernmentReportsContent />
    </React.Suspense>
  );
}

/** Who exported which report and when (every export is audit-logged). */
function ReportHistory({ refreshKey }: { refreshKey: number }) {
  const L = useL();
  const [rows, setRows] = React.useState<Awaited<ReturnType<typeof getGovReportExports>>["exports"] | null>(null);
  React.useEffect(() => {
    getGovReportExports()
      .then((r) => setRows(r.exports))
      .catch(() => setRows([]));
  }, [refreshKey]);
  const df = new Intl.DateTimeFormat(L("bn-BD", "en-BD"), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm print:hidden">
      <p className="mb-2 font-semibold text-neutral-900">{L("রিপোর্ট নামানোর ইতিহাস", "Report history")}</p>
      {!rows || rows.length === 0 ? (
        <p className="text-[14px] text-neutral-600">{L("এখনো কোনো রিপোর্ট নামানো হয়নি।", "No reports exported yet.")}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-[14px]">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-neutral-100 pb-1">
              <span>{r.format} · {r.range}</span>
              <span className="text-neutral-600">{r.exportedBy} · {df.format(new Date(r.createdAt))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

