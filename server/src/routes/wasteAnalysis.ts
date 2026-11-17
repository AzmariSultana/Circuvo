import { aiDailyQuota } from "../middleware/security";
import { Router, type Request, type Response } from "express";
import multer, { MulterError } from "multer";
import { Prisma, WasteCategory } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { logger } from "../lib/logger";
import { getMaterials } from "../lib/materials";
import { getSellableCategories } from "../lib/catalog";
import { uploadImage, isCloudinaryConfigured } from "../lib/cloudinary";
import { compressImage, detectImageSignature, isAllowedImageUpload } from "../lib/imageUtils";
import {
  analyzeWasteWithGemini,
  estimateWasteValueWithGemini,
  isGeminiConfigured,
  GeminiApiError,
  type GeminiImageInput,
  type AnalysisLanguage,
} from "../lib/geminiClient";

function resolveLanguage(value: unknown): AnalysisLanguage {
  return value === "bn" ? "bn" : "en";
}

export const wasteAnalysisRouter = Router();
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 4;

// photoUrls only ever come from our own Cloudinary uploads (the mobile-upload
// flow), restrict server-side fetches to that host so a client can't make
// the server issue requests to internal services or cloud metadata endpoints.
const ALLOWED_PHOTO_URL_HOSTS = new Set(["res.cloudinary.com"]);

function isAllowedPhotoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && ALLOWED_PHOTO_URL_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageUpload(file)) {
      cb(new Error("UNSUPPORTED_FILE_TYPE"));
      return;
    }
    cb(null, true);
  },
});

function runPhotoUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    photoUpload.array("photos", MAX_PHOTOS)(req, res, (err: unknown) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

wasteAnalysisRouter.post(
  "/",
  requireAuth,
  aiDailyQuota,
  requireCsrf,
  asyncHandler(async (req, res) => {
    if (!isGeminiConfigured()) {
      sendError(
        res,
        503,
        "VISION_NOT_CONFIGURED",
        "AI Waste recognition is currently unavailable. Please try again later.",
      );
      return;
    }

    if (!isCloudinaryConfigured()) {
      sendError(
        res,
        503,
        "CLOUDINARY_NOT_CONFIGURED",
        "Photo upload is currently unavailable. Please try again later.",
      );
      return;
    }

    try {
      await runPhotoUpload(req, res);
    } catch (err) {
      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        sendError(res, 400, "FILE_TOO_LARGE", "Each photo must be 5MB or smaller.", { maxMb: 5 });
        return;
      }
      if (err instanceof MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
        sendError(res, 400, "TOO_MANY_FILES", `You can upload a maximum of ${MAX_PHOTOS} photos.`, { max: MAX_PHOTOS });
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
        return;
      }
      throw err;
    }

    const files = req.files as Express.Multer.File[] | undefined;
    const description = typeof req.body.description === "string" ? req.body.description.trim().slice(0, 1000) : undefined;
    const language = resolveLanguage(req.body.language);
    const photoUrlsRaw = req.body.photoUrls;
    const photoUrls = Array.isArray(photoUrlsRaw) ? photoUrlsRaw : typeof photoUrlsRaw === 'string' ? [photoUrlsRaw] : [];

    if ((!files || files.length === 0) && photoUrls.length === 0) {
      sendError(
        res,
        400,
        "FILE_REQUIRED",
        "At least one photo file or photo URL is required.",
      );
      return;
    }

    const geminiImages: GeminiImageInput[] = [];
    const finalImageUrls: string[] = [];

    // 1. Process standard file uploads, compress before encoding to reduce memory
    if (files && files.length > 0) {
      for (const file of files) {
        const signature = detectImageSignature(file.buffer);
        if (!signature) {
          sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
          return;
        }
        const { buffer: compressed, originalBytes, compressedBytes } = await compressImage(file.buffer);
        logger.debug({ originalBytes, compressedBytes }, "Compressed upload for Vision AI");
        // Replace the raw buffer so the compressed version is used for Cloudinary too
        file.buffer = compressed;
        geminiImages.push({
          mimeType: "image/jpeg",
          data: compressed.toString("base64"),
        });
      }
    }

    // 2. Process external URLs (e.g. from mobile upload), compress before encoding
    if (photoUrls.length > 0) {
      for (const url of photoUrls) {
        if (!isAllowedPhotoUrl(url)) {
          logger.warn({ url }, "Rejected photoUrl outside the allowed host allowlist");
          sendError(res, 400, "INVALID_PHOTO_URL", "Couldn't process one of the provided photo URLs.");
          return;
        }
        try {
          const fetchRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
          if (!fetchRes.ok) throw new Error(`HTTP error ${fetchRes.status}`);
          const arrayBuffer = await fetchRes.arrayBuffer();
          const rawBuffer = Buffer.from(arrayBuffer);

          const signature = detectImageSignature(rawBuffer);
          if (!signature) {
            sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
            return;
          }

          const { buffer: compressed, originalBytes, compressedBytes } = await compressImage(rawBuffer);
          logger.debug({ originalBytes, compressedBytes, url }, "Compressed URL image for Vision AI");

          geminiImages.push({
            mimeType: "image/jpeg",
            data: compressed.toString("base64"),
          });
          finalImageUrls.push(url);
        } catch (err) {
          logger.error({ err, url }, "Failed to fetch image from URL for Vision AI");
          sendError(res, 400, "INVALID_PHOTO_URL", "Couldn't process one of the provided photo URLs.");
          return;
        }
      }
    }

    // The AI may only name what a household can sell today (same rule as the sell page tiles).
    const [allMaterials, sellable] = await Promise.all([getMaterials(), getSellableCategories()]);
    const materials = allMaterials
      .filter((m) => m.isActive && m.family !== "ORGANIC" && sellable.has(m.family) && m.pricePerKgMin != null && m.pricePerKgMax != null)
      .map((m) => ({ key: m.key, nameEn: m.nameEn }));

    let analysis;
    try {
      analysis = await analyzeWasteWithGemini({
        description: description || null,
        images: geminiImages,
        categories: Object.values(WasteCategory),
        materials,
        language,
      });
    } catch (err) {
      if (err instanceof GeminiApiError) {
        logger.error({ err: err.details }, "Gemini API analysis failed");
        sendError(
          res,
          502,
          "VISION_FAILED",
          "We couldn't analyze the photos right now. Please try again shortly.",
        );
        return;
      }
      throw err;
    }
    
    const imageUrls: string[] = [...finalImageUrls];
    if (files && files.length > 0) {
      try {
        for (const file of files) {
          const result = await uploadImage(file.buffer, "circuvo/recognitions");
          imageUrls.push(result.url);
        }
      } catch (err) {
        logger.error({ err }, "Cloudinary waste recognition photo upload failed");
        sendError(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photos. Please try again.");
        return;
      }
    }

    const log = await prisma.wasteAnalysisReport.create({
      data: {
        requesterId: req.user!.id,
        photoUrls: imageUrls,
        description: description || null,
        
        suggestedCategory: analysis.suggestedCategory,
        visionLabels: { detectedMaterials: analysis.detectedMaterials },
        objectType: analysis.objectType,
        confidence: analysis.confidence,
        
        visualCondition: analysis.visualCondition,
        visibleDamage: analysis.visibleDamage,
        aiSummary: analysis.aiSummary,
        
        additionalQuestions: analysis.dynamicQuestions,
        
        isRecyclable: analysis.recyclabilityLevel === "Highly Recyclable" || analysis.recyclabilityLevel === "Recyclable" || analysis.recyclabilityLevel === "Partially Recyclable",
        recyclabilityLevel: analysis.recyclabilityLevel,
        recyclabilityReason: analysis.recyclabilityReason,
        preparationTip: analysis.preparationTip,

        needsAdminReview: analysis.needsReview,
        reviewReason: analysis.reviewReason,
      },
    });

    sendData(res, 201, { report: log });
  }),
);

wasteAnalysisRouter.post(
  "/:id/estimate",
  requireAuth,
  aiDailyQuota,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { userAnswers } = req.body;
    if (!userAnswers || typeof userAnswers !== 'object') {
      sendError(res, 400, "VALIDATION_ERROR", "userAnswers object is required.");
      return;
    }
    const language = resolveLanguage(req.body.language);

    const existing = await prisma.wasteAnalysisReport.findUnique({
      where: { id: req.params.id },
    });
    if (!existing || existing.requesterId !== req.user!.id) {
      sendError(res, 404, "NOT_FOUND", "Scan not found.");
      return;
    }

    if (!existing.objectType || !existing.visualCondition || !existing.visibleDamage || !existing.suggestedCategory) {
      sendError(res, 400, "INVALID_STATE", "This scan does not have enough AI data to estimate value.");
      return;
    }

    const prices = await prisma.scrapMarketPrice.findMany();
    const marketPrices = prices.reduce(
      (acc, p) => ({ ...acc, [p.category]: { min: p.pricePerKgMin, max: p.pricePerKgMax } }),
      {} as Record<string, { min: number; max: number }>,
    );

    let estimate;
    try {
      estimate = await estimateWasteValueWithGemini({
        category: existing.suggestedCategory,
        objectType: existing.objectType,
        visualCondition: existing.visualCondition,
        visibleDamage: existing.visibleDamage,
      }, userAnswers, marketPrices, language);
    } catch (err) {
      if (err instanceof GeminiApiError) {
        logger.error({ err: err.details }, "Gemini API estimation failed");
        sendError(
          res,
          502,
          "ESTIMATION_FAILED",
          "We couldn't estimate the value right now. Please try again shortly.",
        );
        return;
      }
      throw err;
    }

    const updated = await prisma.wasteAnalysisReport.update({
      where: { id: existing.id },
      data: {
        userAnswers,
        estimatedScrapValue: estimate.estimatedScrapValue,
        estimatedValueMin: estimate.estimatedValueMin,
        estimatedValueMax: estimate.estimatedValueMax,
        estimatedValueBasis: estimate.estimatedValueBasis,
        environmentalImpactStatement: estimate.environmentalImpactStatement,
        estimatedLandfillDiversionKg: estimate.estimatedLandfillDiversionKg,
        // Unverified carbon figures are never stored or shown.
        estimatedCo2BenefitKg: null,
      },
    });

    sendData(res, 200, { report: updated });
  }),
);

wasteAnalysisRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const report = await prisma.wasteAnalysisReport.findUnique({
      where: { id: req.params.id },
    });
    if (!report || report.requesterId !== req.user!.id) {
      sendError(res, 404, "NOT_FOUND", "Scan not found.");
      return;
    }
    sendData(res, 200, { scan: report });
  }),
);

wasteAnalysisRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const logs = await prisma.wasteAnalysisReport.findMany({
      where: { requesterId: req.user!.id },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(logs, query.limit);
    sendPaginated(res, 200, items, nextCursor);
  }),
);

