"use client";

import * as React from "react";
import {
  getWasteAnalysisReports,
  getWasteAnalysisSummary,
  updateWasteAnalysisReview,
  deleteWasteAnalysisReports,
  type WasteAnalysisReport,
  type WasteAnalysisSummary,
  type WasteAnalysisTopClassified,
} from "@/lib/api/admin";
import { publicEnv } from "@/lib/env";
import { Input } from "@/components/Input";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { Sparkles, ScanSearch, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

const UPLOAD_BASE_URL = publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "");

const EMPTY_SUMMARY: WasteAnalysisSummary = { byCategory: {}, byCondition: {}, byObjectType: {} };
const EMPTY_TOP_CLASSIFIED: WasteAnalysisTopClassified = {};

function formatLabel(value: string): string {
  return value.toLowerCase().replace(/_/g, " ");
}

export default function AdminWasteAnalysisPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminWasteAnalysis");
  const [reports, setReports] = React.useState<WasteAnalysisReport[]>([]);
  const [summary, setSummary] = React.useState<WasteAnalysisSummary>(EMPTY_SUMMARY);
  const [topClassified, setTopClassified] = React.useState<WasteAnalysisTopClassified>(EMPTY_TOP_CLASSIFIED);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const [selectedReport, setSelectedReport] = React.useState<WasteAnalysisReport | null>(null);
  const [reviewDecision, setReviewDecision] = React.useState<"REVIEWED" | "DISMISSED">("REVIEWED");
  const [reviewNotes, setReviewNotes] = React.useState("");
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [isConfirmingBulkDelete, setIsConfirmingBulkDelete] = React.useState(false);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id];
      if (next.length === 0) setIsConfirmingBulkDelete(false);
      return next;
    });
  };

  const fetchReports = React.useCallback(async (background = false) => {
    if (!background) setIsLoading(true);
    try {
      const [{ items: data }, { summary: summaryData, topClassified: topClassifiedData }] = await Promise.all([
        getWasteAnalysisReports(),
        getWasteAnalysisSummary(),
      ]);
      setReports(data);
      setSummary(summaryData);
      setTopClassified(topClassifiedData);
      setError(null);
    } catch (err: any) {
      setError(err.message || t("errors.loadFailed"));
    } finally {
      if (!background) setIsLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    fetchReports();
    
    const interval = setInterval(() => {
      // Skip background polling if user is actively reviewing or selecting reports
      if (!selectedReport && !isConfirmingBulkDelete && selectedIds.length === 0) {
        fetchReports(true).catch(console.error);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchReports, selectedReport, isConfirmingBulkDelete, selectedIds.length]);

  const handleUpdateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;

    setIsUpdating(true);
    setError(null);
    try {
      const { deleted } = await updateWasteAnalysisReview(selectedReport.id, reviewDecision, reviewNotes.trim() || undefined);
      setSuccessMsg(deleted ? t("messages.dismissedAndRemoved") : t("messages.markedReviewed"));
      setSelectedReport(null);
      fetchReports();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setError(err.message || t("errors.updateFailed"));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    setIsUpdating(true);
    setError(null);
    try {
      await deleteWasteAnalysisReports(selectedIds);
      setSuccessMsg(t("messages.deletedReports", { count: selectedIds.length }));
      setSelectedIds([]);
      setIsConfirmingBulkDelete(false);
      fetchReports();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setError(err.message || t("errors.deleteFailed"));
    } finally {
      setIsUpdating(false);
    }
  };


  const getStatusTone = (status: string) => {
    switch (status) {
      case "PENDING": return "warning";
      case "REVIEWED": return "success";
      case "DISMISSED": return "neutral";
      default: return "info";
    }
  };

  const categoryEntries = Object.entries(summary.byCategory).sort((a, b) => b[1] - a[1]);
  const conditionEntries = Object.entries(summary.byCondition).sort((a, b) => b[1] - a[1]);
  const objectTypeEntries = Object.entries(summary.byObjectType).sort((a, b) => b[1] - a[1]);
  const totalClassified = categoryEntries.reduce((sum, [, count]) => sum + count, 0);
  const galleryCategories = Object.entries(topClassified).sort(
    (a, b) => (summary.byCategory[b[0]] ?? 0) - (summary.byCategory[a[0]] ?? 0),
  );

  const needsReviewGroups = React.useMemo(() => {
    const groups = new Map<string, WasteAnalysisReport[]>();
    for (const r of reports) {
      const key = r.suggestedCategory ?? "UNCERTAIN";
      const existing = groups.get(key) ?? [];
      existing.push(r);
      groups.set(key, existing);
    }
    return Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [reports]);

  if (isAuthLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }
  if (isLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader
        title={t("pageTitle")}
        subtitle={t("pageSubtitle")}
      />

      {successMsg && (
        <div className="mb-8 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title={t("actionFailed")} className="mb-8">{error}</ErrorBanner>}

      <div className="mb-10">
        <h2 className="text-h4 text-neutral-900 mb-1">{t("confidentlyClassified.title")}</h2>
        <p className="text-body-sm text-neutral-500 mb-4">
          {t("confidentlyClassified.subtitle")}
        </p>
        {totalClassified === 0 ? (
          <Card className="p-6 bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl text-center">
            <p className="text-body-sm text-neutral-500">{t("confidentlyClassified.empty")}</p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div>
                <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-2">{t("confidentlyClassified.byCategory")}</h3>
                <div className="flex flex-col gap-2">
                  {categoryEntries.map(([category, count]) => (
                    <div key={category} className="flex items-center justify-between bg-neutral-50 border border-neutral-100 rounded-lg px-3 py-2">
                      <span className="text-body-sm font-medium text-neutral-700 capitalize">{formatLabel(category)}</span>
                      <span className="text-body-sm font-semibold text-primary-600">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-2">{t("confidentlyClassified.byCondition")}</h3>
                <div className="flex flex-col gap-2">
                  {conditionEntries.map(([condition, count]) => (
                    <div key={condition} className="flex items-center justify-between bg-neutral-50 border border-neutral-100 rounded-lg px-3 py-2">
                      <span className="text-body-sm font-medium text-neutral-700 capitalize">{formatLabel(condition)}</span>
                      <span className="text-body-sm font-semibold text-primary-600">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-2">{t("confidentlyClassified.byObjectType")}</h3>
                <div className="flex flex-col gap-2">
                  {objectTypeEntries.map(([objType, count]) => (
                    <div key={objType} className="flex items-center justify-between bg-neutral-50 border border-neutral-100 rounded-lg px-3 py-2">
                      <span className="text-body-sm font-medium text-neutral-700 capitalize">{formatLabel(objType)}</span>
                      <span className="text-body-sm font-semibold text-primary-600">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {galleryCategories.length > 0 && (
              <div className="flex flex-col gap-8">
                {galleryCategories.map(([category, items]) => (
                  <div key={category}>
                    <h3 className="text-body font-semibold text-neutral-900 capitalize mb-3">
                      {formatLabel(category)}{" "}
                      <span className="text-body-sm font-normal text-neutral-500">
                        {t("confidentlyClassified.galleryCaption", { shown: items.length, total: summary.byCategory[category] ?? items.length })}
                      </span>
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {items.map((item) => (
                        <div key={item.id} className="relative block rounded-xl border border-neutral-100 bg-white shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedReport(item);
                              setReviewDecision(item.reviewStatus === "DISMISSED" ? "DISMISSED" : "REVIEWED");
                              setReviewNotes(item.reviewNotes || "");
                            }}
                            className="text-left w-full h-full block focus-visible:outline-none"
                          >
                            <img
                              src={item.photoUrls[0]?.startsWith('http') ? item.photoUrls[0] : `${UPLOAD_BASE_URL}${item.photoUrls[0]}`}
                              alt={`${category} example`}
                              className="w-full h-[140px] object-cover"
                            />
                            <div className="p-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-primary-700">
                                  {item.confidence !== null ? `${Math.round(item.confidence * 100)}%` : ""}
                                </span>
                                {item.visualCondition && (
                                  <span className="text-xs text-neutral-500 capitalize truncate ml-1">{formatLabel(item.visualCondition)}</span>
                                )}
                              </div>
                              {item.objectType && (
                                <p className="mt-1 text-xs text-neutral-400 capitalize truncate">{formatLabel(item.objectType)}</p>
                              )}
                            </div>
                          </button>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelection(item.id)}
                            className="absolute top-2 right-2 w-5 h-5 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer shadow-sm bg-white/80"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="mb-4">
        <h2 className="text-h4 text-neutral-900 mb-1">{t("needsReview.title")}</h2>
        <p className="text-body-sm text-neutral-500">
          {t("needsReview.subtitle")}
        </p>
      </div>

      {reports.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
          <ScanSearch className="w-12 h-12 text-neutral-400 mb-4" />
          <p className="text-body font-medium text-neutral-900">{t("needsReview.emptyTitle")}</p>
          <p className="text-body-sm text-neutral-500 mt-1">
            {t("needsReview.emptySubtitle")}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          {needsReviewGroups.map(([category, items]) => (
            <div key={category}>
              <h3 className="text-body font-semibold text-neutral-900 capitalize mb-3">
                {category === "UNCERTAIN" ? t("needsReview.noCategorySuggested") : formatLabel(category)}{" "}
                <span className="text-body-sm font-normal text-neutral-500">({items.length})</span>
              </h3>
              <div className="flex flex-col gap-2">
                {items.map((r) => (
                  <div key={r.id} className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={() => toggleSelection(r.id)}
                      className="w-5 h-5 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReport(r);
                        setReviewDecision(r.reviewStatus === "DISMISSED" ? "DISMISSED" : "REVIEWED");
                        setReviewNotes(r.reviewNotes || "");
                      }}
                      className="text-left flex items-center justify-between gap-4 px-4 py-3 bg-white border border-neutral-100 rounded-xl shadow-sm hover:border-primary-200 hover:shadow-md transition-all flex-1"
                    >
                    <div className="flex items-center gap-3 min-w-0">
                      <StatusPill tone={getStatusTone(r.reviewStatus)}>{t(`reviewStatuses.${r.reviewStatus}` as any)}</StatusPill>
                      <div className="min-w-0">
                        <p className="text-body-sm font-medium text-neutral-900 truncate">{r.requester?.fullName || t("detail.unknown")}</p>
                        {r.reviewReason && <p className="text-xs text-neutral-500 truncate">{r.reviewReason}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {r.confidence !== null && (
                        <span className="text-xs text-neutral-400">{Math.round(r.confidence * 100)}%</span>
                      )}
                      <span className="text-xs text-neutral-400 hidden sm:inline">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                      <span className="text-body-sm font-medium text-primary-600">
                        {r.reviewStatus === "PENDING" ? t("needsReview.review") : t("needsReview.update")}
                      </span>
                    </div>
                  </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={selectedReport !== null}
        onClose={() => setSelectedReport(null)}
        title={t("detail.title")}
        maxWidthClassName="max-w-2xl"
      >
        {selectedReport && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-body-sm font-medium text-neutral-500">{t("detail.idLabel", { id: selectedReport.id.slice(-6).toUpperCase() })}</span>
                <span className="text-body-sm text-neutral-400">•</span>
                <span className="text-body-sm text-neutral-500">{new Date(selectedReport.createdAt).toLocaleDateString()}</span>
                <StatusPill tone={getStatusTone(selectedReport.reviewStatus)}>{t(`reviewStatuses.${selectedReport.reviewStatus}` as any)}</StatusPill>
                {selectedReport.suggestedCategory && (
                  <span className="px-2 py-1 rounded text-xs font-semibold bg-blue-100 text-blue-700">
                    {t("detail.suggested", { category: selectedReport.suggestedCategory })}
                  </span>
                )}
                {selectedReport.confidence !== null && (
                  <span className="text-xs text-neutral-400">{t("detail.confidencePercent", { value: Math.round(selectedReport.confidence * 100) })}</span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.requester")}</span>
                  <div className="text-body-sm font-medium text-neutral-900">{selectedReport.requester?.fullName || t("detail.unknown")}</div>
                  <div className="text-xs text-neutral-600">{selectedReport.requester?.email}</div>
                </div>
                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.relatedRequest")}</span>
                  <div className="text-body-sm font-medium text-neutral-900">
                    {selectedReport.pickupRequest && selectedReport.pickupRequestId && t("detail.pickupLabel", { id: selectedReport.pickupRequestId.slice(-6).toUpperCase() })}
                    {!selectedReport.pickupRequest && t("detail.unknown")}
                  </div>
                </div>
              </div>

              {(selectedReport.visualCondition || selectedReport.objectType) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-body-sm">
                  {selectedReport.visualCondition && (
                    <div>
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.condition")}</span>
                      <span className="text-neutral-700 capitalize">{formatLabel(selectedReport.visualCondition)}</span>
                    </div>
                  )}
                  {selectedReport.objectType && (
                    <div>
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.objectType")}</span>
                      <span className="text-neutral-700 capitalize">{formatLabel(selectedReport.objectType)}</span>
                    </div>
                  )}
                </div>
              )}

              {selectedReport.visibleDamage && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.visibleDamage")}</span>
                  <p className="text-body-sm text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                    {selectedReport.visibleDamage}
                  </p>
                </div>
              )}

              {(selectedReport.estimatedValueBasis || selectedReport.estimatedScrapValue !== null) && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-2">{t("detail.valuationOptions")}</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                      <span className="text-xs text-neutral-500 block mb-1">{t("detail.scrapValue")}</span>
                      <span className="text-body font-semibold text-neutral-900">
                        {selectedReport.estimatedScrapValue !== null ? `৳${selectedReport.estimatedScrapValue}` : t("detail.notAvailable")}
                      </span>
                    </div>
                    <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                      <span className="text-xs text-green-700 block mb-1">{t("detail.resaleRange")}</span>
                      <span className="text-body font-semibold text-green-800">
                        {selectedReport.estimatedValueMin !== null && selectedReport.estimatedValueMax !== null
                          ? `৳${selectedReport.estimatedValueMin} – ৳${selectedReport.estimatedValueMax}`
                          : t("detail.unableToEstimate")}
                      </span>
                      {selectedReport.estimatedValueBasis && (
                        <p className="text-xs text-green-700/80 mt-1">{selectedReport.estimatedValueBasis}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {selectedReport.isRecyclable !== null && (
                <div className="flex items-start gap-3">
                  <StatusPill tone={selectedReport.isRecyclable ? "success" : "error"}>
                    {selectedReport.recyclabilityLevel || (selectedReport.isRecyclable ? t("detail.recyclable") : t("detail.notRecyclable"))}
                  </StatusPill>
                  {selectedReport.recyclabilityReason && (
                    <p className="text-xs text-neutral-600 flex-1">{selectedReport.recyclabilityReason}</p>
                  )}
                </div>
              )}

              {selectedReport.preparationTip && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.preparationTip")}</span>
                  <p className="text-body-sm text-neutral-700 bg-blue-50 p-3 rounded-lg border border-blue-100">
                    {selectedReport.preparationTip}
                  </p>
                </div>
              )}

              {(selectedReport.environmentalImpactStatement || selectedReport.estimatedLandfillDiversionKg !== null) && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.environmentalImpact")}</span>
                  {selectedReport.estimatedLandfillDiversionKg !== null ? (
                    <div className="text-body-sm text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100 space-y-1">
                      <div className="flex justify-between">
                        <span>{t("detail.landfillDiversion")}</span>
                        <span className="font-semibold">{selectedReport.estimatedLandfillDiversionKg} kg</span>
                      </div>
                      {selectedReport.estimatedCo2BenefitKg !== null && (
                        <div className="flex justify-between">
                          <span>{t("detail.co2Benefit")}</span>
                          <span className="font-semibold text-green-600">{selectedReport.estimatedCo2BenefitKg} kg CO₂e</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-body-sm text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                      {selectedReport.environmentalImpactStatement}
                    </p>
                  )}
                </div>
              )}

              {selectedReport.reviewReason && (
                <div>
                  <span className="text-xs font-semibold text-amber-600 uppercase block mb-1">{t("detail.whyNeedsReview")}</span>
                  <p className="text-body-sm text-amber-800 bg-amber-50 p-3 rounded-lg border border-amber-100">
                    {selectedReport.reviewReason}
                  </p>
                </div>
              )}

              {selectedReport.aiSummary && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.aiSummary")}</span>
                  <p className="text-body-sm text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                    {selectedReport.aiSummary}
                  </p>
                </div>
              )}

              {selectedReport.description && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.userDescription")}</span>
                  <p className="text-body-sm text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                    {selectedReport.description}
                  </p>
                </div>
              )}

              {selectedReport.photoUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedReport.photoUrls.map((photoUrl, idx) => (
                    <button key={idx} type="button" onClick={() => setPreviewUrl(photoUrl.startsWith('http') ? photoUrl : `${UPLOAD_BASE_URL}${photoUrl}`)}>
                      <img
                        src={photoUrl.startsWith('http') ? photoUrl : `${UPLOAD_BASE_URL}${photoUrl}`}
                        alt={t("detail.attachmentAlt", { index: idx + 1 })}
                        className="h-24 w-24 object-cover rounded-md border border-neutral-200 hover:opacity-90 transition-opacity"
                      />
                    </button>
                  ))}
                </div>
              )}

              {selectedReport.reviewNotes && (
                <div>
                  <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("detail.previousAdminNotes")}</span>
                  <p className="text-body-sm text-primary-800 bg-primary-50 p-4 rounded-xl border border-primary-100">
                    {selectedReport.reviewNotes}
                  </p>
                  <div className="text-xs text-neutral-500 mt-1">
                    {t("detail.reviewedBy", { name: selectedReport.reviewedByAdmin?.fullName ?? "", date: selectedReport.reviewedAt ? new Date(selectedReport.reviewedAt).toLocaleDateString() : "" })}
                  </div>
                </div>
              )}

              <form onSubmit={handleUpdateReview} className="flex flex-col gap-4 pt-4 border-t border-neutral-100">
                <div>
                  <label htmlFor="decision" className="block text-body-sm font-medium text-neutral-700 mb-1">
                    {t("form.decisionLabel")}
                  </label>
                  <select
                    id="decision"
                    className="w-full rounded-xl border-neutral-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
                    value={reviewDecision}
                    onChange={(e) => setReviewDecision(e.target.value as "REVIEWED" | "DISMISSED")}
                    disabled={isUpdating}
                  >
                    <option value="REVIEWED">{t("form.decisionReviewed")}</option>
                    <option value="DISMISSED">{t("form.decisionDismissed")}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reviewNotes" className="block text-body-sm font-medium text-neutral-700 mb-1">
                    {t("form.notesLabel")}
                  </label>
                  <textarea
                    id="reviewNotes"
                    rows={3}
                    className="w-full rounded-xl border-neutral-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder={t("form.notesPlaceholder")}
                    disabled={isUpdating}
                  />
                </div>

                <div className="flex justify-end gap-3 items-center">
                  <Button variant="secondary" type="button" onClick={() => setSelectedReport(null)} disabled={isUpdating}>
                    {t("form.cancel")}
                  </Button>
                  <Button variant="primary" type="submit" disabled={isUpdating}>
                    {isUpdating ? t("form.saving") : t("form.save")}
                  </Button>
                </div>
              </form>
            </div>
        )}
      </Modal>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={() => setPreviewUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewUrl(null)}
            aria-label={t("preview.closeAlt")}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewUrl}
            alt={t("preview.imageAlt")}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg"
          />
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] p-4 z-40 flex items-center justify-between px-8">
          <span className="text-body font-medium text-neutral-900">
            {t("bulkBar.selected", { count: selectedIds.length })}
          </span>
          <div className="flex gap-3 items-center">
            {isConfirmingBulkDelete ? (
              <>
                <span className="text-body-sm font-medium text-error-600 mr-2 hidden sm:inline">
                  {t("bulkBar.confirmDelete")}
                </span>
                <Button variant="secondary" onClick={() => setIsConfirmingBulkDelete(false)} disabled={isUpdating}>
                  {t("bulkBar.cancel")}
                </Button>
                <Button variant="destructive" onClick={handleBulkDelete} disabled={isUpdating}>
                  {isUpdating ? t("bulkBar.deleting") : t("bulkBar.deleteConfirm")}
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => {
                  setSelectedIds([]);
                  setIsConfirmingBulkDelete(false);
                }} disabled={isUpdating}>
                  {t("bulkBar.deselectAll")}
                </Button>
                <Button variant="destructive" onClick={() => setIsConfirmingBulkDelete(true)} disabled={isUpdating}>
                  {t("bulkBar.deleteSelected")}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
