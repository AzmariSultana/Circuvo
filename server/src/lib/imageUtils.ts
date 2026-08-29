import sharp from "sharp";
import convertHeic from "heic-convert";

/**
 * HEIC/HEIF containers (iPhone's default photo format) start with an
 * ISO-BMFF `ftyp` box whose brand names this compression format. The
 * installed sharp/libvips build can read that metadata but cannot decode
 * the actual HEVC-coded pixels ("compression format not built in"), so we
 * detect it from the raw bytes — not the browser-supplied mimetype, which
 * is frequently empty or wrong for HEIC — and hand it to heic-convert (a
 * pure-WASM decoder with no native/system codec dependency) before sharp
 * ever sees it.
 */
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

export function isHeicBuffer(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  return HEIC_BRANDS.has(buffer.toString("ascii", 8, 12));
}

/** If `buffer` is HEIC/HEIF, returns it re-encoded as JPEG; otherwise returns it unchanged. */
export async function normalizeHeicBuffer(buffer: Buffer): Promise<Buffer> {
  if (!isHeicBuffer(buffer)) return buffer;
  return Buffer.from(await convertHeic({ buffer, format: "JPEG", quality: 0.92 }));
}

/**
 * Sniffs the real format from a file's magic bytes rather than trusting the
 * browser-supplied mimetype (which is frequently empty or wrong, especially
 * for HEIC). Used to reject genuinely unsupported files after upload.
 */
export function detectImageSignature(buffer: Buffer): { ext: string } | null {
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
  if (isHeicBuffer(buffer)) {
    return { ext: "heic" };
  }
  return null;
}

const IMAGE_EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heic",
};
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);

/**
 * Gate for multer's fileFilter, run before the file body is even read — so
 * only the browser-supplied mimetype and filename are available yet, not
 * the actual bytes. Browsers/OSes are inconsistent about the mimetype they
 * report for HEIC (some send "application/octet-stream" or nothing at all),
 * so this also falls back to the file extension. The real format is still
 * verified from the bytes afterward via detectImageSignature above.
 */
export function isAllowedImageUpload(file: { mimetype: string; originalname: string }): boolean {
  if (IMAGE_EXTENSION_BY_MIME[file.mimetype]) return true;
  const ext = file.originalname.split(".").pop()?.toLowerCase();
  return Boolean(ext && IMAGE_EXTENSIONS.has(ext));
}

/**
 * Compresses an image buffer for use in AI analysis and storage.
 *
 * - Converts HEIC/HEIF input to JPEG first (see isHeicBuffer above)
 * - Resizes to at most 1024×1024 (preserving aspect ratio, never upscales)
 * - Converts all formats (PNG, WebP, etc.) to JPEG at 80% quality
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

  const sourceBuffer = await normalizeHeicBuffer(buffer);

  const compressed = await sharp(sourceBuffer)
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
