"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeWasteSubmission = analyzeWasteSubmission;
const client_1 = require("@prisma/client");
const prisma_1 = require("./prisma");
const logger_1 = require("./logger");
const visionClient_1 = require("./visionClient");
const geminiClient_1 = require("./geminiClient");
const MAX_ANALYSIS_PHOTOS = 3;
const REVIEW_CONFIDENCE_THRESHOLD = 0.6;
const PHOTO_MIME_TYPES = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
};
async function loadPhotoBuffers(urls) {
    const loaded = [];
    for (const url of urls.slice(0, MAX_ANALYSIS_PHOTOS)) {
        if (!url)
            continue;
        // Basic extraction of extension, fallback to jpg if none is found
        const extMatch = url.match(/\.([a-zA-Z0-9]+)(?:[\?#]|$)/);
        const ext = (extMatch ? extMatch[1].toLowerCase() : "jpg");
        const mimeType = PHOTO_MIME_TYPES[ext] || PHOTO_MIME_TYPES["jpg"];
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch image, status: ${response.status}`);
            }
            const arrayBuffer = await response.arrayBuffer();
            loaded.push({ buffer: Buffer.from(arrayBuffer), mimeType });
        }
        catch (err) {
            logger_1.logger.warn({ err, url }, "Could not fetch uploaded waste photo for AI analysis");
        }
    }
    return loaded;
}
async function analyzeWasteSubmission(input) {
    try {
        if (!(0, geminiClient_1.isGeminiConfigured)())
            return;
        if (input.photoUrls.length === 0 && !input.description?.trim())
            return;
        const photos = await loadPhotoBuffers(input.photoUrls);
        let visionLabels = null;
        if (photos[0] && (0, visionClient_1.isVisionConfigured)()) {
            try {
                visionLabels = await (0, visionClient_1.detectLabels)(photos[0].buffer);
            }
            catch (err) {
                logger_1.logger.warn({ err }, "Vision label detection failed during waste analysis; continuing with Gemini only");
            }
        }
        const result = await (0, geminiClient_1.analyzeWasteWithGemini)({
            description: input.description,
            images: photos.map((p) => ({ mimeType: p.mimeType, data: p.buffer.toString("base64") })),
            categories: Object.values(client_1.WasteCategory),
            visionLabels,
        });
        const needsAdminReview = result.needsReview || !result.suggestedCategory || result.confidence < REVIEW_CONFIDENCE_THRESHOLD;
        await prisma_1.prisma.wasteAnalysisReport.create({
            data: {
                ...(input.pickupRequestId ? { pickupRequest: { connect: { id: input.pickupRequestId } } } : {}),
                requesterId: input.requesterId,
                photoUrls: input.photoUrls,
                description: input.description,
                visionLabels: visionLabels ? visionLabels : client_1.Prisma.JsonNull,
                suggestedCategory: result.suggestedCategory,
                objectType: result.objectType,
                visualCondition: result.visualCondition,
                visibleDamage: result.visibleDamage,
                confidence: result.confidence,
                aiSummary: result.aiSummary,
                additionalQuestions: result.dynamicQuestions,
                isRecyclable: result.recyclabilityLevel === "Highly Recyclable" || result.recyclabilityLevel === "Recyclable" || result.recyclabilityLevel === "Partially Recyclable",
                recyclabilityLevel: result.recyclabilityLevel,
                recyclabilityReason: result.recyclabilityReason,
                preparationTip: result.preparationTip,
                needsAdminReview,
                reviewReason: needsAdminReview ? (result.reviewReason ?? "Low-confidence or unrecognized classification") : null,
            },
        });
    }
    catch (err) {
        logger_1.logger.error({ err, pickupRequestId: input.pickupRequestId, bulkRequestId: input.bulkRequestId }, "Waste analysis failed");
    }
}
