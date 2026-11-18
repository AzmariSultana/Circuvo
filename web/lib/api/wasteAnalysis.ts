// Client-side API for /api/v1/waste-analysis/*, a standalone feature
// (see server/src/routes/wasteAnalysis.ts): a user uploads a photo, the
// backend classifies it via Gemini and returns the result.
// Reuses auth.ts's authFetch/readCsrfToken/AuthApiError, same pattern as
// lib/api/users.ts.
import { authFetch, readCsrfToken } from "./auth";
import type { WasteCategory } from "@/lib/wasteCategories";

export type { WasteCategory };

export interface WasteAnalysisReport {
  id: string;
  requesterId: string;
  pickupRequestId: string | null;
  photoUrls: string[];
  description: string | null;
  
  suggestedCategory: WasteCategory | null;
  /** { detectedMaterials: string[] }: every sellable material the AI saw. */
  visionLabels?: unknown;
  objectType: string | null;
  visualCondition: string | null;
  visibleDamage: string | null;
  additionalQuestions: string[] | null;
  userAnswers: Record<string, string> | null;
  
  isRecyclable: boolean;
  recyclabilityLevel: string | null;
  recyclabilityReason: string | null;
  preparationTip: string | null;
  confidence: number;
  aiSummary: string | null;
  
  estimatedValueBasis: string | null;
  estimatedScrapValue: number | null;
  estimatedValueMax: number | null;
  estimatedValueMin: number | null;
  
  environmentalImpactStatement: string | null;
  estimatedLandfillDiversionKg: number | null;
  estimatedCo2BenefitKg: number | null;
  
  needsAdminReview: boolean;
  reviewReason: string | null;
  reviewStatus: string | null;
  reviewNotes: string | null;
  
  createdAt: string;
  updatedAt: string;
}

/**
 * POST /api/v1/waste-analysis, uploads photos for classification.
 * `multipart/form-data` with files under the `photos` field name.
 */
export function scanWastePhotos(
  files: File[],
  photoUrls?: string[],
  description?: string,
  language?: string,
): Promise<{ report: WasteAnalysisReport }> {
  const formData = new FormData();
  if (files) {
    for (const file of files) {
      formData.append("photos", file);
    }
  }
  if (photoUrls) {
    for (const url of photoUrls) {
      formData.append("photoUrls", url);
    }
  }
  if (description) {
    formData.append("description", description);
  }
  if (language) {
    formData.append("language", language);
  }
  return authFetch<{ report: WasteAnalysisReport }>("/waste-analysis", {
    method: "POST",
    body: formData,
    headers: { "x-csrf-token": readCsrfToken() },
  });
}