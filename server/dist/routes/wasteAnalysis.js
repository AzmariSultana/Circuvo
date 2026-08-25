"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.wasteAnalysisRouter = void 0;
const express_1 = require("express");
const multer_1 = __importStar(require("multer"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../lib/prisma");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const logger_1 = require("../lib/logger");
const cloudinary_1 = require("../lib/cloudinary");
const imageUtils_1 = require("../lib/imageUtils");
const geminiClient_1 = require("../lib/geminiClient");
exports.wasteAnalysisRouter = (0, express_1.Router)();
const PHOTO_MIME_EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 4;
function detectImageSignature(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { ext: "jpg" };
    }
    if (buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a) {
        return { ext: "png" };
    }
    if (buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP") {
        return { ext: "webp" };
    }
    return null;
}
const photoUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!PHOTO_MIME_EXTENSIONS[file.mimetype]) {
            cb(new Error("UNSUPPORTED_FILE_TYPE"));
            return;
        }
        cb(null, true);
    },
});
function runPhotoUpload(req, res) {
    return new Promise((resolve, reject) => {
        photoUpload.array("photos", MAX_PHOTOS)(req, res, (err) => {
            if (err)
                reject(err);
            else
                resolve();
        });
    });
}
exports.wasteAnalysisRouter.post("/", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (!(0, geminiClient_1.isGeminiConfigured)()) {
        (0, apiResponse_1.sendError)(res, 503, "VISION_NOT_CONFIGURED", "AI Waste recognition is currently unavailable. Please try again later.");
        return;
    }
    if (!(0, cloudinary_1.isCloudinaryConfigured)()) {
        (0, apiResponse_1.sendError)(res, 503, "CLOUDINARY_NOT_CONFIGURED", "Photo upload is currently unavailable. Please try again later.");
        return;
    }
    try {
        await runPhotoUpload(req, res);
    }
    catch (err) {
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_FILE_SIZE") {
            (0, apiResponse_1.sendError)(res, 400, "FILE_TOO_LARGE", "Each photo must be 5MB or smaller.");
            return;
        }
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
            (0, apiResponse_1.sendError)(res, 400, "TOO_MANY_FILES", `You can upload a maximum of ${MAX_PHOTOS} photos.`);
            return;
        }
        if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
            (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
            return;
        }
        throw err;
    }
    const files = req.files;
    const description = req.body.description;
    const photoUrlsRaw = req.body.photoUrls;
    const photoUrls = Array.isArray(photoUrlsRaw) ? photoUrlsRaw : typeof photoUrlsRaw === 'string' ? [photoUrlsRaw] : [];
    if ((!files || files.length === 0) && photoUrls.length === 0) {
        (0, apiResponse_1.sendError)(res, 400, "FILE_REQUIRED", "At least one photo file or photo URL is required.");
        return;
    }
    const geminiImages = [];
    const finalImageUrls = [];
    // 1. Process standard file uploads — compress before encoding to reduce memory
    if (files && files.length > 0) {
        for (const file of files) {
            const signature = detectImageSignature(file.buffer);
            if (!signature) {
                (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
                return;
            }
            const { buffer: compressed, originalBytes, compressedBytes } = await (0, imageUtils_1.compressImage)(file.buffer);
            logger_1.logger.debug({ originalBytes, compressedBytes }, "Compressed upload for Vision AI");
            // Replace the raw buffer so the compressed version is used for Cloudinary too
            file.buffer = compressed;
            geminiImages.push({
                mimeType: "image/jpeg",
                data: compressed.toString("base64"),
            });
        }
    }
    // 2. Process external URLs (e.g. from mobile upload) — compress before encoding
    if (photoUrls.length > 0) {
        for (const url of photoUrls) {
            try {
                const fetchRes = await fetch(url);
                if (!fetchRes.ok)
                    throw new Error(`HTTP error ${fetchRes.status}`);
                const arrayBuffer = await fetchRes.arrayBuffer();
                const rawBuffer = Buffer.from(arrayBuffer);
                const signature = detectImageSignature(rawBuffer);
                if (!signature) {
                    (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
                    return;
                }
                const { buffer: compressed, originalBytes, compressedBytes } = await (0, imageUtils_1.compressImage)(rawBuffer);
                logger_1.logger.debug({ originalBytes, compressedBytes, url }, "Compressed URL image for Vision AI");
                geminiImages.push({
                    mimeType: "image/jpeg",
                    data: compressed.toString("base64"),
                });
                finalImageUrls.push(url);
            }
            catch (err) {
                logger_1.logger.error({ err, url }, "Failed to fetch image from URL for Vision AI");
                (0, apiResponse_1.sendError)(res, 400, "INVALID_PHOTO_URL", "Couldn't process one of the provided photo URLs.");
                return;
            }
        }
    }
    let analysis;
    try {
        analysis = await (0, geminiClient_1.analyzeWasteWithGemini)({
            description: description || null,
            images: geminiImages,
            categories: Object.values(client_1.WasteCategory),
            visionLabels: null,
        });
    }
    catch (err) {
        if (err instanceof geminiClient_1.GeminiApiError) {
            logger_1.logger.error({ err: err.details }, "Gemini API analysis failed");
            (0, apiResponse_1.sendError)(res, 502, "VISION_FAILED", "We couldn't analyze the photos right now. Please try again shortly.");
            return;
        }
        throw err;
    }
    const imageUrls = [...finalImageUrls];
    if (files && files.length > 0) {
        try {
            for (const file of files) {
                const result = await (0, cloudinary_1.uploadImage)(file.buffer, "circuvo/recognitions");
                imageUrls.push(result.url);
            }
        }
        catch (err) {
            logger_1.logger.error({ err }, "Cloudinary waste recognition photo upload failed");
            (0, apiResponse_1.sendError)(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photos. Please try again.");
            return;
        }
    }
    const log = await prisma_1.prisma.wasteAnalysisReport.create({
        data: {
            requesterId: req.user.id,
            photoUrls: imageUrls,
            description: description || null,
            suggestedCategory: analysis.suggestedCategory,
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
    (0, apiResponse_1.sendData)(res, 201, { report: log });
}));
exports.wasteAnalysisRouter.post("/:id/estimate", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { userAnswers } = req.body;
    if (!userAnswers || typeof userAnswers !== 'object') {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "userAnswers object is required.");
        return;
    }
    const existing = await prisma_1.prisma.wasteAnalysisReport.findUnique({
        where: { id: req.params.id },
    });
    if (!existing || existing.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Scan not found.");
        return;
    }
    if (!existing.objectType || !existing.visualCondition || !existing.visibleDamage || !existing.suggestedCategory) {
        (0, apiResponse_1.sendError)(res, 400, "INVALID_STATE", "This scan does not have enough AI data to estimate value.");
        return;
    }
    const prices = await prisma_1.prisma.scrapMarketPrice.findMany();
    const marketPrices = prices.reduce((acc, p) => ({ ...acc, [p.category]: p.pricePerKg }), {});
    let estimate;
    try {
        estimate = await (0, geminiClient_1.estimateWasteValueWithGemini)({
            category: existing.suggestedCategory,
            objectType: existing.objectType,
            visualCondition: existing.visualCondition,
            visibleDamage: existing.visibleDamage,
        }, userAnswers, marketPrices);
    }
    catch (err) {
        if (err instanceof geminiClient_1.GeminiApiError) {
            logger_1.logger.error({ err: err.details }, "Gemini API estimation failed");
            (0, apiResponse_1.sendError)(res, 502, "ESTIMATION_FAILED", "We couldn't estimate the value right now. Please try again shortly.");
            return;
        }
        throw err;
    }
    const updated = await prisma_1.prisma.wasteAnalysisReport.update({
        where: { id: existing.id },
        data: {
            userAnswers,
            estimatedScrapValue: estimate.estimatedScrapValue,
            estimatedValueMin: estimate.estimatedValueMin,
            estimatedValueMax: estimate.estimatedValueMax,
            estimatedValueBasis: estimate.estimatedValueBasis,
            environmentalImpactStatement: estimate.environmentalImpactStatement,
            estimatedLandfillDiversionKg: estimate.estimatedLandfillDiversionKg,
            estimatedCo2BenefitKg: estimate.estimatedCo2BenefitKg,
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { report: updated });
}));
exports.wasteAnalysisRouter.get("/:id", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const report = await prisma_1.prisma.wasteAnalysisReport.findUnique({
        where: { id: req.params.id },
    });
    if (!report || report.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Scan not found.");
        return;
    }
    (0, apiResponse_1.sendData)(res, 200, { scan: report });
}));
exports.wasteAnalysisRouter.get("/", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const logs = await prisma_1.prisma.wasteAnalysisReport.findMany({
        where: { requesterId: req.user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
    });
    (0, apiResponse_1.sendData)(res, 200, { reports: logs });
}));
exports.wasteAnalysisRouter.patch("/:id/correct", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { category } = req.body;
    const validCategories = [
        "PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC", "ORGANIC", "MIXED", "OTHER",
    ];
    if (!category || !validCategories.includes(category)) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "A valid category is required.");
        return;
    }
    const existing = await prisma_1.prisma.wasteAnalysisReport.findUnique({
        where: { id: req.params.id },
    });
    if (!existing || existing.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Scan not found.");
        return;
    }
    const updated = await prisma_1.prisma.wasteAnalysisReport.update({
        where: { id: existing.id },
        data: {
            suggestedCategory: category,
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { report: updated });
}));
