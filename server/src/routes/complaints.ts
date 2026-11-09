import { photoDailyQuota, writeRateLimiter } from "../middleware/security";
import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { createComplaintSchema } from "./complaints.schemas";
import multer, { MulterError } from "multer";
import crypto from "crypto";
import { uploadImage, isCloudinaryConfigured } from "../lib/cloudinary";
import { isAllowedImageUpload, normalizeHeicBuffer } from "../lib/imageUtils";
import { logger } from "../lib/logger";
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2MB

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
    photoUpload.array("photos", 2)(req, res, (err: unknown) => {
      if (err) reject(err);
      else resolve();
    });
  });
}


export const complaintsRouter = Router();

complaintsRouter.post(
  "/",
  requireAuth,
  writeRateLimiter,
  photoDailyQuota,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    try {
      await runPhotoUpload(req, res);
    } catch (err) {
      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        sendError(res, 400, "FILE_TOO_LARGE", "Photos must be 2MB or smaller.");
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
        return;
      }
      if (err instanceof MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
        sendError(res, 400, "TOO_MANY_FILES", "You can upload a maximum of 2 photos.");
        return;
      }
      throw err;
    }

    const parsed = createComplaintSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { requestId, againstUserId, description } = parsed.data;
    const searchId = requestId.trim().toLowerCase();

    // Only pickups the complainant was part of — this keeps the partial-ID
    // match on an indexed, per-user set instead of scanning every pickup.
    const me = req.user!.id;
    const pickupRequests = await prisma.pickupRequest.findMany({
      where: {
        AND: [
          { OR: [{ requesterId: me }, { assignedCollectorId: me }] },
          { OR: [{ id: { endsWith: searchId } }, { id: { startsWith: searchId } }] },
        ],
      },
      select: { id: true, requesterId: true, assignedCollectorId: true },
      take: 2,
    });

    if (pickupRequests.length === 0) {
      sendError(res, 404, "NOT_FOUND", "Request not found.");
      return;
    }

    if (pickupRequests.length > 1) {
      sendError(res, 400, "AMBIGUOUS_ID", "Request ID matches multiple records. Please provide a more specific ID.");
      return;
    }

    const pickup = pickupRequests[0];
    const actualPickupRequestId = pickup.id;
    // A complaint can only be against the other party on that pickup.
    const otherParty = pickup.requesterId === me ? pickup.assignedCollectorId : pickup.requesterId;
    if (againstUserId && againstUserId !== otherParty) {
      sendError(res, 400, "VALIDATION_ERROR", "You can only report the other person on this pickup.");
      return;
    }


    const photos: string[] = [];
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      if (!isCloudinaryConfigured()) {
        sendError(
          res,
          503,
          "CLOUDINARY_NOT_CONFIGURED",
          "Photo upload is currently unavailable. Please try again later.",
        );
        return;
      }
      for (const file of req.files) {
        try {
          const buffer = await normalizeHeicBuffer(file.buffer);
          const result = await uploadImage(buffer, "circuvo/complaints");
          photos.push(result.url);
        } catch (err) {
          logger.error({ err }, "Cloudinary complaint photo upload failed");
          sendError(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photo. Please try again.");
          return;
        }
      }
    }

    const complaint = await prisma.complaint.create({
      data: {
        complainantId: req.user!.id,
        pickupRequestId: actualPickupRequestId,

        againstUserId: againstUserId ?? otherParty ?? undefined,
        description,
        status: "OPEN",
        photos,
      },
      include: {
        againstUser: { select: { id: true, fullName: true } },
        pickupRequest: { select: { id: true, status: true } },

      }
    });

    sendData(res, 201, { complaint });
  }),
);

complaintsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const complaints = await prisma.complaint.findMany({
      where: {
        OR: [{ complainantId: req.user!.id }, { againstUserId: req.user!.id }],
      },
      include: {
        complainant: { select: { id: true, fullName: true } },
        againstUser: { select: { id: true, fullName: true, email: true } },
        pickupRequest: { select: { id: true, status: true, pickupDate: true, pickupFormattedAddress: true } },

        resolvedByAdmin: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    sendData(res, 200, { complaints });
  }),
);
