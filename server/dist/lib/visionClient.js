"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VisionApiError = void 0;
exports.isVisionConfigured = isVisionConfigured;
exports.detectLabels = detectLabels;
// Thin wrapper around the Google Cloud Vision REST API (label detection).
// Deliberately a plain fetch() call against the REST endpoint with an API
// key (see server.env.example: GOOGLE_VISION_API_KEY) rather than the
// @google-cloud/vision SDK, which expects a service-account JSON credential
// file — a heavier setup than this project needs for a single label-
// detection call. Mirrors the "server-side only, never exposed to the
// browser" pattern already used for GOOGLE_MAPS_SERVER_API_KEY (see
// lib/geocoding.ts).
const env_1 = require("./env");
const logger_1 = require("./logger");
class VisionApiError extends Error {
    constructor(message, details) {
        super(message);
        this.details = details;
        this.name = "VisionApiError";
    }
}
exports.VisionApiError = VisionApiError;
function isVisionConfigured() {
    return Boolean(env_1.env.GOOGLE_VISION_API_KEY);
}
/**
 * Sends an image buffer to the Vision API's label detection feature and
 * returns the raw label list, sorted by confidence (highest first, as the
 * API already returns them). Throws VisionApiError on any upstream failure
 * (bad key, quota exceeded, malformed image) — callers should catch this
 * distinctly from validation errors, same pattern as
 * GeocodingResolutionError in lib/geocoding.ts.
 */
async function detectLabels(imageBuffer) {
    if (!isVisionConfigured()) {
        throw new VisionApiError("GOOGLE_VISION_API_KEY is not configured", null);
    }
    const base64Image = imageBuffer.toString("base64");
    const response = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${env_1.env.GOOGLE_VISION_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            requests: [
                {
                    image: { content: base64Image },
                    features: [{ type: "LABEL_DETECTION", maxResults: 10 }],
                },
            ],
        }),
    });
    if (!response.ok) {
        const body = await response.text();
        logger_1.logger.error({ status: response.status, body }, "Vision API request failed");
        throw new VisionApiError("Vision API request failed", { status: response.status, body });
    }
    const data = (await response.json());
    const result = data?.responses?.[0];
    if (result?.error) {
        logger_1.logger.error({ err: result.error }, "Vision API returned an error");
        throw new VisionApiError("Vision API returned an error", result.error);
    }
    const annotations = result?.labelAnnotations ?? [];
    return annotations.map((a) => ({ description: a.description, score: a.score }));
}
