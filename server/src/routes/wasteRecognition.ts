import { Router, type Request, type Response } from "express";
import multer, { MulterError } from "multer";
import { Prisma, WasteCategory } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { logger } from "../lib/logger";
import { isVisionConfigured } from "../lib/visionClient";
import { uploadImage, isCloudinaryConfigured } from "../lib/cloudinary";
import { getCategoryDefaults } from "../lib/wasteLabelMapping";
import {
  analyzeStandaloneWasteItemWithGemini,
  estimateWasteValueWithGemini,
  isGeminiConfigured,
  GeminiApiError,
  type GeminiImageInput,
} from "../lib/geminiClient";

export const wasteRecognitionRouter = Router();
const PHOTO_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 4;

function detectImageSignature(buffer: Buffer): { ext: string } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { ext: "webp" };
  }
  return null;
}

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!PHOTO_MIME_EXTENSIONS[file.mimetype]) {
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

wasteRecognitionRouter.post(
  "/",
  requireAuth,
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
        sendError(res, 400, "FILE_TOO_LARGE", "Each photo must be 5MB or smaller.");
        return;
      }
      if (err instanceof MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
        sendError(res, 400, "TOO_MANY_FILES", `You can upload a maximum of ${MAX_PHOTOS} photos.`);
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
        return;
      }
      throw err;
    }

    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      sendError(
        res,
        400,
        "FILE_REQUIRED",
        "At least one photo file is required (multipart field name: photos).",
      );
      return;
    }

    const geminiImages: GeminiImageInput[] = [];
    for (const file of files) {
      const signature = detectImageSignature(file.buffer);
      if (!signature) {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
        return;
      }
      geminiImages.push({
        mimeType: file.mimetype,
        data: file.buffer.toString("base64"),
      });
    }

    let analysis;
    try {
      analysis = await analyzeStandaloneWasteItemWithGemini(geminiImages, Object.values(WasteCategory));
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
    
    const imageUrls: string[] = [];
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

    const log = await prisma.wasteRecognitionLog.create({
      data: {
        userId: req.user!.id,
        imageUrl: imageUrls[0], // Keep for backward compatibility
        imageUrls: imageUrls,
        detectedCategory: analysis.category,
        isRecyclable: analysis.recyclabilityLevel === "Highly Recyclable" || analysis.recyclabilityLevel === "Recyclable" || analysis.recyclabilityLevel === "Partially Recyclable",
        confidence: analysis.confidence,
        rawLabels: Prisma.JsonNull, // We are no longer using Vision API raw labels
        preparationTip: analysis.preparationInstructions,
        
        objectType: analysis.objectType,
        visualCondition: analysis.visualCondition,
        visibleDamage: analysis.visibleDamage,
        additionalQuestions: analysis.dynamicQuestions,
        recyclabilityLevel: analysis.recyclabilityLevel,
        recyclabilityReason: analysis.recyclabilityReason,
      },
    });

    sendData(res, 201, { scan: log });
  }),
);

wasteRecognitionRouter.post(
  "/:id/estimate",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { userAnswers } = req.body;
    if (!userAnswers || typeof userAnswers !== 'object') {
      sendError(res, 400, "VALIDATION_ERROR", "userAnswers object is required.");
      return;
    }

    const existing = await prisma.wasteRecognitionLog.findUnique({
      where: { id: req.params.id },
    });
    if (!existing || existing.userId !== req.user!.id) {
      sendError(res, 404, "NOT_FOUND", "Scan not found.");
      return;
    }

    if (!existing.objectType || !existing.visualCondition || !existing.visibleDamage) {
      sendError(res, 400, "INVALID_STATE", "This scan does not have enough AI data to estimate value.");
      return;
    }

    let estimate;
    try {
      estimate = await estimateWasteValueWithGemini({
        category: existing.detectedCategory,
        objectType: existing.objectType,
        visualCondition: existing.visualCondition,
        visibleDamage: existing.visibleDamage,
      }, userAnswers);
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

    const updated = await prisma.wasteRecognitionLog.update({
      where: { id: existing.id },
      data: {
        userAnswers,
        estimatedValueMin: estimate.estimatedValueMin,
        estimatedValueMax: estimate.estimatedValueMax,
        estimatedValueBasis: estimate.estimatedValueBasis,
        environmentalImpactStatement: estimate.environmentalImpactStatement,
        estimatedLandfillDiversionKg: estimate.estimatedLandfillDiversionKg,
        estimatedCo2BenefitKg: estimate.estimatedCo2BenefitKg,
      },
    });

    sendData(res, 200, { scan: updated });
  }),
);

wasteRecognitionRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const logs = await prisma.wasteRecognitionLog.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    sendData(res, 200, { scans: logs });
  }),
);

wasteRecognitionRouter.patch(
  "/:id/correct",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { category } = req.body as { category?: string };
    const validCategories = [
      "PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC", "ORGANIC", "MIXED", "OTHER",
    ];
    if (!category || !validCategories.includes(category)) {
      sendError(res, 400, "VALIDATION_ERROR", "A valid category is required.");
      return;
    }

    const existing = await prisma.wasteRecognitionLog.findUnique({
      where: { id: req.params.id },
    });
    if (!existing || existing.userId !== req.user!.id) {
      sendError(res, 404, "NOT_FOUND", "Scan not found.");
      return;
    }

    const defaults = getCategoryDefaults(category as never);
    const updated = await prisma.wasteRecognitionLog.update({
      where: { id: existing.id },
      data: {
        detectedCategory: category as never,
        isRecyclable: defaults.isRecyclable,
        preparationTip: defaults.preparationTip,
      },
    });

    sendData(res, 200, { scan: updated });
  }),
);