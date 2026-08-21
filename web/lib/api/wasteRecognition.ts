// Client-side API for /api/v1/waste-recognition/* — a standalone feature
// (see server/src/routes/wasteRecognition.ts): a user uploads a photo, the
// backend classifies it via Google Cloud Vision and returns the result.
// Reuses auth.ts's authFetch/readCsrfToken/AuthApiError, same pattern as
// lib/api/users.ts.
import { authFetch, readCsrfToken } from "./auth";

export type WasteCategory =
  | "PLASTIC"
  | "PAPER"
  | "METAL"
  | "GLASS"
  | "ELECTRONIC"
  | "ORGANIC"
  | "MIXED"
  | "OTHER";

export interface WasteScan {
  id: string;
  userId: string;
  imageUrl: string;
  imageUrls: string[];
  detectedCategory: WasteCategory;
  isRecyclable: boolean;
  confidence: number;
  rawLabels: any; // Kept for legacy support
  preparationTip: string | null;
  createdAt: string;

  // New Vision AI fields
  objectType: string | null;
  visualCondition: string | null;
  visibleDamage: string | null;
  additionalQuestions: string[] | null;
  userAnswers: Record<string, string> | null;
  estimatedValueMin: number | null;
  estimatedValueMax: number | null;
  estimatedValueBasis: string | null;

  environmentalImpactStatement: string | null;
  estimatedLandfillDiversionKg: number | null;
  estimatedCo2BenefitKg: number | null;

  recyclabilityLevel: string | null;
  recyclabilityReason: string | null;
}

/**
 * POST /api/v1/waste-recognition — uploads photos for classification.
 * `multipart/form-data` with files under the `photos` field name.
 */
export function scanWastePhotos(files: File[]): Promise<{ scan: WasteScan }> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("photos", file);
  }
  return authFetch<{ scan: WasteScan }>("/waste-recognition", {
    method: "POST",
    body: formData,
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/**
 * POST /api/v1/waste-recognition/:id/estimate — user submits answers to
 * dynamic questions for final value estimation.
 */
export function estimateWasteValue(
  id: string,
  userAnswers: Record<string, string>,
): Promise<{ scan: WasteScan }> {
  return authFetch<{ scan: WasteScan }>(`/waste-recognition/${id}/estimate`, {
    method: "POST",
    body: JSON.stringify({ userAnswers }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/**
 * PATCH /api/v1/waste-recognition/:id/correct — user manually corrects a
 * scan's category.
 */
export function correctWasteScan(
  id: string,
  category: WasteCategory,
): Promise<{ scan: WasteScan }> {
  return authFetch<{ scan: WasteScan }>(`/waste-recognition/${id}/correct`, {
    method: "PATCH",
    body: JSON.stringify({ category }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/** GET /api/v1/waste-recognition — the current user's own scan history. */
export function getMyWasteScans(): Promise<{ scans: WasteScan[] }> {
  return authFetch<{ scans: WasteScan[] }>("/waste-recognition", { method: "GET" });
}