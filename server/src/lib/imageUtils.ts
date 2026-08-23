import sharp from "sharp";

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
export async function compressImage(
  buffer: Buffer,
  options: { maxDimension?: number; quality?: number } = {},
): Promise<{ buffer: Buffer; originalBytes: number; compressedBytes: number }> {
  const { maxDimension = 1024, quality = 80 } = options;
  const originalBytes = buffer.length;

  const compressed = await sharp(buffer)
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
