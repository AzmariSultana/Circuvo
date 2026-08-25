"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.compressImage = compressImage;
const sharp_1 = __importDefault(require("sharp"));
/**
 * Compresses an image buffer for use in AI analysis and storage.
 *
 * - Resizes to at most 1024×1024 (preserving aspect ratio, never upscales)
 * - Converts all formats (PNG, WebP, HEIC, etc.) to JPEG at 80% quality
 * - Strips EXIF metadata to reduce size and avoid privacy leakage
 *
 * This dramatically reduces memory pressure compared to passing raw camera
 * photos (~5 MB each) through base64 encoding and Cloudinary upload.
 *
 * @returns A compressed JPEG buffer and its byte length for logging.
 */
async function compressImage(buffer, options = {}) {
    const { maxDimension = 1024, quality = 80 } = options;
    const originalBytes = buffer.length;
    const compressed = await (0, sharp_1.default)(buffer)
        .rotate() // auto-rotate based on EXIF orientation
        .resize(maxDimension, maxDimension, {
        fit: "inside",
        withoutEnlargement: true,
    })
        .jpeg({ quality, mozjpeg: true })
        .withMetadata({ exif: {} }) // strip EXIF but keep colour profile
        .toBuffer();
    return { buffer: compressed, originalBytes, compressedBytes: compressed.length };
}
