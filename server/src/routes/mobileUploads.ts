import { Router, type Request, type Response } from "express";
import crypto from "crypto";
import multer, { MulterError } from "multer";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { uploadImage, isCloudinaryConfigured } from "../lib/cloudinary";
import { compressImage } from "../lib/imageUtils";
import { logger } from "../lib/logger";
import { MobileUploadStatus } from "@prisma/client";
import { photoDailyQuota, uploadRateLimiter } from "../middleware/security";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 4;
const ALLOWED_PHOTO_MIMETYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",   // iPhone default format
  "image/heif",   // iPhone HEIF variant
  "image/gif",
  "image/bmp",
]);

const ALLOWED_PHOTO_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "bmp"]);

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES },
  fileFilter: (_req, file, cb) => {
    // Phones are inconsistent about the mimetype they report for HEIC/HEIF —
    // some send "application/octet-stream" or nothing at all — so fall back
    // to the file extension rather than rejecting outright.
    if (ALLOWED_PHOTO_MIMETYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    const ext = file.originalname.split(".").pop()?.toLowerCase();
    if (ext && ALLOWED_PHOTO_EXTENSIONS.has(ext)) {
      cb(null, true);
      return;
    }
    cb(new Error("UNSUPPORTED_FILE_TYPE"));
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

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export const mobileUploadsRouter = Router();

// Generate a new mobile upload session
mobileUploadsRouter.post(
  "/",
  requireAuth,
  photoDailyQuota,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    // Generate a secure 32-byte token
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    
    // Expires in 30 minutes
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const session = await prisma.mobileUploadSession.create({
      data: {
        tokenHash,
        userId: req.user!.id,
        expiresAt,
        status: MobileUploadStatus.PENDING,
      },
    });

    sendData(res, 201, { id: session.id, token });
  })
);

// Check session status from desktop
mobileUploadsRouter.get(
  "/:id/status",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const session = await prisma.mobileUploadSession.findUnique({
      where: { id: req.params.id },
    });

    if (!session || session.userId !== req.user!.id) {
      sendError(res, 404, "NOT_FOUND", "Session not found");
      return;
    }

    if (session.status === MobileUploadStatus.PENDING && session.expiresAt < new Date()) {
      await prisma.mobileUploadSession.update({
        where: { id: session.id },
        data: { status: MobileUploadStatus.EXPIRED },
      });
      session.status = MobileUploadStatus.EXPIRED;
    }

    sendData(res, 200, {
      status: session.status,
      photoUrls: session.photoUrls,
      description: session.description,
    });
  })
);

// Verify token validity from mobile device
mobileUploadsRouter.get(
  "/session/:token",
  asyncHandler(async (req: Request, res: Response) => {
    const tokenHash = hashToken(req.params.token);
    const session = await prisma.mobileUploadSession.findUnique({
      where: { tokenHash },
    });

    if (!session) {
      sendError(res, 404, "NOT_FOUND", "Invalid or expired session");
      return;
    }

    if (session.status === MobileUploadStatus.PENDING && session.expiresAt < new Date()) {
      await prisma.mobileUploadSession.update({
        where: { id: session.id },
        data: { status: MobileUploadStatus.EXPIRED },
      });
      session.status = MobileUploadStatus.EXPIRED;
    }

    sendData(res, 200, {
      status: session.status,
      expiresAt: session.expiresAt,
    });
  })
);

// Submit photos from mobile device — rate-limited to prevent upload spam
mobileUploadsRouter.post(
  "/session/:token/submit",
  uploadRateLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const tokenHash = hashToken(req.params.token);
    const session = await prisma.mobileUploadSession.findUnique({
      where: { tokenHash },
    });

    if (!session) {
      sendError(res, 404, "NOT_FOUND", "Invalid or expired session");
      return;
    }

    if (session.status !== MobileUploadStatus.PENDING || session.expiresAt < new Date()) {
      sendError(res, 400, "SESSION_EXPIRED", "This upload link has expired or was already used.");
      return;
    }

    try {
      await runPhotoUpload(req, res);
    } catch (err) {
      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        sendError(res, 400, "FILE_TOO_LARGE", "Photos must be 5MB or smaller.", { maxMb: 5 });
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
        return;
      }
      if (err instanceof MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
        sendError(res, 400, "TOO_MANY_FILES", `You can upload a maximum of ${MAX_PHOTOS} photos.`, { max: MAX_PHOTOS });
        return;
      }
      throw err;
    }

    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
      sendError(
        res,
        400,
        "FILE_REQUIRED",
        "At least one photo file is required.",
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

    const description = typeof req.body.description === "string" ? req.body.description.slice(0, 1000) : undefined;
    const urls: string[] = [];

    for (const file of req.files as Express.Multer.File[]) {
      try {
        const { buffer: compressed } = await compressImage(file.buffer);
        const result = await uploadImage(compressed, "circuvo/pickups");
        urls.push(result.url);
      } catch (err) {
        logger.error({ err }, "Cloudinary mobile photo upload failed");
        sendError(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photo. Please try again.");
        return;
      }
    }

    await prisma.mobileUploadSession.update({
      where: { id: session.id, status: MobileUploadStatus.PENDING },
      data: {
        status: MobileUploadStatus.COMPLETED,
        photoUrls: urls,
        description: description?.trim() || null,
      },
    });

    sendData(res, 201, { success: true });
  })
);
