import { appendFile, request, type UploadFile } from "./client";
import type { WasteCategory } from "./pickups";
import type { Paginated, PageParams } from "./types";

/** Gemini-backed photo analysis (server/src/routes/wasteAnalysis.ts). */
export interface WasteAnalysisReport {
  id: string;
  photoUrls: string[];
  description: string | null;
  suggestedCategory: WasteCategory | null;
  objectType: string | null;
  visualCondition: string | null;
  visibleDamage: string | null;
  /** Follow-up questions the model needs answered before estimating value. */
  additionalQuestions: string[] | null;
  userAnswers: Record<string, string> | null;
  isRecyclable: boolean;
  recyclabilityLevel: string | null;
  recyclabilityReason: string | null;
  preparationTip: string | null;
  confidence: number;
  aiSummary: string | null;
  estimatedValueMin: number | null;
  estimatedValueMax: number | null;
  estimatedValueBasis: string | null;
  environmentalImpactStatement: string | null;
  estimatedLandfillDiversionKg: number | null;
  estimatedCo2BenefitKg: number | null;
  needsAdminReview: boolean;
  createdAt: string;
}

export async function scanWaste(files: UploadFile[], description?: string): Promise<WasteAnalysisReport> {
  const form = new FormData();
  for (const file of files) await appendFile(form, "photos", file);
  if (description) form.append("description", description);
  form.append("language", "en");
  const { report } = await request<{ report: WasteAnalysisReport }>("/waste-analysis", { method: "POST", body: form });
  return report;
}

export async function estimateWaste(reportId: string, userAnswers: Record<string, string>): Promise<WasteAnalysisReport> {
  const { report } = await request<{ report: WasteAnalysisReport }>(`/waste-analysis/${encodeURIComponent(reportId)}/estimate`, {
    method: "POST",
    body: { userAnswers, language: "en" },
  });
  return report;
}

export async function getWasteScan(reportId: string): Promise<WasteAnalysisReport> {
  const { scan } = await request<{ scan: WasteAnalysisReport }>(`/waste-analysis/${encodeURIComponent(reportId)}`);
  return scan;
}

export const listWasteScans = (params?: PageParams) =>
  request<Paginated<WasteAnalysisReport>>("/waste-analysis", { query: { ...params } });
