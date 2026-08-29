"use client";

import * as React from "react";
import { Camera, Check, CheckCircle, XCircle, Info, UploadCloud, Trash2, ArrowRight, Sparkles, ScanLine, Tag, FileCheck, CircleAlert, Search } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { MobileUploadModal } from "@/components/MobileUploadModal";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import {
  scanWastePhotos,
  estimateWasteValue,
  getMyWasteScans,
  type WasteAnalysisReport,
} from "@/lib/api/wasteAnalysis";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";

const scanErrorKeys: Record<string, string> = {
  UNSUPPORTED_FILE_TYPE: "errors.unsupportedFileType",
  FILE_TOO_LARGE: "errors.fileTooLarge",
  FILE_REQUIRED: "errors.fileRequired",
  TOO_MANY_FILES: "errors.tooManyFiles",
  VISION_NOT_CONFIGURED: "errors.visionNotConfigured",
  VISION_FAILED: "errors.visionFailed",
  ESTIMATION_FAILED: "errors.estimationFailed",
};

function resolveScanErrorKey(err: unknown): string | null {
  if (err instanceof AuthApiError) {
    return scanErrorKeys[err.code] ?? null;
  }
  return null;
}

// The AI always returns recyclabilityLevel as one of these fixed English
// values (never translated — see server/src/lib/geminiClient.ts) since it
// also drives isRecyclable. Map it to a display string here instead.
const recyclabilityLevelKeys: Record<string, string> = {
  "Highly Recyclable": "highlyRecyclable",
  "Recyclable": "recyclable",
  "Partially Recyclable": "partiallyRecyclable",
  "Difficult to Recycle": "difficultToRecycle",
  "Not Currently Recyclable": "notCurrentlyRecyclable",
  "Unknown": "unknown",
};



