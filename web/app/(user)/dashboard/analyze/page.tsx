"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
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
      // Empty array for files because WastePhotoUpload already uploads them and provides URLs
      const data = await scanWastePhotos([], photoUrls, wasteDescription);
      setAnalysisReport(data.report);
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
    <PageContainer className="py-8 lg:py-10 max-w-4xl">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <div className="flex flex-col gap-6 animate-slide-up">
        {!analysisReport ? (
          <Card className="p-0 bg-white rounded-3xl shadow-sm border border-neutral-200 transition-all overflow-hidden relative">
            <div className="p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div className="flex items-center gap-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-50 to-emerald-50 text-primary-600 ring-1 ring-primary-100 shadow-inner">
                    <Icon icon={Camera} size="lg" className="drop-shadow-sm" />
                  </div>
                  <div>
                    <h2 className="font-heading text-h3 text-neutral-900 tracking-tight">{t("uploadPhotosTitle")}</h2>
                    <p className="mt-1 text-body-sm text-neutral-500">{t("uploadPhotosSubtitle")}</p>
                  </div>
                </div>
              </div>

              <div className="bg-neutral-50/30 p-2 rounded-2xl border border-neutral-100">
                <WastePhotoUpload value={photoUrls} onChange={setPhotoUrls} onDescriptionChange={setWasteDescription} disabled={isSubmitting} />
              </div>

              <div className="mt-8">
                <label className="text-sm font-semibold tracking-wide text-neutral-700 mb-2.5 block uppercase">{t("descriptionLabel")}</label>
                <textarea
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-5 py-4 text-body text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all resize-none shadow-sm"
                  rows={3}
                  placeholder={t("descriptionPlaceholder")}
                  value={wasteDescription}
                  onChange={(e) => setWasteDescription(e.target.value)}
                  disabled={isSubmitting}
                  maxLength={1000}
                />
              </div>
            </div>
            
            <div className="px-6 py-5 md:px-8 bg-neutral-50 border-t border-neutral-100 flex flex-col sm:flex-row justify-end gap-3 items-center">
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
                  "w-full sm:w-auto gap-2 shadow-md border-0 transition-all",
                  photoUrls.length > 0 && !isSubmitting
                    ? "bg-gradient-to-r from-primary-600 to-emerald-600 hover:from-primary-700 hover:to-emerald-700 hover:shadow-lg hover:-translate-y-0.5 text-white"
                    : "bg-primary-600"
                )}
              >
                {isSubmitting ? t("analyzing") : t("analyzeWaste")}
                {!isSubmitting && <Icon icon={Zap} size="sm" className={cn(photoUrls.length > 0 && "animate-pulse")} />}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="flex flex-col gap-6">
            <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-success-200 bg-success-50/30">
              <div className="flex items-center gap-4 mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-600">
                  <Icon icon={CheckCircle2} size="md" />
                </div>
                <div>
                  <h2 className="text-h3 font-bold text-success-900">{t("completeTitle")}</h2>
                  <p className="text-body-sm text-success-700">{t("completeSubtitle")}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-white p-4 rounded-xl border border-success-100">
                  <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1">{t("suggestedCategory")}</p>
                  <p className="text-body font-bold text-neutral-900">{analysisReport.suggestedCategory ? (tCats.has(`${analysisReport.suggestedCategory}.label`) ? tCats(`${analysisReport.suggestedCategory}.label` as any) : analysisReport.suggestedCategory) : t("unknown")}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-success-100">
                  <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1">{t("objectType")}</p>
                  <p className="text-body font-bold text-neutral-900">{analysisReport.objectType || t("unknown")}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-success-100">
                  <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1">{t("condition")}</p>
                  <p className="text-body font-bold text-neutral-900">{analysisReport.visualCondition || t("notAvailable")}</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-success-100">
                  <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1">{t("aiConfidence")}</p>
                  <p className="text-body font-bold text-neutral-900">{analysisReport.confidence ? (analysisReport.confidence * 100).toFixed(0) + "%" : t("notAvailable")}</p>
                </div>
              </div>

              {analysisReport.aiSummary && (
                <div className="bg-white p-4 rounded-xl border border-success-100 mb-6 flex gap-3">
                  <Icon icon={Info} className="text-primary-600 flex-shrink-0 mt-0.5" />
                  <p className="text-body-sm text-neutral-700 leading-relaxed">{analysisReport.aiSummary}</p>
                </div>
              )}

              <div className="flex justify-end">
                <Button variant="primary" onClick={proceedToSchedule} className="gap-2 px-8">
                  {t("proceedToSchedule")}
                  <Icon icon={ArrowRight} size="sm" />
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
