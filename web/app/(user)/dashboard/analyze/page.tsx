"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { WastePhotoUpload } from "@/components/WastePhotoUpload";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Camera, ArrowRight, Zap, Info, CheckCircle2 } from "lucide-react";
import { WasteAnalysisReport } from "@/lib/api/wasteAnalysis";
import { getWasteScanById, scanWastePhotos } from "@/lib/api/wasteAnalysis";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export default function AnalyzeWastePage() {
  const t = useTranslations("analyzePage");
  const tCats = useTranslations("wasteCategories");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [wasteDescription, setWasteDescription] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [analysisReport, setAnalysisReport] = React.useState<WasteAnalysisReport | null>(null);

  const handleProceed = async () => {
    setIsSubmitting(true);
    try {
      // Empty array for files because WastePhotoUpload already uploads them and provides URLs.
      // Gemini may detect several distinct items in one photo — this simpler entry point only
      // ever surfaces the first one (the main Vision AI page is where multi-item selection lives).
      const data = await scanWastePhotos([], photoUrls, wasteDescription);
      setAnalysisReport(data.reports[0]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const proceedToSchedule = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (analysisReport) {
      params.set("analysisId", analysisReport.id);
    }
    router.push(`/dashboard/pickups/new?${params.toString()}`);
  };

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header (Compact) */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {!analysisReport ? (
          <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] transition-all overflow-hidden relative">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100">
                <Icon icon={Camera} size="sm" />
              </div>
              <div>
                <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("uploadPhotosTitle")}</h2>
                <p className="text-[10px] text-[#64748B] mt-0.5">{t("uploadPhotosSubtitle")}</p>
              </div>
            </div>

            <div className="p-4 md:p-5">
              <div className="bg-[#F8FAFC] p-2 rounded-md border border-[#E2E8F0]">
                <WastePhotoUpload value={photoUrls} onChange={setPhotoUrls} onDescriptionChange={setWasteDescription} disabled={isSubmitting} />
              </div>

              <div className="mt-4">
                <label className="text-[11px] font-bold tracking-wide text-[#1E293B] mb-2 block uppercase">{t("descriptionLabel")}</label>
                <textarea
                  className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-[13px] text-[#0F172A] placeholder:text-neutral-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all resize-none"
                  rows={3}
                  placeholder={t("descriptionPlaceholder")}
                  value={wasteDescription}
                  onChange={(e) => setWasteDescription(e.target.value)}
                  disabled={isSubmitting}
                  maxLength={1000}
                />
              </div>
            </div>

            <div className="px-4 py-3 md:px-5 bg-[#F1F5F9] border-t border-[#E2E8F0] flex flex-col sm:flex-row justify-end gap-3 items-center">
              <Button
                variant="secondary"
                onClick={() => router.push(`/dashboard/pickups/new?${searchParams.toString()}`)}
                className="w-full sm:w-auto bg-white hover:bg-neutral-100 border-neutral-200 text-neutral-600"
              >
                {t("enterManually")}
              </Button>
              <Button
                variant="primary"
                onClick={handleProceed}
                disabled={photoUrls.length === 0 || isSubmitting}
                className={cn(
                  "w-full sm:w-auto gap-2 transition-all",
                  photoUrls.length > 0 && !isSubmitting
                    ? "bg-primary-600 hover:bg-primary-700 text-white"
                    : "bg-primary-600"
                )}
              >
                {isSubmitting ? t("analyzing") : t("analyzeWaste")}
                {!isSubmitting && <Icon icon={Zap} size="sm" className={cn(photoUrls.length > 0 && "animate-pulse")} />}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-success-50 text-success-500 border border-success-700/20 shrink-0">
                  <Icon icon={CheckCircle2} size="sm" />
                </div>
                <div>
                  <h2 className="text-[12px] font-bold text-success-700 uppercase tracking-wide">{t("completeTitle")}</h2>
                  <p className="text-[10px] text-success-700/80 mt-0.5">{t("completeSubtitle")}</p>
                </div>
              </div>

              <div className="p-4 md:p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide mb-1">{t("suggestedCategory")}</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">{analysisReport.suggestedCategory ? (tCats.has(`${analysisReport.suggestedCategory}.label`) ? tCats(`${analysisReport.suggestedCategory}.label` as any) : analysisReport.suggestedCategory) : t("unknown")}</p>
                  </div>
                  <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide mb-1">{t("objectType")}</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">{analysisReport.objectType || t("unknown")}</p>
                  </div>
                  <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide mb-1">{t("condition")}</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">{analysisReport.visualCondition || t("notAvailable")}</p>
                  </div>
                  <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wide mb-1">{t("aiConfidence")}</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">{analysisReport.confidence ? (analysisReport.confidence * 100).toFixed(0) + "%" : t("notAvailable")}</p>
                  </div>
                </div>

                {analysisReport.aiSummary && (
                  <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0] mb-4 flex gap-2.5">
                    <Icon icon={Info} className="text-primary-600 flex-shrink-0 mt-0.5" size="sm" />
                    <p className="text-[12px] text-[#334155] leading-relaxed">{analysisReport.aiSummary}</p>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button variant="primary" onClick={proceedToSchedule} className="gap-2 px-6">
                    {t("proceedToSchedule")}
                    <Icon icon={ArrowRight} size="sm" />
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
    </PageContainer>
  );
}
