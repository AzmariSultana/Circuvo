// Client-side API for /api/v1/waste-analysis/* — a standalone feature
// (see server/src/routes/wasteAnalysis.ts): a user uploads a photo, the
// backend classifies it via Google Cloud Vision and returns the result.
// Reuses auth.ts's authFetch/readCsrfToken/AuthApiError, same pattern as
// lib/api/users.ts.
import { authFetch, readCsrfToken } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export type WasteCategory =
  | "PLASTIC"
  | "PAPER"
  | "METAL"
  | "GLASS"
  | "ELECTRONIC"
  | "ORGANIC"
  | "MIXED"
  | "OTHER";

export interface WasteAnalysisReport {
  id: string;
  requesterId: string;
  pickupRequestId: string | null;
  bulkRequestId: string | null;
  photoUrls: string[];
  description: string | null;
  
  suggestedCategory: WasteCategory | null;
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
 * POST /api/v1/waste-analysis — uploads photos for classification.
 * `multipart/form-data` with files under the `photos` field name.
 */
export function scanWastePhotos(files: File[], photoUrls?: string[], description?: string): Promise<{ report: WasteAnalysisReport }> {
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
  return authFetch<{ report: WasteAnalysisReport }>("/waste-analysis", {
    method: "POST",
    body: formData,
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/**
 * POST /api/v1/waste-analysis/:id/estimate — user submits answers to
 * dynamic questions for final value estimation.
 */
export function estimateWasteValue(
  id: string,
  userAnswers: Record<string, string>,
): Promise<{ report: WasteAnalysisReport }> {
  return authFetch<{ report: WasteAnalysisReport }>(`/waste-analysis/${id}/estimate`, {
    method: "POST",
    body: JSON.stringify({ userAnswers }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/**
 * PATCH /api/v1/waste-analysis/:id/correct — user manually corrects a
 * scan's category.
 */
export function correctWasteScan(
  id: string,
  category: WasteCategory,
): Promise<{ report: WasteAnalysisReport }> {
  return authFetch<{ report: WasteAnalysisReport }>(`/waste-analysis/${id}/correct`, {
    method: "PATCH",
    body: JSON.stringify({ category }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/** GET /api/v1/waste-analysis/:id — gets a specific scan report. */
export function getWasteScanById(id: string): Promise<{ scan: WasteAnalysisReport }> {
  return authFetch<{ scan: WasteAnalysisReport }>(`/waste-analysis/${id}`, { 
    method: "GET",
    cache: "no-store"
  });
}

/** GET /api/v1/waste-analysis — the current user's own scan history. */
export function getMyWasteScans(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<WasteAnalysisReport>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(`/waste-analysis${query ? `?${query}` : ""}`, {
    method: "GET",
    cache: "no-store",
  });
}