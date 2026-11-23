"use client";

import { getGovReportExports, logGovReportExport } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Info, Printer, RefreshCw, Settings, ShieldOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentReports,
  type AnalyticsRange,
  type GovernmentReportResponse,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { useMaterialName } from "@/lib/materials";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";

const RANGES: AnalyticsRange[] = ["7d", "30d", "month", "all"];
const HOTSPOT_PREVIEW = 8;
const HISTORY_PREVIEW = 5;

function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function ReportMetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-neutral-100 py-2.5 last:border-0">
      <dt className="text-body-sm text-neutral-600">{label}</dt>
      <dd className="shrink-0 text-body-sm font-semibold tabular-nums text-neutral-900">{value}</dd>
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="h-[260px] rounded-3xl border border-[#DFECE5] bg-white" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[240px] rounded-3xl border border-[#DFECE5] bg-white" />
        <div className="h-[240px] rounded-3xl border border-[#DFECE5] bg-white" />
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
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [historyKey, setHistoryKey] = React.useState(0);
  const [showAllHotspots, setShowAllHotspots] = React.useState(false);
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

  // Families and sub-type keys alike (e.g. "PAPER_CARTON"), same as the dashboard.
  const formatCategory = useMaterialName();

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
      );
    }
    if (report.collectors) {
      rows.push(
        [t("csv.sections.collectors"), t("csv.metrics.approvedCollectors"), report.collectors.approvedCollectors],
        [
          t("csv.sections.collectors"),
          t("csv.metrics.avgCollectorRating"),
          report.collectors.avgCollectorRating !== null ? nf2.format(report.collectors.avgCollectorRating) : t("noData"),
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
          L(
            `${nf1.format(c.totalWeightKg)} কেজি (${nf.format(c.itemCount)}টি জিনিস, ${nf1.format(c.sharePercent)}%)`,
            `${c.totalWeightKg.toFixed(1)} kg (${c.itemCount} items, ${c.sharePercent.toFixed(1)}%)`,
          ),
        ]);
      }
    }
    if (report.hotspots) {
      for (const h of report.hotspots) {
        rows.push([
          t("csv.sections.hotspots"),
          h.area,
          L(
            `${nf.format(h.totalRequests)}টি অনুরোধ (${nf1.format(h.completionRatePercent)}%${h.recoveredKg !== null ? `, ${nf1.format(h.recoveredKg)} কেজি` : ""})`,
            `${h.totalRequests} requests (${h.completionRatePercent.toFixed(1)}%${h.recoveredKg !== null ? `, ${h.recoveredKg.toFixed(1)} kg` : ""})`,
          ),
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

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const pillGroup = "inline-flex max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1";
  const pillBtn = (active: boolean) =>
    cn(
      "min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3 text-caption font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
      active ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
    );
  const kg = (v: number) => t("units.kgValue", { weight: nf1.format(v) });
  const hotspotRows = report?.hotspots ?? [];
  // All rows are rendered; rows past the preview are hidden on screen only, so the printed PDF stays complete.
  const hiddenOnScreen = (i: number) => !showAllHotspots && i >= HOTSPOT_PREVIEW;

  return (
    <div className="space-y-6">
      <section className={cn(portalType.headerCard, "print:hidden")}>
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCSV}
              disabled={!report || isDisabled}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#C5E3D4] bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-[#F4FBF7] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
              {t("actions.exportCsv")}
            </button>
            <button
              type="button"
              onClick={() => {
                void logGovReportExport({ format: "PDF", range }).then(() => setHistoryKey((k) => k + 1)).catch(() => undefined);
                window.print();
              }}
              disabled={!report || isDisabled}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {t("actions.generatePdf")}
            </button>
          </div>
        </div>
        {!isDisabled && (
          <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
            <div className={pillGroup} role="group" aria-label={t("ranges.label")}>
              {RANGES.map((item) => (
                <button key={item} type="button" aria-pressed={range === item} onClick={() => updateRange(item)} className={pillBtn(range === item)}>
                  {t(`ranges.${item}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadData({ silent: true })}
              disabled={isLoading || isRefreshing}
              aria-label={t("actions.refresh")}
              title={t("actions.refresh")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", (isLoading || isRefreshing) && "animate-spin")} aria-hidden="true" />
            </button>
            {report && (
              <p className="text-caption text-neutral-500">
                {[report.meta.city, t("print.generatedOn", { date: formatDate(report.meta.generatedAt) }), t("meta.dataSourceValue")].join(" · ")}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Print-only heading */}
      {report && (
        <div className="mb-6 hidden border-b-2 border-neutral-900 pb-4 print:block">
          <h1 className="text-h2 font-bold text-neutral-900">{t("print.title")}</h1>
          <p className="mt-1 text-body-sm text-neutral-700">
            {t("print.generatedOn", { date: formatDate(report.meta.generatedAt) })} · {report.meta.city} · {t(`ranges.${report.meta.range}` as Parameters<typeof t>[0])}
          </p>
          <p className="mt-1 text-caption text-neutral-600">{t("print.confidential")}</p>
        </div>
      )}

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[40px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isLoading && !report && !isDisabled ? (
        <ReportsSkeleton />
      ) : isDisabled ? (
        <section className={cn(sectionCard, "flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
          <div className="flex items-start gap-3">
            <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden="true" />
            <div>
              <h2 className={portalType.sectionTitle}>{t("disabledTitle")}</h2>
              <p className={portalType.sectionIntro}>{t("disabledDescription")}</p>
            </div>
          </div>
          <Link href="/government/settings" className="inline-flex min-h-[36px] shrink-0 items-center gap-2 self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 sm:self-auto">
            <Settings className="h-4 w-4" aria-hidden="true" />
            {t("settingsLink")}
          </Link>
        </section>
      ) : report ? (
        <div className="space-y-6">
          {omittedLabels.length > 0 && (
            <p className="flex items-start gap-2 rounded-2xl bg-info-50 px-4 py-3 text-body-sm text-info-700 print:hidden">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">{t("omittedNotice.title")}</span> {t("omittedNotice.description", { sections: omittedLabels.join(", ") })}
              </span>
            </p>
          )}

          {/* Pickups and households */}
          {(report.participation || report.operations) && (
            <section className={sectionCard}>
              <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                <h2 className={portalType.sectionTitle}>{L("পিকআপ ও পরিবার", "Pickups and households")}</h2>
                <p className={portalType.sectionIntro}>{t(`ranges.${report.meta.range}` as Parameters<typeof t>[0])}</p>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-x-10 px-5 pb-3 sm:px-6 lg:grid-cols-2">
                {report.operations && (
                  <dl>
                    <ReportMetricRow label={t("sections.operations.totalPickups")} value={nf.format(report.operations.totalPickupsRequested)} />
                    <ReportMetricRow label={t("sections.operations.completedPickups")} value={nf.format(report.operations.completedPickups)} />
                    <ReportMetricRow label={t("sections.operations.pendingRequests")} value={nf.format(report.operations.inFlightPickups)} />
                    <ReportMetricRow label={t("sections.operations.cancelledRequests")} value={nf.format(report.operations.cancelledPickups)} />
                    <ReportMetricRow label={t("sections.operations.completionRate")} value={`${nf1.format(report.operations.completionRatePercent)}%`} />
                    <ReportMetricRow
                      label={t("sections.operations.avgCompletionTime")}
                      value={report.operations.avgCompletionHours !== null ? t("units.hrsValue", { hours: nf1.format(report.operations.avgCompletionHours) }) : t("noData")}
                    />
                  </dl>
                )}
                {report.participation && (
                  <dl>
                    <ReportMetricRow label={t("sections.network.participatingHouseholds")} value={nf.format(report.participation.participatingHouseholds)} />
                    <ReportMetricRow label={t("sections.network.registeredHouseholds")} value={nf.format(report.participation.registeredCityHouseholds)} />
                    <ReportMetricRow label={t("sections.network.avgPickupsPerHousehold")} value={nf1.format(report.participation.avgPickupsPerHousehold)} />
                    {report.recovery && (
                      <>
                        <ReportMetricRow label={t("sections.recovery.totalWasteRecovered")} value={kg(report.recovery.totalWasteRecoveredKg)} />
                        <ReportMetricRow label={t("sections.recovery.avgWeightPerPickup")} value={kg(report.recovery.avgWeightPerPickupKg)} />
                      </>
                    )}
                  </dl>
                )}
              </div>
            </section>
          )}

          {/* Collectors and handovers side by side, with this month vs all time */}
          {(report.collectors || report.handovers || (report.thisMonth && report.allTime)) && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {(report.collectors || report.handovers) && (
                <section className={sectionCard}>
                  <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                    <h2 className={portalType.sectionTitle}>{L("কালেক্টর ও হস্তান্তর", "Collectors and handovers")}</h2>
                    <p className={portalType.sectionIntro}>{L("এখনকার অবস্থা", "Current position")}</p>
                  </div>
                  <dl className="mt-2 px-5 pb-3 sm:px-6">
                    {report.collectors && (
                      <>
                        <ReportMetricRow label={t("sections.collectors.approvedCollectors")} value={nf.format(report.collectors.approvedCollectors)} />
                        <ReportMetricRow
                          label={t("sections.collectors.avgRating")}
                          value={
                            report.collectors.avgCollectorRating !== null
                              ? t("units.ratingWithCount", { rating: nf2.format(report.collectors.avgCollectorRating), count: nf.format(report.collectors.collectorRatingCount) })
                              : t("noData")
                          }
                        />
                        <ReportMetricRow label={t("sections.collectors.stockOnHand")} value={kg(report.collectors.collectorStockOnHandKg)} />
                      </>
                    )}
                    {report.handovers && (
                      <>
                        <ReportMetricRow label={t("sections.handovers.pending")} value={t("units.countAndKg", { count: nf.format(report.handovers.pendingHandoversCount), kg: nf1.format(report.handovers.pendingHandoversKg) })} />
                        <ReportMetricRow label={t("sections.handovers.accepted")} value={t("units.countAndKg", { count: nf.format(report.handovers.acceptedHandoversCount), kg: nf1.format(report.handovers.acceptedHandoversKg) })} />
                        <ReportMetricRow label={t("sections.handovers.rejected")} value={nf.format(report.handovers.rejectedHandoversCount)} />
                      </>
                    )}
                  </dl>
                </section>
              )}

              {report.thisMonth && report.allTime && (
                <section className={cn(sectionCard, "overflow-hidden")}>
                  <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                    <h2 className={portalType.sectionTitle}>{t("sections.comparison.title")}</h2>
                    <p className={portalType.sectionIntro}>{L("এই মাস বনাম শুরু থেকে", "This month against all time")}</p>
                  </div>
                  <table className="mt-3 w-full table-fixed text-body-sm">
                    <thead>
                      <tr className="border-y border-neutral-100 bg-neutral-50 text-left text-caption font-semibold text-neutral-500">
                        <th scope="col" className="w-1/2 px-5 py-2 sm:px-6">{t("sections.comparison.metric")}</th>
                        <th scope="col" className="px-3 py-2 text-right">{t("sections.comparison.thisMonth")}</th>
                        <th scope="col" className="px-5 py-2 text-right sm:px-6">{t("sections.comparison.allTime")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {[
                        { key: "pickups", label: t("sections.comparison.completedPickups"), a: nf.format(report.thisMonth.completedPickups), b: nf.format(report.allTime.completedPickups) },
                        { key: "homes", label: t("sections.comparison.participatingHouseholds"), a: nf.format(report.thisMonth.participatingHouseholds), b: nf.format(report.allTime.participatingHouseholds) },
                        ...(report.thisMonth.totalWasteRecoveredKg !== undefined && report.allTime.totalWasteRecoveredKg !== undefined
                          ? [{ key: "waste", label: t("sections.comparison.wasteKg"), a: kg(report.thisMonth.totalWasteRecoveredKg), b: kg(report.allTime.totalWasteRecoveredKg) }]
                          : []),
                        ...(report.thisMonth.acceptedHandoversKg !== undefined && report.allTime.acceptedHandoversKg !== undefined
                          ? [{ key: "handed", label: t("sections.comparison.handoversKg"), a: kg(report.thisMonth.acceptedHandoversKg), b: kg(report.allTime.acceptedHandoversKg) }]
                          : []),
                      ].map((r) => (
                        <tr key={r.key}>
                          <td className="px-5 py-2.5 text-neutral-700 sm:px-6">{r.label}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-neutral-900">{r.a}</td>
                          <td className="px-5 py-2.5 text-right tabular-nums text-neutral-600 sm:px-6">{r.b}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="h-2" />
                </section>
              )}
            </div>
          )}

          {/* Materials and areas */}
          {(report.categories || report.hotspots) && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {report.categories && (
                <section className={cn(sectionCard, "overflow-hidden")}>
                  <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                    <h2 className={portalType.sectionTitle}>{t("sections.categories.title")}</h2>
                  </div>
                  {report.categories.length > 0 ? (
                    <table className="mt-3 w-full table-fixed text-body-sm">
                      <thead>
                        <tr className="border-y border-neutral-100 bg-neutral-50 text-left text-caption font-semibold text-neutral-500">
                          <th scope="col" className="w-[44%] px-5 py-2 sm:px-6">{t("sections.categories.category")}</th>
                          <th scope="col" className="px-3 py-2 text-right">{t("sections.categories.items")}</th>
                          <th scope="col" className="px-3 py-2 text-right">{t("sections.categories.weight")}</th>
                          <th scope="col" className="px-5 py-2 text-right sm:px-6">{t("sections.categories.share")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {report.categories.map((cat) => (
                          <tr key={cat.category}>
                            <td className="truncate px-5 py-2.5 text-neutral-900 sm:px-6">{formatCategory(cat.category)}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-neutral-600">{nf.format(cat.itemCount)}</td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-neutral-900">{kg(cat.totalWeightKg)}</td>
                            <td className="px-5 py-2.5 text-right tabular-nums text-neutral-600 sm:px-6">{nf1.format(cat.sharePercent)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("এই সময়ে মাল অনুযায়ী কোনো হিসাব নেই।", "No material breakdown in this period.")}</p>
                  )}
                  <div className="h-2" />
                </section>
              )}

              {report.hotspots && (
                <section className={cn(sectionCard, "overflow-hidden")}>
                  <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                    <h2 className={portalType.sectionTitle}>{t("sections.hotspots.title")}</h2>
                  </div>
                  {hotspotRows.length > 0 ? (
                    <>
                      <table className="mt-3 w-full table-fixed text-body-sm">
                        <thead>
                          <tr className="border-y border-neutral-100 bg-neutral-50 text-left text-caption font-semibold text-neutral-500">
                            <th scope="col" className="w-[44%] px-5 py-2 sm:px-6">{t("sections.hotspots.area")}</th>
                            <th scope="col" className="px-3 py-2 text-right">{t("sections.hotspots.requests")}</th>
                            <th scope="col" className="px-3 py-2 text-right">{t("sections.hotspots.rate")}</th>
                            <th scope="col" className="px-5 py-2 text-right sm:px-6">{t("sections.hotspots.recovered")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {hotspotRows.map((h, i) => (
                            <tr key={h.area} className={hiddenOnScreen(i) ? "hidden print:table-row" : undefined}>
                              <td className="truncate px-5 py-2.5 text-neutral-900 sm:px-6">{h.area}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-neutral-900">{nf.format(h.totalRequests)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-neutral-600">{nf1.format(h.completionRatePercent)}%</td>
                              <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-neutral-900 sm:px-6">{h.recoveredKg !== null ? kg(h.recoveredKg) : "–"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {hotspotRows.length > HOTSPOT_PREVIEW ? (
                        <div className="flex justify-center border-t border-neutral-100 py-2 print:hidden">
                          <button
                            type="button"
                            onClick={() => setShowAllHotspots((v) => !v)}
                            className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
                          >
                            {showAllHotspots ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
                          </button>
                        </div>
                      ) : (
                        <div className="h-2" />
                      )}
                    </>
                  ) : (
                    <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("এই সময়ে কোনো এলাকার কাজ নেই।", "No area activity in this period.")}</p>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      ) : null}

      <ReportHistory refreshKey={historyKey} />

      <p className="px-1 text-caption leading-relaxed text-neutral-500">
        <span className="font-semibold text-neutral-700">{L("তথ্যের সীমা: ", "Data coverage: ")}</span>
        {L(
          "এই রিপোর্টে শুধু সার্কুভোতে রেকর্ড হওয়া পিকআপ ও হস্তান্তর আছে, শহরের মোট বর্জ্য নয়। ওজন দাঁড়িপাল্লায় মাপা; ডিলারের কাছে বিক্রিকে রিসাইকেল হয়েছে বলে ধরা হয় না, আর কোনো কার্বন হিসাব দেওয়া হয় না। যেসব এলাকায় সার্কুভো নেই সেখানে তথ্য না থাকা মানে শূন্য রিসাইক্লিং নয়।",
          "Covers pickups and handovers recorded on Circuvo only, not total municipal waste. Weights are scale readings; sales to dealers are not counted as recycled, and no carbon figures are given. Areas without Circuvo data are not areas with zero recycling.",
        )}
      </p>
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
  const t = useTranslations("governmentReports");
  const [rows, setRows] = React.useState<Awaited<ReturnType<typeof getGovReportExports>>["exports"] | null>(null);
  const [showAll, setShowAll] = React.useState(false);
  React.useEffect(() => {
    getGovReportExports()
      .then((r) => setRows(r.exports))
      .catch(() => setRows([]));
  }, [refreshKey]);
  const df = new Intl.DateTimeFormat(L("bn-BD", "en-BD"), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
  const rangeLabel = (r: string) => (RANGES.includes(r as AnalyticsRange) ? t(`ranges.${r}` as Parameters<typeof t>[0]) : r);
  const list = rows ?? [];
  const shown = showAll ? list : list.slice(0, HISTORY_PREVIEW);
  return (
    <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm print:hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className={portalType.sectionTitle}>{L("রিপোর্ট নামানোর ইতিহাস", "Report history")}</h2>
        <p className={portalType.sectionIntro}>{L("প্রতিটি ডাউনলোড ও প্রিন্ট রেকর্ড রাখা হয়", "Every download and print is logged")}</p>
      </div>
      {rows === null ? (
        <p className="px-5 pb-5 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : list.length === 0 ? (
        <p className="px-5 pb-5 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("এখনো কোনো রিপোর্ট নামানো হয়নি।", "No reports exported yet.")}</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
            {shown.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-body-sm sm:px-6">
                <span className="flex items-center gap-2">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-semibold text-neutral-600">{r.format}</span>
                  <span className="text-neutral-800">{rangeLabel(r.range)}</span>
                </span>
                <span className="text-caption text-neutral-500">
                  {r.exportedBy} · {df.format(new Date(r.createdAt))}
                </span>
              </li>
            ))}
          </ul>
          {list.length > HISTORY_PREVIEW ? (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {showAll ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
              </button>
            </div>
          ) : (
            <div className="h-2" />
          )}
        </>
      )}
    </section>
  );
}
