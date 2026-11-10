import { photoDailyQuota, writeRateLimiter } from "../middleware/security";
import { Router, type Request, type Response } from "express";
import type { PickupStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { paginateResults, paginationArgs, paginationQuerySchema } from "../lib/pagination";
import { sendValidationError } from "../lib/validationError";
import { formatOrderNumber } from "../lib/orderCode";
import { deriveGeneralArea, getPickupPrivacyFlags } from "../lib/doorSafety";
import { createComplaintSchema, replyToComplaintSchema } from "./complaints.schemas";
import multer, { MulterError } from "multer";
import { uploadImage, isCloudinaryConfigured } from "../lib/cloudinary";
import { isAllowedImageUpload, normalizeHeicBuffer } from "../lib/imageUtils";
import { logger } from "../lib/logger";
import { createNotification } from "../lib/notifications";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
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

function sanitizeComplaintPickup<
  T extends { status: PickupStatus; pickupFormattedAddress: string | null; serviceArea?: string | null },
>(pickup: T | null, viewerRole: Role): T | null {
  if (!pickup) return null;
  const serviceArea = deriveGeneralArea(pickup.pickupFormattedAddress, pickup.serviceArea);
  const { redactHouseholdLocationAndPhone } = getPickupPrivacyFlags({
    status: pickup.status,
    viewerRole,
  });
  return {
    ...pickup,
    serviceArea,
    pickupFormattedAddress: redactHouseholdLocationAndPhone ? null : pickup.pickupFormattedAddress,
  };
}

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
        sendError(res, 400, "FILE_TOO_LARGE", "Photos must be 2MB or smaller.", { maxMb: 2 });
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
        return;
      }
      if (err instanceof MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
        sendError(res, 400, "TOO_MANY_FILES", "You can upload a maximum of 2 photos.", { max: 2 });
        return;
      }
      throw err;
    }

    const parsed = createComplaintSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { requestId, againstUserId, description } = parsed.data;
    const searchId = requestId.trim().replace(/^#/, "").toLowerCase();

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
      sendError(res, 400, "REPORT_OTHER_PARTY_ONLY", "You can only report the other person on this pickup.");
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

    const resolvedAgainstUserId = againstUserId ?? otherParty ?? undefined;

    const complaint = await prisma.complaint.create({
      data: {
        complainantId: req.user!.id,
        pickupRequestId: actualPickupRequestId,
        againstUserId: resolvedAgainstUserId,
        description,
        status: "OPEN",
        photos,
      },
      include: {
        complainant: { select: { id: true, fullName: true, role: true } },
        againstUser: { select: { id: true, fullName: true, role: true } },
        pickupRequest: { select: { id: true, status: true } },
      },
    });

    void invalidateAdminOverviewCache();

    const complaintCode = formatOrderNumber(complaint.id);
    const pickupCode = formatOrderNumber(actualPickupRequestId);

    void createNotification({
      userId: req.user!.id,
      type: "COMPLAINT_UPDATE",
      template: { kind: "COMPLAINT_RECEIVED", complaintCode, pickupCode },
      relatedPickupRequestId: actualPickupRequestId,
    });

    if (resolvedAgainstUserId && resolvedAgainstUserId !== req.user!.id) {
      void createNotification({
        userId: resolvedAgainstUserId,
        type: "COMPLAINT_UPDATE",
        template: { kind: "COMPLAINT_FILED_AGAINST", complaintCode, pickupCode },
        relatedPickupRequestId: actualPickupRequestId,
        emailPreference: "emailNotificationsEnabled",
      });
    }

    sendData(res, 201, { complaint });
  }),
);

complaintsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const parsedQuery = paginationQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      sendValidationError(res, parsedQuery.error);
      return;
    }

    const complaints = await prisma.complaint.findMany({
      where: {
        OR: [{ complainantId: req.user!.id }, { againstUserId: req.user!.id }],
      },
      include: {
        complainant: { select: { id: true, fullName: true, role: true } },
        againstUser: { select: { id: true, fullName: true, role: true } },
        pickupRequest: {
          select: { id: true, status: true, pickupDate: true, serviceArea: true, pickupFormattedAddress: true },
        },
        resolvedByAdmin: { select: { id: true, fullName: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...paginationArgs(parsedQuery.data),
    });

    const { items, nextCursor } = paginateResults(complaints, parsedQuery.data.limit);
    const viewerRole = req.user!.role;
    sendData(res, 200, {
      complaints: items.map((c) => ({
        ...c,
        pickupRequest: sanitizeComplaintPickup(c.pickupRequest, viewerRole),
      })),
      nextCursor,
    });
  }),
);

complaintsRouter.post(
  "/:id/reply",
  requireAuth,
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = replyToComplaintSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const me = req.user!.id;
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        complainantId: true,
        againstUserId: true,
        pickupRequestId: true,
        status: true,
        targetRepliedAt: true,
      },
    });

    if (!complaint || (complaint.againstUserId !== me && complaint.complainantId !== me)) {
      sendError(res, 404, "NOT_FOUND", "Complaint not found.");
      return;
    }

    if (complaint.againstUserId !== me) {
      sendError(res, 403, "FORBIDDEN", "Only the person named in this complaint can submit a response.");
      return;
    }

    if (complaint.status === "RESOLVED" || complaint.status === "DISMISSED") {
      sendError(res, 409, "COMPLAINT_CLOSED", "This complaint has already been closed.");
      return;
    }

    if (complaint.targetRepliedAt !== null) {
      sendError(res, 409, "ALREADY_REPLIED", "You have already submitted a response to this complaint.");
      return;
    }

    const now = new Date();
    const { count } = await prisma.complaint.updateMany({
      where: {
        id: complaint.id,
        againstUserId: me,
        status: { in: ["OPEN", "IN_REVIEW"] },
        targetRepliedAt: null,
      },
      data: {
        targetReply: parsed.data.reply,
        targetRepliedAt: now,
      },
    });

    if (count === 0) {
      sendError(res, 409, "ALREADY_REPLIED", "Unable to submit a response in the complaint's current state.");
      return;
    }

    const updated = await prisma.complaint.findUniqueOrThrow({
      where: { id: complaint.id },
      include: {
        complainant: { select: { id: true, fullName: true, role: true } },
        againstUser: { select: { id: true, fullName: true, role: true } },
        pickupRequest: {
          select: { id: true, status: true, pickupDate: true, serviceArea: true, pickupFormattedAddress: true },
        },
        resolvedByAdmin: { select: { id: true, fullName: true } },
      },
    });

    const complaintCode = formatOrderNumber(complaint.id);
    void createNotification({
      userId: complaint.complainantId,
      type: "COMPLAINT_UPDATE",
      template: { kind: "COMPLAINT_REPLIED", complaintCode },
      relatedPickupRequestId: complaint.pickupRequestId ?? undefined,
    });

    sendData(res, 200, {
      complaint: {
        ...updated,
        pickupRequest: sanitizeComplaintPickup(updated.pickupRequest, req.user!.role),
      },
    });
  }),
);
