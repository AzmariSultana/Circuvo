import { WasteCategory } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { analyzeWasteWithGemini, isGeminiConfigured } from "./geminiClient";

const MAX_ANALYSIS_PHOTOS = 3;

const PHOTO_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export interface AnalyzeWasteSubmissionInput {
  pickupRequestId: string;
  requesterId: string;
  photoUrls: string[];
  description: string | null;
}

interface LoadedPhoto {
  buffer: Buffer;
  mimeType: string;
}

async function loadPhotoBuffers(urls: string[]): Promise<LoadedPhoto[]> {
  const loaded: LoadedPhoto[] = [];
  for (const url of urls.slice(0, MAX_ANALYSIS_PHOTOS)) {
    if (!url) continue;
    const extMatch = url.match(/\.([a-zA-Z0-9]+)(?:[\?#]|$)/);
    const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
    const mimeType = PHOTO_MIME_TYPES[ext] || PHOTO_MIME_TYPES["jpg"];

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch image, status: ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      loaded.push({ buffer: Buffer.from(arrayBuffer), mimeType });
    } catch (err) {
      logger.warn({ err, url }, "Could not fetch pickup photo for background AI analysis");
    }
  }
  return loaded;
}

/**
 * Fire-and-forget classification pass for pickups created without going
 * through the Smart Pickup scanner. Only runs category/condition/
 * recyclability classification — the dual value estimate is a separate,
 * user-answered step (see routes/wasteAnalysis.ts's POST /:id/estimate)
 * that needs interactive input and can't be run in the background.
 */
export async function analyzeWasteSubmission(input: AnalyzeWasteSubmissionInput): Promise<void> {
  try {
    if (!isGeminiConfigured()) return;
    if (input.photoUrls.length === 0) return;

    const photos = await loadPhotoBuffers(input.photoUrls);
    if (photos.length === 0) return;

    const result = await analyzeWasteWithGemini({
      description: input.description,
      images: photos.map((p) => ({ mimeType: p.mimeType, data: p.buffer.toString("base64") })),
      categories: Object.values(WasteCategory),
      visionLabels: null,
    });

    const report = await prisma.wasteAnalysisReport.create({
      data: {
        requesterId: input.requesterId,
        photoUrls: input.photoUrls,
        description: input.description,
        suggestedCategory: result.suggestedCategory,
        objectType: result.objectType,
        visualCondition: result.visualCondition,
        visibleDamage: result.visibleDamage,
        confidence: result.confidence,
        aiSummary: result.aiSummary,
        additionalQuestions: result.dynamicQuestions,
        isRecyclable:
          result.recyclabilityLevel === "Highly Recyclable" ||
          result.recyclabilityLevel === "Recyclable" ||
          result.recyclabilityLevel === "Partially Recyclable",
        recyclabilityLevel: result.recyclabilityLevel,
        recyclabilityReason: result.recyclabilityReason,
        preparationTip: result.preparationTip,
        needsAdminReview: result.needsReview,
        reviewReason: result.reviewReason,
      },
    });

    await prisma.pickupRequest.update({
      where: { id: input.pickupRequestId },
      data: { wasteAnalysisId: report.id },
    });
  } catch (err) {
    logger.error({ err, pickupRequestId: input.pickupRequestId }, "Background waste analysis failed");
  }
}