export default function WasteRecognitionView() {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const t = useTranslations("wasteAnalysisPage");
  const tCats = useTranslations("wasteCategories");
  const router = useRouter();
  const locale = useLocale();

  const [files, setFiles] = React.useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = React.useState<string[]>([]);

  type Step = "upload" | "scanning" | "select" | "questions" | "estimating" | "result";
  const [step, setStep] = React.useState<Step>("upload");
  const [scanError, setScanError] = React.useState<string | null>(null);
  const [isMobileModalOpen, setIsMobileModalOpen] = React.useState(false);

  // Every item Gemini detected in the most recent scan (or a single past scan
  // clicked from history). `selectedIds` tracks which of those the user wants
  // to carry forward into pricing + pickup.
  const [results, setResults] = React.useState<WasteAnalysisReport[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  // Answers are keyed by report id first, then by question text — two
  // different items can ask the exact same literal question.
  const [userAnswers, setUserAnswers] = React.useState<Record<string, Record<string, string>>>({});
  const [estimateErrors, setEstimateErrors] = React.useState<Record<string, string>>({});
  const [pendingEstimateIds, setPendingEstimateIds] = React.useState<Set<string>>(new Set());

  const [history, setHistory] = React.useState<WasteAnalysisReport[] | null>(null);
  const [historyError, setHistoryError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadHistory = React.useCallback(() => {
    setHistoryError(null);
    getMyWasteScans()
      .then(({ items }) => setHistory(items))
      .catch((err: unknown) => {
        setHistoryError(
          resolveScanErrorKey(err) ? t(resolveScanErrorKey(err) as any) : t("errors.loadHistoryFailed"),
        );
      });
  }, []);

  React.useEffect(() => {
    if (!user) return;
    loadHistory();
  }, [user, loadHistory]);

  React.useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  function handleFilesSelected(newFiles: FileList | null) {
    if (!newFiles) return;
    const array = Array.from(newFiles);
    if (files.length + array.length > 4) {
      setScanError(t("errors.maxImagesSelected"));
      return;
    }
    setScanError(null);
    setFiles((prev) => [...prev, ...array]);

    const newUrls = array.map((file) => URL.createObjectURL(file));
    setPreviewUrls((prev) => [...prev, ...newUrls]);
  }

  function handleRemoveFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }

  function resolveEstimateErrorMessage(err: unknown): string {
    return resolveScanErrorKey(err) ? t(resolveScanErrorKey(err) as any) : t("errors.estimateValueFailed");
  }

  /** Fires the value estimate for an item that has no follow-up questions, without blocking the flow. */
  function fireImmediateEstimate(reportId: string) {
    setPendingEstimateIds((prev) => new Set(prev).add(reportId));
    estimateWasteValue(reportId, {}, locale)
      .then(({ report }) => {
        setResults((prev) => prev.map((r) => (r.id === report.id ? report : r)));
      })
      .catch((err) => {
        setEstimateErrors((prev) => ({ ...prev, [reportId]: resolveEstimateErrorMessage(err) }));
      })
      .finally(() => {
        setPendingEstimateIds((prev) => {
          const next = new Set(prev);
          next.delete(reportId);
          return next;
        });
      });
  }

  function onScanComplete(reports: WasteAnalysisReport[]) {
    setResults(reports);
    setSelectedIds(new Set(reports.map((r) => r.id)));
    setStep("select");
    loadHistory();
  }

  async function handleStartScan() {
    if (files.length === 0) return;
    setStep("scanning");
    setScanError(null);
    try {
      const { reports } = await scanWastePhotos(files, undefined, undefined, locale);
      onScanComplete(reports);
    } catch (err) {
      setStep("upload");
      setScanError(resolveScanErrorKey(err) ? t(resolveScanErrorKey(err) as any) : t("errors.analyzePhotosFailed"));
    }
  }

  function handleMobileUploadComplete(urls: string[], description: string | null) {
    setStep("scanning");
    setScanError(null);
    scanWastePhotos([], urls, description || undefined, locale)
      .then(({ reports }) => onScanComplete(reports))
      .catch((err) => {
        setStep("upload");
        setScanError(resolveScanErrorKey(err) ? t(resolveScanErrorKey(err) as any) : t("errors.analyzePhotosFailed"));
      });
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleConfirmSelection() {
    const selected = results.filter((r) => selectedIds.has(r.id));
    const needsQuestions = selected.filter((r) => (r.additionalQuestions?.length ?? 0) > 0);
    const noQuestions = selected.filter((r) => (r.additionalQuestions?.length ?? 0) === 0);

    const initialAnswers: Record<string, Record<string, string>> = {};
    needsQuestions.forEach((r) => {
      initialAnswers[r.id] = {};
      r.additionalQuestions!.forEach((q) => {
        initialAnswers[r.id][q] = "";
      });
    });
    setUserAnswers(initialAnswers);
    setEstimateErrors({});
    setScanError(null);

    noQuestions.forEach((r) => fireImmediateEstimate(r.id));

    if (needsQuestions.length > 0) {
      setStep("questions");
    } else {
      setStep("result");
    }
  }

  async function handleAnswerSubmit(e: React.FormEvent) {
    e.preventDefault();

    const reportIds = Object.keys(userAnswers);
    for (const reportId of reportIds) {
      const report = results.find((r) => r.id === reportId);
      const unanswered = report?.additionalQuestions?.find((q) => !userAnswers[reportId]?.[q]?.trim());
      if (unanswered) {
        setScanError(t("errors.answerAllQuestions"));
        return;
      }
    }

    setStep("estimating");
    setScanError(null);

    const settled = await Promise.allSettled(
      reportIds.map((reportId) => estimateWasteValue(reportId, userAnswers[reportId], locale)),
    );

    const newErrors: Record<string, string> = {};
    setResults((prev) =>
      prev.map((r) => {
        const idx = reportIds.indexOf(r.id);
        if (idx === -1) return r;
        const outcome = settled[idx];
        if (outcome.status === "fulfilled") return outcome.value.report;
        newErrors[r.id] = resolveEstimateErrorMessage(outcome.reason);
        return r;
      }),
    );
    setEstimateErrors((prev) => ({ ...prev, ...newErrors }));
    setStep("result");
    loadHistory();
  }

  function handleRetryEstimate(reportId: string) {
    setEstimateErrors((prev) => {
      const next = { ...prev };
      delete next[reportId];
      return next;
    });
    setPendingEstimateIds((prev) => new Set(prev).add(reportId));
    estimateWasteValue(reportId, userAnswers[reportId] || {}, locale)
      .then(({ report }) => {
        setResults((prev) => prev.map((r) => (r.id === report.id ? report : r)));
      })
      .catch((err) => {
        setEstimateErrors((prev) => ({ ...prev, [reportId]: resolveEstimateErrorMessage(err) }));
      })
      .finally(() => {
        setPendingEstimateIds((prev) => {
          const next = new Set(prev);
          next.delete(reportId);
          return next;
        });
      });
  }

  function handleTryAnother() {
    setResults([]);
    setSelectedIds(new Set());
    setUserAnswers({});
    setEstimateErrors({});
    setPendingEstimateIds(new Set());
    setScanError(null);
    setStep("upload");
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setFiles([]);
    setPreviewUrls([]);
  }

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <div className="h-8 w-8 border-4 border-neutral-200 border-t-primary-500 rounded-full animate-spin" />
      </PageContainer>
    );
  }

  if (!user) return null;

  const selectedResults = results.filter((r) => selectedIds.has(r.id));
  const isResultStep = step === "result" && selectedResults.length > 0;
  // The right-hand sidebar column has nothing to show during "select" (no scanning
  // tips, no report card yet) — so widen the main card to fill the row instead of
  // leaving that column empty on desktop.
  const isFullWidthStep = isResultStep || step === "select";

  const pricedResults = selectedResults.filter(
    (r) => r.estimatedValueMin !== null && r.estimatedValueMax !== null,
  );
  const totalEstimatedValueMin = pricedResults.reduce((sum, r) => sum + (r.estimatedValueMin ?? 0), 0);
  const totalEstimatedValueMax = pricedResults.reduce((sum, r) => sum + (r.estimatedValueMax ?? 0), 0);

  const requestablePickupIds = selectedResults.filter((r) => !r.pickupRequestId).map((r) => r.id);

  return (
    <>
      <PageContainer>
      <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header (Compact) */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <span className="mb-1.5 inline-flex w-fit items-center gap-1 rounded border border-primary-100 bg-primary-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-700">
            <Sparkles className="w-3 h-3" />
            {t("badge")}
          </span>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className={isFullWidthStep ? "lg:col-span-12" : "lg:col-span-7"}>
          <Card className={`p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 flex flex-col transition-all relative ${isResultStep ? "" : "min-h-[500px]"}`}>

              {(step === "upload" || step === "scanning") && (
                <div className="flex-1 flex flex-col p-8">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFilesSelected(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {files.length === 0 ? (
                    <div
                      className="w-full flex flex-col items-center justify-center gap-6 py-20 px-4 text-center border-2 border-dashed border-primary-200 rounded-md bg-primary-50/40 hover:bg-primary-50 transition-all cursor-pointer group"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <div className="relative inline-flex h-20 w-20 items-center justify-center">
                        <div className="absolute inset-0 rounded-full bg-primary-100 animate-pulse-slow" />
                        <div className="relative inline-flex h-20 w-20 items-center justify-center rounded-full bg-white text-primary-600 shadow-sm group-hover:scale-110 transition-transform duration-300">
                          <Icon icon={UploadCloud} size="xl" aria-hidden />
                        </div>
                        <div className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-sm ring-2 ring-white">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-h3 text-neutral-900">{t("upload.uploadPhotos")}</p>
                        <p className="mt-2 text-body text-neutral-500 max-w-xs mx-auto">
                          {t("upload.uploadInstructions")}
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 mt-4 w-full sm:w-auto px-4 sm:px-0">
                        <div className="relative inline-block w-full sm:w-auto">
                          <Button className="w-full px-6 shadow-sm pointer-events-none">
                            {t("upload.browseFiles")}
                          </Button>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              handleFilesSelected(e.target.files);
                              e.target.value = "";
                            }}
                          />
                        </div>

                        <Button variant="secondary" className="hidden sm:inline-flex px-6 shadow-sm bg-white" onClick={(e) => { e.stopPropagation(); setIsMobileModalOpen(true); }}>
                          {t("upload.uploadViaPhone")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col">
                      <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-neutral-800">{t("upload.selectedPhotos")}</h3>
                        {files.length < 4 && step === "upload" && (
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="text-sm font-semibold text-primary-600 hover:text-primary-700 transition-colors flex items-center gap-1"
                          >
                            <UploadCloud className="w-4 h-4" /> {t("upload.addMore")}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 flex-1">
                        {previewUrls.map((url, i) => (
                          <div key={url} className="relative group overflow-hidden rounded-md border border-neutral-200 bg-neutral-100 aspect-[4/3]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`Preview ${i + 1}`}
                              className={`w-full h-full object-cover transition-opacity ${step === "scanning" ? "opacity-80" : ""}`}
                            />
                            <span className="absolute top-3 left-3 h-6 w-6 rounded-full bg-black/60 text-white text-xs font-bold flex items-center justify-center backdrop-blur-sm">
                              {i + 1}
                            </span>
                            {step === "upload" && (
                              <button
                                onClick={() => handleRemoveFile(i)}
                                className="absolute top-3 right-3 bg-white/90 p-2 rounded-full text-red-500 shadow hover:bg-red-50 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                            {step === "scanning" && (
                              <div className="absolute top-0 left-0 w-full h-1 bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.8)] animate-scan" />
                            )}
                          </div>
                        ))}
                        {files.length < 4 && step === "upload" && (
                          <div
                            onClick={() => fileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center rounded-md border-2 border-dashed border-neutral-300 bg-neutral-50 text-neutral-500 aspect-[4/3] cursor-pointer hover:bg-neutral-100 hover:border-primary-300 hover:text-primary-600 transition-colors"
                          >
                            <Camera className="w-8 h-8 mb-2" />
                            <span className="text-sm font-medium">{t("upload.addMore")}</span>
                          </div>
                        )}
                      </div>

                      {step === "scanning" && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-900/10 rounded-md">
                          <div className="flex flex-col items-center gap-6 bg-white/95 backdrop-blur-md rounded-md shadow-sm border border-neutral-200 px-10 py-8 mx-4">
                            <div className="relative w-24 h-24">
                              <div className="absolute inset-0 rounded-full border-4 border-primary-100"></div>
                              <div className="absolute inset-0 rounded-full border-4 border-primary-500 border-t-transparent animate-spin"></div>
                              <div className="absolute inset-0 flex items-center justify-center text-primary-600">
                                <ScanLine className="w-8 h-8 animate-pulse" />
                              </div>
                            </div>
                            <div className="text-center">
                              <p className="text-xl font-bold text-neutral-900 mb-2">{t("upload.aiAnalyzing")}</p>
                              <p className="text-sm text-neutral-500">{t("upload.detectingDetails")}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {scanError && (
                    <div className="mt-6"><ErrorBanner>{scanError}</ErrorBanner></div>
                  )}

                  {step === "upload" && files.length > 0 && (
                    <div className="mt-8 flex justify-end">
                      <Button onClick={handleStartScan} className="px-8 text-lg h-12 group">
                        {t("upload.runAnalysis")} <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {step === "select" && (
                <div className="flex-1 flex flex-col p-8">
                  <div className="mb-6">
                    <h3 className="text-lg font-bold text-neutral-900">{t("select.title")}</h3>
                    <p className="text-sm text-neutral-500 mt-1">{t("select.subtitle", { count: results.length })}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1 content-start">
                    {results.map((item) => {
                      const isSelected = selectedIds.has(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelected(item.id)}
                          className={`relative flex gap-3 p-4 rounded-md border-2 cursor-pointer transition-all ${
                            isSelected ? "border-primary-500 bg-primary-50/40" : "border-neutral-200 bg-white hover:border-neutral-300"
                          }`}
                        >
                          <div className="w-16 h-16 rounded-md overflow-hidden bg-neutral-100 flex-shrink-0 border border-neutral-200">
                            {item.photoUrls[0] && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.photoUrls[0]} alt={item.objectType || ""} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-neutral-900 text-sm truncate">
                                {item.objectType || t("questions.unknown")}
                              </p>
                              <div
                                className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                                  isSelected ? "bg-primary-600 border-primary-600" : "border-neutral-300 bg-white"
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                              </div>
                            </div>
                            {item.suggestedCategory && (
                              <span className="inline-block mt-1 text-[10px] font-bold text-primary-600 bg-primary-50 border border-primary-100 px-1.5 py-0.5 rounded uppercase tracking-wide">
                                {tCats(`${item.suggestedCategory}.label` as any)}
                              </span>
                            )}
                            <p className="text-xs text-neutral-500 mt-1 truncate">{item.visualCondition}</p>
                            {item.needsAdminReview && (
                              <p className="mt-1 text-[11px] font-semibold text-amber-600 flex items-center gap-1">
                                <CircleAlert className="w-3 h-3 flex-shrink-0" /> {t("select.needsReview")}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {scanError && (
                    <div className="mt-6"><ErrorBanner>{scanError}</ErrorBanner></div>
                  )}

                  <div className="mt-8 flex justify-end">
                    <Button
                      onClick={handleConfirmSelection}
                      disabled={selectedIds.size === 0}
                      className="px-8 text-lg h-12 group"
                    >
                      {t("select.continueWithSelected", { count: selectedIds.size })}
                      <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </div>
                </div>
              )}

              {(step === "questions" || step === "estimating") && (
                <div className="flex-1 flex flex-col">
                  <div className="mb-6 pb-4 border-b border-neutral-200">
                    <h3 className="text-lg font-bold text-neutral-900">{t("questions.fewQuickQuestions")}</h3>
                    <p className="text-sm text-neutral-500 mt-1">
                      {t("select.itemsNeedingInfo", { count: Object.keys(userAnswers).length })}
                    </p>
                  </div>

                  <form onSubmit={handleAnswerSubmit} className="flex-1 flex flex-col relative">
                    <div className="flex-1 space-y-6">
                      {Object.keys(userAnswers).map((reportId) => {
                        const item = results.find((r) => r.id === reportId);
                        if (!item) return null;
                        return (
                          <div key={reportId} className="border border-neutral-200 rounded-md p-4">
                            <div className="flex items-center gap-3 mb-4">
                              <div className="w-12 h-12 rounded-md overflow-hidden bg-neutral-100 flex-shrink-0 border border-neutral-200">
                                {item.photoUrls[0] && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={item.photoUrls[0]} alt={item.objectType || ""} className="w-full h-full object-cover" />
                                )}
                              </div>
                              <h4 className="font-bold text-neutral-900">{item.objectType || t("questions.unknown")}</h4>
                            </div>
                            <div className="space-y-4">
                              {item.additionalQuestions?.map((q, idx) => (
                                <div key={idx} className="space-y-2">
                                  <label className="block text-sm font-semibold text-neutral-900">{q}</label>
                                  <input
                                    type="text"
                                    required
                                    value={userAnswers[reportId]?.[q] || ""}
                                    onChange={(e) =>
                                      setUserAnswers((prev) => ({
                                        ...prev,
                                        [reportId]: { ...prev[reportId], [q]: e.target.value },
                                      }))
                                    }
                                    className="w-full border border-neutral-300 rounded-xl px-4 py-3 bg-neutral-50 focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                                    placeholder={t("questions.typeAnswerPlaceholder")}
                                    disabled={step === "estimating"}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {scanError && (
                      <div className="mt-6"><ErrorBanner>{scanError}</ErrorBanner></div>
                    )}

                    <div className="mt-8 flex justify-end">
                      <Button type="submit" disabled={step === "estimating"} className="px-8">
                        {step === "estimating" ? t("questions.processing") : t("questions.generateFinalReport")}
                      </Button>
                    </div>

                    {step === "estimating" && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-md rounded-md">
                        <div className="h-12 w-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mb-4" />
                        <p className="font-medium text-neutral-800">{t("questions.calculatingValue")}</p>
                      </div>
                    )}
                  </form>
                </div>
              )}

              {step === "result" && selectedResults.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 animate-in fade-in duration-500">
                  <div className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center ${files.length > 0 ? "bg-green-100 text-green-600" : "bg-blue-100 text-blue-600"}`}>
                    {files.length > 0 ? <CheckCircle className="w-6 h-6" /> : <Search className="w-6 h-6" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-base font-bold text-neutral-900">
                      {files.length > 0 ? t("result.analysisComplete") : t("result.pastAnalysis")}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {files.length > 0 ? t("result.analysisCompleteDesc") : t("result.pastAnalysisDesc")}
                    </p>
                  </div>
                  <div className="flex gap-3 shrink-0">
                    <Button variant="secondary" onClick={handleTryAnother} className="bg-neutral-100 hover:bg-neutral-200">
                      {files.length > 0 ? t("result.scanAnotherItem") : t("result.backToScanner")}
                    </Button>
                    {requestablePickupIds.length > 0 && (
                      <Button
                        onClick={() => router.push(`/dashboard/pickups/new?analysisIds=${requestablePickupIds.join(",")}`)}
                        className="group"
                      >
                        {t("result.createSmartPickup")} <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className={`${isFullWidthStep ? "lg:col-span-12" : "lg:col-span-5"} flex flex-col gap-4`}>
            {step === "result" && pricedResults.length > 1 && (
              <Card className="bg-primary-600 text-white rounded-md shadow-sm p-4 md:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider opacity-90 mb-1">{t("result.totalEstimatedValue")}</p>
                <div className="flex items-baseline gap-1 flex-wrap">
                  <span className="text-3xl font-bold">৳{totalEstimatedValueMin}</span>
                  <span className="mx-1 opacity-80">–</span>
                  <span className="text-3xl font-bold">৳{totalEstimatedValueMax}</span>
                </div>
                <p className="text-xs opacity-80 mt-1">{t("result.acrossItems", { count: pricedResults.length })}</p>
              </Card>
            )}

            {selectedResults.length > 0 && (step === "questions" || step === "estimating" || step === "result") && (
              selectedResults.map((result) => (
              <Card key={result.id} className="bg-white rounded-md shadow-sm border border-neutral-200 overflow-hidden relative">

                <div className="bg-primary-600 px-4 py-3 flex justify-between items-center text-white">
                  <span className="font-semibold uppercase tracking-wider text-xs opacity-90">{t("report.analysisReport")}</span>
                  <span className="bg-white/20 px-2 py-1 rounded text-[10px] font-bold backdrop-blur-sm flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t("report.matchPercentage", { percent: Math.round(result.confidence * 100) })}
                  </span>
                </div>

                <div className="p-4 md:p-5">
                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-neutral-900 mb-1">{result.objectType || (result.suggestedCategory ? tCats(`${result.suggestedCategory}.label` as any) : t("questions.unknown"))}</h3>
                    <p className="text-sm font-medium text-primary-600">{result.suggestedCategory ? tCats(`${result.suggestedCategory}.label` as any) : ""}</p>
                  </div>

                  <div className={isResultStep ? "lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start" : ""}>
                    <div>
                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-white p-4 rounded-md border border-neutral-200 shadow-sm flex flex-col">
                          <span className="text-xs text-neutral-500 mb-1">{t("report.visualCondition")}</span>
                          <span className="font-semibold text-neutral-900 text-sm">{result.visualCondition || t("questions.unknown")}</span>
                        </div>
                        <div className="bg-white p-4 rounded-md border border-neutral-200 shadow-sm flex flex-col">
                          <span className="text-xs text-neutral-500 mb-1">{t("report.visibleDamage")}</span>
                          <span className="font-semibold text-neutral-900 text-sm line-clamp-2">{result.visibleDamage || t("report.noneVisible")}</span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className={`p-4 rounded-md border flex items-start gap-4 ${result.isRecyclable ? "bg-green-50/50 border-green-100" : "bg-red-50/50 border-red-100"}`}>
                          <div className={`p-2 rounded-md shrink-0 ${result.isRecyclable ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"}`}>
                            {result.isRecyclable ? <CheckCircle className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                          </div>
                          <div>
                            <h4 className="font-bold text-neutral-900 mb-1 text-sm">
                              {result.recyclabilityLevel
                                ? t(`report.recyclabilityLevels.${recyclabilityLevelKeys[result.recyclabilityLevel] ?? "unknown"}` as any)
                                : (result.isRecyclable ? t("report.recyclable") : t("report.notRecyclable"))}
                            </h4>
                            {result.recyclabilityReason && (
                              <p className="text-xs text-neutral-600 leading-relaxed">{result.recyclabilityReason}</p>
                            )}
                          </div>
                        </div>

                        {result.preparationTip && (
                          <div className="bg-blue-50/50 p-5 rounded-md border border-blue-100">
                            <span className="text-xs font-bold text-blue-800 uppercase tracking-wider mb-2 block">{t("report.preparationTip")}</span>
                            <p className="text-sm text-blue-900 leading-relaxed">
                              {result.preparationTip}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {step === "result" && (
                      <div className={isResultStep ? "mt-6 lg:mt-0" : ""}>
                        {pendingEstimateIds.has(result.id) && (
                          <div className="mb-6 flex items-center gap-3 bg-neutral-50 border border-neutral-200 rounded-md p-4">
                            <div className="h-5 w-5 border-2 border-neutral-300 border-t-primary-600 rounded-full animate-spin" />
                            <p className="text-sm text-neutral-600">{t("questions.calculatingValue")}</p>
                          </div>
                        )}

                        {estimateErrors[result.id] && (
                          <div className="mb-6 bg-red-50/50 border border-red-100 rounded-md p-4 flex items-center justify-between gap-3">
                            <p className="text-sm text-red-700">{estimateErrors[result.id]}</p>
                            <Button variant="secondary" className="shrink-0 bg-white" onClick={() => handleRetryEstimate(result.id)}>
                              {t("result.retryEstimate")}
                            </Button>
                          </div>
                        )}

                        {(result.estimatedValueBasis || result.estimatedScrapValue !== null) && (
                          <div className="mb-6">
                            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">{t("report.valuationOptions")}</p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {/* Option 1: Scrap Cash */}
                              <div className="bg-white border border-neutral-200 rounded-md p-5 shadow-sm relative overflow-hidden group hover:border-primary-300 transition-colors">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-neutral-50 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110" />
                                <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("report.instantScrap")}</p>
                                {result.estimatedScrapValue !== null ? (
                                  <div className="flex items-baseline gap-1">
                                    <span className="text-3xl font-bold text-neutral-800">৳{result.estimatedScrapValue}</span>
                                    <span className="text-xs font-medium text-neutral-500 ml-1">{t("report.rawMaterialUnit")}</span>
                                  </div>
                                ) : (
                                  <p className="text-lg font-bold text-neutral-400">{t("report.notAvailable")}</p>
                                )}
                                <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
                                  {t("report.guaranteedInstantCash")}
                                </p>
                              </div>

                              {/* Option 2: Potential Resale */}
                              <div className="bg-green-50 border border-green-200 rounded-md p-5 shadow-sm relative overflow-hidden group hover:border-green-400 transition-colors">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-green-100 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110" />
                                <p className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-2">{t("report.aiEstimated")}</p>

                                {result.estimatedValueMin !== null && result.estimatedValueMax !== null ? (
                                  <div className="flex items-baseline gap-1 flex-wrap">
                                    <span className="text-2xl font-bold text-green-800">৳{result.estimatedValueMin}</span>
                                    <span className="text-sm font-medium text-green-700 mx-1">–</span>
                                    <span className="text-2xl font-bold text-green-800">৳{result.estimatedValueMax}</span>
                                  </div>
                                ) : (
                                  <p className="text-lg font-bold text-neutral-700">{t("report.unableToEstimate")}</p>
                                )}
                                <div className="mt-2">
                                  <p className="text-xs text-green-700/80 flex items-start gap-1.5 leading-relaxed">
                                    <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                                    <span>{result.estimatedValueBasis || t("report.basedOnSecondHand")}</span>
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {(result.environmentalImpactStatement || result.estimatedLandfillDiversionKg !== null) && (
                          <div className="mb-6 bg-white border border-neutral-200 rounded-md p-5 shadow-sm">
                            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-4">{t("report.environmentalImpact")}</p>

                            {result.estimatedLandfillDiversionKg !== null ? (
                              <div className="space-y-3">
                                <div className="flex justify-between items-center">
                                  <span className="text-sm font-medium text-neutral-600">{t("report.estimatedLandfillDiversion")}</span>
                                  <span className="text-sm font-bold text-neutral-900">{result.estimatedLandfillDiversionKg} kg</span>
                                </div>
                                {result.estimatedCo2BenefitKg !== null && (
                                  <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium text-neutral-600">{t("report.estimatedCo2Benefit")}</span>
                                    <span className="text-sm font-bold text-green-600">{t("report.approxCo2Benefit", { val: result.estimatedCo2BenefitKg })}</span>
                                  </div>
                                )}
                                <div className="mt-4 pt-3 border-t border-neutral-200">
                                  <p className="text-[10px] text-neutral-400 leading-relaxed italic">
                                    {t("report.co2Footnote")}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-3 items-start">
                                <Info className="w-5 h-5 text-neutral-400 flex-shrink-0" />
                                <p className="text-sm text-neutral-600 leading-relaxed">
                                  {result.environmentalImpactStatement}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                </div>
              </Card>
              ))
            )}

            {step === "scanning" && (
              <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 flex-1">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2 rounded-xl bg-primary-50 text-primary-600 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-neutral-900">{t("scanningTips.title")}</h2>
                </div>
                <ul className="space-y-4">
                  {[t("scanningTips.item1"), t("scanningTips.item2"), t("scanningTips.item3")].map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-neutral-600">
                      <CheckCircle className="w-4 h-4 text-primary-500 mt-0.5 flex-shrink-0" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {step === "upload" && (
              <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 flex-1">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-neutral-900">{t("recentScans.title")}</h2>
                </div>

                {historyError && <ErrorBanner className="mb-4">{historyError}</ErrorBanner>}

                {!history && !historyError && (
                  <div className="flex justify-center py-12">
                    <div className="h-8 w-8 border-4 border-neutral-200 border-t-primary-500 rounded-full animate-spin" />
                  </div>
                )}

                {history && history.length === 0 && (
                  <div className="text-center py-16 bg-neutral-50 rounded-md border border-dashed border-neutral-200">
                    <ScanLine className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                    <p className="text-sm font-medium text-neutral-500">{t("recentScans.noScansYet")}</p>
                  </div>
                )}

                {history && history.length > 0 && (
                  <ul className="flex flex-col gap-4">
                    {history.slice(0, 5).map((scan) => (
                      <li
                        key={scan.id}
                        onClick={() => {
                          setResults([scan]);
                          setSelectedIds(new Set([scan.id]));
                          setStep("result");
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="flex items-center gap-4 p-4 rounded-md bg-neutral-50 hover:bg-white hover:shadow-sm border border-transparent hover:border-neutral-200 transition-all cursor-pointer group"
                      >
                        <div
                          className="w-14 h-14 min-w-[3.5rem] rounded-md overflow-hidden bg-neutral-200 flex-shrink-0 shadow-inner relative flex items-center justify-center"
                          style={{ width: 56, height: 56 }}
                        >
                          <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors z-10"></div>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={scan.photoUrls[0]} alt="Thumbnail" className="w-full h-full object-cover block" style={{ maxWidth: '100%', maxHeight: '100%' }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <p className="font-bold text-neutral-900 truncate pr-2 group-hover:text-primary-600 transition-colors">
                              {scan.objectType || (scan.suggestedCategory ? tCats(`${scan.suggestedCategory}.label` as any) : t("questions.unknown"))}
                            </p>
                            {scan.objectType && scan.suggestedCategory && (
                              <span className="text-[10px] font-bold text-primary-600 bg-primary-50 border border-primary-100 px-2 py-0.5 rounded flex-shrink-0 uppercase tracking-wider">
                                {tCats(`${scan.suggestedCategory}.label` as any)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-neutral-500 font-medium bg-neutral-200/50 px-2 py-0.5 rounded-md">
                              {scan.estimatedValueMax ? t("recentScans.upToValue", { val: scan.estimatedValueMax }) : t("recentScans.unpriced")}
                            </span>
                            <span className={`font-semibold flex items-center gap-1 ${scan.isRecyclable ? "text-green-600" : "text-neutral-400"}`}>
                              {scan.isRecyclable ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {scan.isRecyclable ? t("recentScans.yesRecyclable") : t("recentScans.noRecyclable")}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
          </div>
        </div>
      </div>
      </PageContainer>
      <MobileUploadModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
        onComplete={handleMobileUploadComplete}
      />
    </>
  );
}
