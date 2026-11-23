import { Router, type Request, type Response } from "express";
import { OPEN_HANDOVER_STATUSES } from "../lib/handoverStatus";
import multer, { MulterError } from "multer";
import { Prisma, type CollectorProfile, type DealerProfile, type User, type CollectorProfileUpdateRequest } from "@prisma/client";
import { releaseActiveWork } from "../lib/releaseActiveWork";
import { changedSensitiveFields, countActiveCollectorJobs, sendCollectorChangesForReview, splitWorkAreaChange } from "../lib/collectorReview";
import { dhakaDayKey, startOfTodayInDhaka } from "../lib/dhakaTime";
import { categoryKgFromGroups, lastDhakaMonthKeys, monthlyKg, roundKg, startOfDhakaMonthsAgo } from "../lib/householdStats";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole, requireSession } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { clearAuthCookies, cookieNames, requestPortal, setAccessCookie } from "../lib/cookies";
import { requiresEmailVerification, signAccessTokenFor } from "../lib/authTokens";
import { issueEmailVerificationCode } from "../lib/emailVerification";
import { logger } from "../lib/logger";
import { sha256Hex } from "../lib/hash";
import { deleteAvatarImage, isCloudinaryConfigured, uploadAvatarImage, uploadImage } from "../lib/cloudinary";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { isAllowedImageUpload, detectImageSignature, normalizeHeicBuffer } from "../lib/imageUtils";
import { hashPassword, verifyPassword } from "../lib/passwords";
import {
  computeNextPinFailureState,
  isPinLocked,
  normalizeBdPhone,
  normalizeDigits,
  normalizePin,
} from "../lib/pinAuth";
import { createNotification } from "../lib/notifications";
import { normalizeLocale } from "../lib/serverI18n";
import {
  updateProfileSchema,
  updateCollectorProfileSchema,
  deleteAccountSchema,
  changePasswordSchema,
  changePinSchema,
} from "./users.schemas";

export const usersRouter = Router();

export function toPublicCollectorProfile(profile: CollectorProfile) {
  return {
    vehicleType: profile.vehicleType,
    vehicleNumber: profile.vehicleNumber,
    licenseNumber: profile.licenseNumber,
    nidNumber: profile.nidNumber,
    serviceArea: profile.serviceArea,
    serviceAreaPlaceId: profile.serviceAreaPlaceId,
    serviceAreaLatitude: profile.serviceAreaLatitude,
    serviceAreaLongitude: profile.serviceAreaLongitude,
    serviceAreaRadiusKm: profile.serviceAreaRadiusKm,
    verificationStatus: profile.verificationStatus,
    verificationDocumentUrl: profile.verificationDocumentUrl,
    verificationRejectionReason: profile.verificationRejectionReason,
    verificationReviewedAt: profile.verificationReviewedAt,
    averageRating: profile.averageRating,
    totalRatings: profile.totalRatings,
    isAvailable: profile.isAvailable,
  };
}


function toPublicProfile(
  user: User & {
    collectorProfile?: CollectorProfile | null;
    dealerProfile?: DealerProfile | null;
    profileUpdateRequests?: CollectorProfileUpdateRequest[] | null;
  },
) {
  const requests = user.profileUpdateRequests ?? [];
  const pendingProfileUpdate = requests.find((r) => r.status === "PENDING") ?? null;
  const latestRequest = requests[0] ?? null;
  const latestRejectedProfileUpdate =
    !pendingProfileUpdate && latestRequest?.status === "REJECTED" ? latestRequest : null;

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    accountType: user.accountType,
    isEmailVerified: user.isEmailVerified,
    requiresEmailVerification: requiresEmailVerification(user),
    hasPin: Boolean(user.pinHash),
    hasPassword: Boolean(user.passwordHash),
    preferredLocale: normalizeLocale(user.preferredLocale),
    formattedAddress: user.formattedAddress,
    latitude: user.latitude,
    longitude: user.longitude,
    placeId: user.placeId,
    avatarUrl: user.avatarUrl,
    emailNotificationsEnabled: user.emailNotificationsEnabled,
    rewardsEmailNotificationsEnabled: user.rewardsEmailNotificationsEnabled,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    cityCorporation: user.cityCorporation,
    collectorProfile: user.collectorProfile ? toPublicCollectorProfile(user.collectorProfile) : null,
    dealerProfile: user.dealerProfile ?? null,
    pendingProfileUpdate,
    latestRejectedProfileUpdate,
  };
}

async function verifyUserPinWithLockout(
  res: Response,
  user: User,
  rawPin: string,
): Promise<boolean> {
  const lockStatus = isPinLocked(user.pinLockedUntil);
  if (lockStatus.locked) {
    sendError(
      res,
      429,
      "PIN_LOCKED",
      `Too many wrong PIN attempts. Please try again in ${lockStatus.retryAfterMinutes} minute(s).`,
      { retryAfterMinutes: lockStatus.retryAfterMinutes },
    );
    return false;
  }

  const matches = user.pinHash ? await verifyPassword(normalizePin(rawPin), user.pinHash) : false;
  if (!matches) {
    const nextState = computeNextPinFailureState(user.failedPinAttempts);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedPinAttempts: nextState.failedPinAttempts,
        pinLockedUntil: nextState.pinLockedUntil,
      },
    });
    if (nextState.justLocked) {
      sendError(
        res,
        429,
        "PIN_LOCKED",
        `Too many wrong PIN attempts. Please try again in ${nextState.lockMinutes} minute(s).`,
        { retryAfterMinutes: nextState.lockMinutes },
      );
      return false;
    }
    sendError(res, 401, "INVALID_PIN", "That 4-digit PIN is incorrect.", {
      remainingAttempts: nextState.remainingAttempts,
    });
    return false;
  }

  if (user.failedPinAttempts > 0 || user.pinLockedUntil !== null) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedPinAttempts: 0, pinLockedUntil: null },
    });
  }
  return true;
}

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
const MAX_VERIF_DOC_BYTES = 5 * 1024 * 1024;

function makeSingleImageUpload(field: string, maxBytes: number) {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      if (!isAllowedImageUpload(file)) {
        cb(new Error("UNSUPPORTED_FILE_TYPE"));
        return;
      }
      cb(null, true);
    },
  }).single(field);

  return (req: Request, res: Response): Promise<void> =>
    new Promise((resolve, reject) => {
      uploader(req, res, (err: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });
}

const runAvatarUpload = makeSingleImageUpload("avatar", MAX_AVATAR_BYTES);
const runVerificationDocUpload = makeSingleImageUpload("document", MAX_VERIF_DOC_BYTES);

usersRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        collectorProfile: true,
        dealerProfile: true,
        profileUpdateRequests: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });
    if (!user) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    sendData(res, 200, { user: toPublicProfile(user) });
  }),
);

usersRouter.patch(
  "/me/collector-availability",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const isAvailable = Boolean(req.body?.isAvailable);
    const updated = await prisma.collectorProfile.update({
      where: { userId: req.user!.id },
      data: { isAvailable },
    });
    sendData(res, 200, { isAvailable: updated.isAvailable, collectorProfile: toPublicCollectorProfile(updated) });
  }),
);

usersRouter.patch(
  "/me/collector-profile",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = updateCollectorProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const userId = req.user!.id;
    const { cityCorporation, ...profileFields } = parsed.data;
    const existingProfile = await prisma.collectorProfile.findUnique({
      where: { userId },
    });

    // Collectors who are not yet APPROVED (first-time onboarding or re-applying after REJECTED)
    // write directly to CollectorProfile so verification queues & lock checks see their real data.
    if (!existingProfile || existingProfile.verificationStatus !== "APPROVED") {
      const updatedProfile = await prisma.$transaction(async (tx) => {
        // A document sent for review earlier is kept when the whole application is resubmitted.
        const pendingReview = await tx.collectorProfileUpdateRequest.findFirst({
          where: { collectorId: userId, status: "PENDING" },
          select: { requestedChanges: true },
        });
        const reviewedDoc = (pendingReview?.requestedChanges as { verificationDocumentUrl?: unknown } | null)?.verificationDocumentUrl;
        const saved = await tx.collectorProfile.upsert({
          where: { userId },
          create: {
            userId,
            ...profileFields,
            verificationStatus: "PENDING",
          },
          update: {
            ...profileFields,
            ...(typeof reviewedDoc === "string" ? { verificationDocumentUrl: reviewedDoc } : {}),
            verificationStatus: "PENDING",
            verificationRejectionReason: null,
            verificationReviewedAt: null,
            verificationReviewedByAdminId: null,
          },
        });

        if (cityCorporation !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data: { cityCorporation },
          });
        }

        await tx.collectorProfileUpdateRequest.updateMany({
          where: { collectorId: userId, status: "PENDING" },
          data: {
            status: "REJECTED",
            rejectionReason: "Superseded by updated verification application.",
            reviewedAt: new Date(),
          },
        });

        return saved;
      });

      void invalidateAdminOverviewCache();
      sendData(res, 200, { collectorProfile: toPublicCollectorProfile(updatedProfile), mode: "DIRECT" });
      return;
    }

    // Already APPROVED. Identity and vehicle details go back to review and pause the account.
    // Where they work (base, city, a wide range) goes to review too, but they keep working in the
    // approved area meanwhile. Small changes (narrower range, area label) save at once.
    const { vehicleType, vehicleNumber, licenseNumber, nidNumber, ...workArea } = profileFields;
    const sensitive = changedSensitiveFields(existingProfile, { vehicleType, vehicleNumber, licenseNumber, nidNumber });
    const pause = Object.keys(sensitive).length > 0;
    if (pause && (await countActiveCollectorJobs(userId)) > 0) {
      sendError(res, 409, "FINISH_ACTIVE_JOBS_FIRST", "Finish your current pickups before changing these details.");
      return;
    }
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { cityCorporation: true } });
    const { direct, review } = splitWorkAreaChange(
      { ...existingProfile, cityCorporation: owner?.cityCorporation ?? null },
      { ...workArea, ...(cityCorporation !== undefined ? { cityCorporation } : {}) },
    );
    const { cityCorporation: directCity, ...directProfile } = direct;

    const saved = await prisma.$transaction(async (tx) => {
      const profile = await tx.collectorProfile.update({ where: { userId }, data: directProfile });
      if (directCity !== undefined) {
        await tx.user.update({ where: { id: userId }, data: { cityCorporation: directCity } });
      }
      return profile;
    });

    const forReview = { ...sensitive, ...review };
    if (Object.keys(forReview).length === 0) {
      void invalidateAdminOverviewCache();
      sendData(res, 200, { collectorProfile: toPublicCollectorProfile(saved), mode: "DIRECT" });
      return;
    }

    await sendCollectorChangesForReview(userId, forReview, { pause });
    sendData(res, 200, {
      collectorProfile: toPublicCollectorProfile(pause ? { ...saved, verificationStatus: "PENDING" } : saved),
      mode: pause ? "UPDATE_REQUEST" : "AREA_REVIEW",
    });
  }),
);

usersRouter.post(
  "/me/verification-document",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    try {
      await runVerificationDocUpload(req, res);
    } catch (err) {
      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        sendError(res, 400, "FILE_TOO_LARGE", "Document image must be 5MB or smaller.", { maxMb: 5 });
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Document must be a JPEG, PNG, WebP, or HEIC image.");
        return;
      }
      throw err;
    }

    if (!req.file) {
      sendError(res, 400, "FILE_REQUIRED", "A document image file is required (multipart field name: document).");
      return;
    }

    if (!detectImageSignature(req.file.buffer)) {
      sendError(res, 400, "UNSUPPORTED_FILE_TYPE", "Document must be a JPEG, PNG, WebP, or HEIC image.");
      return;
    }

    if (!isCloudinaryConfigured()) {
      sendError(res, 503, "CLOUDINARY_NOT_CONFIGURED", "Document upload is currently unavailable. Please try again later.");
      return;
    }

    let docUrl: string;
    try {
      const normalizedBuffer = await normalizeHeicBuffer(req.file.buffer);
      const uploaded = await uploadImage(normalizedBuffer, "circuvo/verification-docs");
      docUrl = uploaded.url;
    } catch (err) {
      logger.error({ err }, "Cloudinary verification document upload failed");
      sendError(res, 502, "UPLOAD_FAILED", "Couldn't upload that document. Please try again.");
      return;
    }

    const current = await prisma.collectorProfile.findUnique({ where: { userId: req.user!.id } });
    if (current?.verificationStatus === "APPROVED") {
      // A new document for an approved collector is a sensitive change: it waits for review.
      if ((await countActiveCollectorJobs(req.user!.id)) > 0) {
        sendError(res, 409, "FINISH_ACTIVE_JOBS_FIRST", "Finish your current pickups before changing these details.");
        return;
      }
      await sendCollectorChangesForReview(req.user!.id, { verificationDocumentUrl: docUrl });
      sendData(res, 200, {
        verificationDocumentUrl: current.verificationDocumentUrl,
        collectorProfile: toPublicCollectorProfile({ ...current, verificationStatus: "PENDING" }),
        mode: "UPDATE_REQUEST",
      });
      return;
    }

    const updated = await prisma.collectorProfile.upsert({
      where: { userId: req.user!.id },
      create: {
        userId: req.user!.id,
        vehicleType: "BICYCLE_VAN",
        verificationDocumentUrl: docUrl,
      },
      update: { verificationDocumentUrl: docUrl },
    });

    sendData(res, 200, {
      verificationDocumentUrl: docUrl,
      collectorProfile: toPublicCollectorProfile(updated),
    });
  }),
);


usersRouter.patch(
  "/me",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    const {
      placeId,
      formattedAddress,
      latitude,
      longitude,
      email,
      phone,
      currentPin,
      currentPassword,
      preferredLocale,
      ...rest
    } = parsed.data;

    const normalizedPhone =
      phone === undefined
        ? undefined
        : phone === null
          ? null
          : (normalizeBdPhone(phone) ?? normalizeDigits(phone).replace(/[\s()-]/g, "").trim());

    if (existingUser.role === "COLLECTOR" && normalizedPhone === null) {
      sendError(
        res,
        400,
        "COLLECTOR_PHONE_REQUIRED",
        "Phone number is required for collector accounts and can't be cleared.",
      );
      return;
    }

    const resultingEmail = email !== undefined ? email : existingUser.email;
    if (normalizedPhone === null && !resultingEmail && !existingUser.passwordHash) {
      sendError(
        res,
        400,
        "PHONE_REQUIRED",
        "Add a recovery email or password before removing your phone number.",
      );
      return;
    }

    const phoneIsChanging = normalizedPhone !== undefined && normalizedPhone !== existingUser.phone;
    if (existingUser.phone && phoneIsChanging) {
      if (existingUser.pinHash) {
        if (currentPin) {
          const ok = await verifyUserPinWithLockout(res, existingUser, currentPin);
          if (!ok) return;
        } else if (existingUser.passwordHash && currentPassword) {
          const ok = await verifyPassword(currentPassword, existingUser.passwordHash);
          if (!ok) {
            sendError(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
            return;
          }
        } else {
          sendError(
            res,
            400,
            "CURRENT_PIN_REQUIRED",
            "Enter your current 4-digit PIN to change your phone number.",
          );
          return;
        }
      } else if (existingUser.passwordHash) {
        if (!currentPassword) {
          sendError(
            res,
            400,
            "CURRENT_PASSWORD_REQUIRED",
            "Enter your current password to change your phone number.",
          );
          return;
        }
        const ok = await verifyPassword(currentPassword, existingUser.passwordHash);
        if (!ok) {
          sendError(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
          return;
        }
      }
    }

    let updateData: Prisma.UserUpdateInput = {
      ...rest,
      ...(preferredLocale !== undefined ? { preferredLocale } : {}),
    };

    if (normalizedPhone !== undefined && phoneIsChanging) {
      updateData.phone = normalizedPhone;
    }

    let emailChanged = false;
    if (email !== undefined && email !== existingUser.email) {
      const canClearEmail =
        email === null &&
        existingUser.role === "USER" &&
        Boolean(existingUser.pinHash) &&
        Boolean(normalizedPhone !== undefined ? normalizedPhone : existingUser.phone);
      if (email === null && !canClearEmail) {
        sendError(res, 400, "EMAIL_REQUIRED", "An email address is required for this account.");
        return;
      }
      updateData.email = email;
      updateData.isEmailVerified = false;
      emailChanged = true;
    }

    // An address is the typed text + the pinned position; no paid geocoding lookup.
    if (formattedAddress !== undefined || latitude !== undefined || longitude !== undefined) {
      if (!formattedAddress || latitude === undefined || longitude === undefined) {
        sendError(res, 400, "LOCATION_ADDRESS_REQUIRED", "Set your location on the map and write your address.");
        return;
      }
      updateData = {
        ...updateData,
        placeId: placeId ?? `geo:${latitude.toFixed(6)},${longitude.toFixed(6)}`,
        formattedAddress,
        latitude,
        longitude,
      };
    }

    let user: User & {
      collectorProfile?: CollectorProfile | null;
      profileUpdateRequests?: CollectorProfileUpdateRequest[] | null;
    };
    try {
      user = await prisma.user.update({
        where: { id: existingUser.id },
        data: updateData,
        include: {
          collectorProfile: true,
          profileUpdateRequests: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === "P2025") {
          clearAuthCookies(res, requestPortal(req));
          sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
          return;
        }
        if (err.code === "P2002") {
          const target = err.meta?.target as string[] | string | undefined;

          if (
            (Array.isArray(target) && target.includes("email")) ||
            target === "email" ||
            (typeof target === "string" && target.includes("email"))
          ) {
            sendError(
              res,
              409,
              "EMAIL_IN_USE",
              "That email address is already linked to another account.",
            );
            return;
          }

          sendError(
            res,
            409,
            "PHONE_IN_USE",
            "That phone number is already linked to another account.",
          );
          return;
        }
      }
      throw err;
    }

    if (emailChanged) {
      setAccessCookie(res, signAccessTokenFor(user), requestPortal(req));
      if (user.email) {
        try {
          await issueEmailVerificationCode(
            user.id,
            user.email,
            user.fullName,
            normalizeLocale(user.preferredLocale),
          );
        } catch (err) {
          logger.warn({ err, userId: user.id }, "Failed to issue verification code on profile email update");
        }
      }
    }

    if (phoneIsChanging && normalizedPhone) {
      void createNotification({
        userId: user.id,
        type: "SECURITY_ALERT",
        userRole: user.role,
        template: { kind: "SECURITY_PHONE_CHANGED", newPhone: normalizedPhone },
      });
    }

    if (rest.cityCorporation !== undefined && rest.cityCorporation !== existingUser.cityCorporation) {
      void invalidateAdminOverviewCache();
    }

    sendData(res, 200, { user: toPublicProfile(user) });
  }),
);

usersRouter.post(
  "/me/avatar",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    try {
      await runAvatarUpload(req, res);
    } catch (err) {
      if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
        sendError(res, 400, "FILE_TOO_LARGE", "Avatar image must be 2MB or smaller.", { maxMb: 2 });
        return;
      }
      if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
        sendError(
          res,
          400,
          "UNSUPPORTED_FILE_TYPE",
          "Avatar must be a JPEG, PNG, WebP, or HEIC image.",
        );
        return;
      }
      throw err;
    }

    if (!req.file) {
      sendError(
        res,
        400,
        "FILE_REQUIRED",
        "An avatar image file is required (multipart field name: avatar).",
      );
      return;
    }

    const signature = detectImageSignature(req.file.buffer);
    if (!signature) {
      sendError(
        res,
        400,
        "UNSUPPORTED_FILE_TYPE",
        "Avatar must be a JPEG, PNG, WebP, or HEIC image.",
      );
      return;
    }

    if (!isCloudinaryConfigured()) {
      sendError(
        res,
        503,
        "CLOUDINARY_NOT_CONFIGURED",
        "Avatar upload is currently unavailable. Please try again later.",
      );
      return;
    }

    let publicId: string;
    try {
      const avatarBuffer = await normalizeHeicBuffer(req.file.buffer);
      ({ publicId } = await uploadAvatarImage(avatarBuffer, existingUser.id));
    } catch (err) {
      logger.error({ err }, "Cloudinary avatar upload failed");
      sendError(res, 502, "AVATAR_UPLOAD_FAILED", "Couldn't upload that image. Please try again.");
      return;
    }

    const updated = await prisma.user.update({
      where: { id: existingUser.id },
      data: { avatarUrl: publicId },
      include: {
        collectorProfile: true,
        profileUpdateRequests: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    sendData(res, 200, { user: toPublicProfile(updated) });
  }),
);

usersRouter.get(
  "/me/ratings",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const rows = await prisma.rating.findMany({
      where: { collectorId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        score: true,
        comment: true,
        createdAt: true,
        rater: { select: { fullName: true } },
      },
    });

    const ratings = rows.map((r) => ({
      id: r.id,
      score: r.score,
      comment: r.comment,
      createdAt: r.createdAt,
      reviewer: r.rater ? { fullName: r.rater.fullName } : null,
    }));

    sendData(res, 200, { ratings });
  }),
);

usersRouter.get(
  "/me/stats",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const collectorId = req.user!.id;

    // Category totals via one GROUP BY; daily chart reads last 7 Dhaka days; summary via indexed DB counts/sums.
    const weekStart = new Date(startOfTodayInDhaka().getTime() - 6 * 24 * 60 * 60 * 1000);
    const [
      byCategory,
      recent,
      completedPickupsCount,
      activePickupsCount,
      awaitingPaymentCount,
      disputedPaymentsCount,
      pendingOffersCount,
      paidSummary,
      stockSummary,
      pendingHandoverSummary,
      pendingDealerSaleSummary,
      acceptedDealerSaleSummary,
    ] = await Promise.all([
      prisma.pickupRequestItem.groupBy({
        by: ["category"],
        where: { pickupRequest: { assignedCollectorId: collectorId, status: "COMPLETED" } },
        _sum: { exactWeightKg: true },
      }),
      prisma.pickupRequest.findMany({
        where: { assignedCollectorId: collectorId, status: "COMPLETED", completedAt: { gte: weekStart } },
        select: { completedAt: true, items: { select: { exactWeightKg: true } } },
      }),
      prisma.pickupRequest.count({
        where: { assignedCollectorId: collectorId, status: "COMPLETED" },
      }),
      prisma.pickupRequest.count({
        where: {
          assignedCollectorId: collectorId,
          status: { in: ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"] },
        },
      }),
      prisma.payment.count({
        where: { payerId: collectorId, status: { in: ["PENDING", "FAILED", "CANCELLED"] } },
      }),
      prisma.payment.count({
        where: { payerId: collectorId, status: { not: "COMPLETED" }, cashDisputedAt: { not: null } },
      }),
      prisma.offer.count({
        where: { collectorId, status: "PENDING" },
      }),
      prisma.payment.aggregate({
        where: { payerId: collectorId, status: "COMPLETED" },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.collectorStock.aggregate({
        where: { collectorId },
        _sum: { weightKg: true },
      }),
      prisma.handoverRequest.aggregate({
        where: { collectorId, status: { in: OPEN_HANDOVER_STATUSES } },
        _sum: { totalWeightKg: true },
      }),
      prisma.dealerTransaction.aggregate({
        where: { collectorId, status: "PENDING" },
        _sum: { totalWeightKg: true },
      }),
      prisma.dealerTransaction.aggregate({
        where: { collectorId, status: "ACCEPTED" },
        _sum: { totalWeightKg: true, totalAmountBdt: true },
      }),
    ]);

    const categoryStats: Record<string, number> = {};
    for (const row of byCategory) categoryStats[row.category] = row._sum.exactWeightKg ?? 0;

    const dailyStats: Record<string, number> = {};
    for (let i = 0; i < 7; i++) dailyStats[dhakaDayKey(new Date(weekStart.getTime() + i * 24 * 60 * 60 * 1000))] = 0;
    for (const pickup of recent) {
      const key = dhakaDayKey(pickup.completedAt!);
      if (dailyStats[key] !== undefined) {
        dailyStats[key] += pickup.items.reduce((sum, item) => sum + (item.exactWeightKg || 0), 0);
      }
    }

    // Format for charts
    const formattedCategoryStats = Object.keys(categoryStats).map((category) => ({
      category,
      weight: categoryStats[category],
    }));

    const formattedDailyStats = Object.keys(dailyStats)
      .sort((a, b) => a.localeCompare(b))
      .map((date) => ({
        date,
        weight: dailyStats[date],
      }));

    sendData(res, 200, {
      categoryStats: formattedCategoryStats,
      dailyStats: formattedDailyStats,
      summary: {
        completedPickupsCount,
        activePickupsCount,
        awaitingPaymentCount,
        disputedPaymentsCount,
        pendingOffersCount,
        totalPaidBdt: Math.round((paidSummary._sum.amount ?? 0) * 100) / 100,
        paidPaymentsCount: paidSummary._count._all,
        currentStockKg: Math.round((stockSummary._sum.weightKg ?? 0) * 100) / 100,
        pendingHandoverKg: Math.round((pendingHandoverSummary._sum.totalWeightKg ?? 0) * 100) / 100,
        pendingDealerSaleKg: Math.round((pendingDealerSaleSummary._sum.totalWeightKg ?? 0) * 100) / 100,
        dealerSalesKg: Math.round((acceptedDealerSaleSummary._sum.totalWeightKg ?? 0) * 100) / 100,
        dealerSalesRevenueBdt: Math.round((acceptedDealerSaleSummary._sum.totalAmountBdt ?? 0) * 100) / 100,
      },
    });
  }),
);

// Household headline totals over every record (the household screens only load one page of
// pickups/payments). Kg uses the same rule as the screens: weighed kg, else the estimate midpoint.
usersRouter.get(
  "/me/household-stats",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const MONTHS = 6;
    const now = Date.now();
    const monthKeys = lastDhakaMonthKeys(MONTHS, now);
    const windowStart = startOfDhakaMonthsAgo(MONTHS - 1, now);
    const completedMine = { pickupRequest: { requesterId: userId, status: "COMPLETED" as const } };

    const [earned, pending, completedPickupsCount, exactGroups, estimatedGroups, recent] = await Promise.all([
      prisma.payment.aggregate({
        where: { customerId: userId, status: "COMPLETED" },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({
        where: { customerId: userId, status: "PENDING" },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.pickupRequest.count({ where: { requesterId: userId, status: "COMPLETED" } }),
      prisma.pickupRequestItem.groupBy({
        by: ["category"],
        where: { ...completedMine, exactWeightKg: { not: null }, NOT: { exactWeightKg: 0 } },
        _sum: { exactWeightKg: true },
      }),
      prisma.pickupRequestItem.groupBy({
        by: ["category", "quantityUnit"],
        where: { ...completedMine, OR: [{ exactWeightKg: null }, { exactWeightKg: 0 }] },
        _sum: { quantity: true },
      }),
      prisma.pickupRequest.findMany({
        where: { requesterId: userId, status: "COMPLETED", pickupDate: { gte: windowStart } },
        select: {
          pickupDate: true,
          items: { select: { category: true, exactWeightKg: true, quantity: true, quantityUnit: true } },
        },
      }),
    ]);

    const categoryTotals = categoryKgFromGroups(
      exactGroups.map((g) => ({ category: g.category, exactKg: g._sum.exactWeightKg })),
      estimatedGroups.map((g) => ({ category: g.category, quantityUnit: g.quantityUnit, quantity: g._sum.quantity })),
    );
    const totalKg = Object.values(categoryTotals).reduce((sum, kg) => sum + kg, 0);

    sendData(res, 200, {
      earnedBdt: Math.round((earned._sum.amount ?? 0) * 100) / 100,
      paidPaymentsCount: earned._count._all,
      pendingBdt: Math.round((pending._sum.amount ?? 0) * 100) / 100,
      pendingCount: pending._count._all,
      completedPickupsCount,
      totalKg: roundKg(totalKg),
      categoryKg: Object.entries(categoryTotals)
        .map(([category, kg]) => ({ category, kg: roundKg(kg) }))
        .filter((c) => c.kg > 0)
        .sort((a, b) => b.kg - a.kg),
      monthlyKg: monthlyKg(recent, monthKeys),
    });
  }),
);

// Changes or sets the 4-digit PIN for an already-authenticated household user.
// OAuth-only users without a PIN or password can set one for the first time without confirmation.
usersRouter.patch(
  "/me/pin",
  requireSession,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = changePinSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    if (existingUser.role !== "USER") {
      sendError(
        res,
        403,
        "PIN_NOT_SUPPORTED_FOR_ROLE",
        "4-digit PIN is only supported for household accounts.",
      );
      return;
    }

    if (existingUser.pinHash) {
      if (parsed.data.currentPin) {
        const ok = await verifyUserPinWithLockout(res, existingUser, parsed.data.currentPin);
        if (!ok) return;
      } else if (existingUser.passwordHash && parsed.data.currentPassword) {
        const ok = await verifyPassword(parsed.data.currentPassword, existingUser.passwordHash);
        if (!ok) {
          sendError(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
          return;
        }
      } else {
        sendError(res, 400, "CURRENT_PIN_REQUIRED", "Enter your current 4-digit PIN to continue.");
        return;
      }
    } else if (existingUser.passwordHash) {
      if (!parsed.data.currentPassword) {
        sendError(res, 400, "CURRENT_PASSWORD_REQUIRED", "Enter your current password to continue.");
        return;
      }
      const passwordMatches = await verifyPassword(parsed.data.currentPassword, existingUser.passwordHash);
      if (!passwordMatches) {
        sendError(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
        return;
      }
    }

    const pinHash = await hashPassword(parsed.data.newPin);
    const currentRefreshToken = req.cookies?.[cookieNames(requestPortal(req)).refresh];
    const currentTokenHash = currentRefreshToken ? sha256Hex(currentRefreshToken) : null;

    const [updatedUser] = await prisma.$transaction([
      prisma.user.update({
        where: { id: existingUser.id },
        data: {
          pinHash,
          failedPinAttempts: 0,
          pinLockedUntil: null,
        },
      }),
      prisma.refreshToken.updateMany({
        where: {
          userId: existingUser.id,
          revokedAt: null,
          ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
        },
        data: { revokedAt: new Date() },
      }),
    ]);

    setAccessCookie(res, signAccessTokenFor(updatedUser), requestPortal(req));

    void createNotification({
      userId: updatedUser.id,
      type: "SECURITY_ALERT",
      userRole: updatedUser.role,
      template: { kind: "SECURITY_PIN_CHANGED" },
    });

    sendData(res, 200, { success: true, user: toPublicProfile(updatedUser) });
  }),
);

// Changes the password for an already-authenticated user by proving
// knowledge of the current one. OAuth-only or PIN-only accounts without passwordHash
// skip the current-password check when setting a password for the first time.
usersRouter.patch(
  "/me/password",
  requireSession,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    // Government accounts get one mandatory password change after initial creation.
    if (existingUser.role === "GOVERNMENT" && !existingUser.mustChangePassword) {
      sendError(
        res,
        403,
        "PASSWORD_CHANGE_LOCKED",
        "Government accounts can't change their password after initial setup. Contact your administrator.",
      );
      return;
    }

    if (existingUser.passwordHash) {
      if (!parsed.data.currentPassword) {
        sendError(res, 400, "CURRENT_PASSWORD_REQUIRED", "Enter your current password to continue.");
        return;
      }
      const passwordMatches = await verifyPassword(parsed.data.currentPassword, existingUser.passwordHash);
      if (!passwordMatches) {
        sendError(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
        return;
      }
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);

    // Sign out every other session/device on password change while keeping this browser active.
    const currentRefreshToken = req.cookies?.[cookieNames(requestPortal(req)).refresh];
    const currentTokenHash = currentRefreshToken ? sha256Hex(currentRefreshToken) : null;

    await prisma.$transaction([
      prisma.user.update({
        where: { id: existingUser.id },
        data: {
          passwordHash,
          ...(existingUser.role === "GOVERNMENT" ? { mustChangePassword: false } : {}),
        },
      }),
      prisma.refreshToken.updateMany({
        where: {
          userId: existingUser.id,
          revokedAt: null,
          ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
        },
        data: { revokedAt: new Date() },
      }),
    ]);

    if (existingUser.role === "GOVERNMENT") {
      // Lift the "must change password" claim from this browser's token now.
      setAccessCookie(res, signAccessTokenFor({ ...existingUser, mustChangePassword: false }), requestPortal(req));
    }

    void createNotification({
      userId: existingUser.id,
      type: "SECURITY_ALERT",
      userRole: existingUser.role,
      template: { kind: "SECURITY_PASSWORD_CHANGED" },
    });

    sendData(res, 200, { success: true });
  }),
);

// Deletes everything owned solely by this user and anonymizes the User row itself
// so historical foreign-key references remain intact as "Deleted user".
usersRouter.delete(
  "/me",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    if (req.user!.role === "ADMIN") {
      sendError(res, 403, "FORBIDDEN", "Admin accounts can't be deleted from here.");
      return;
    }

    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    if (existingUser.pinHash) {
      if (parsed.data.pin) {
        const ok = await verifyUserPinWithLockout(res, existingUser, parsed.data.pin);
        if (!ok) return;
      } else if (existingUser.passwordHash && parsed.data.password) {
        const passwordMatches = await verifyPassword(parsed.data.password, existingUser.passwordHash);
        if (!passwordMatches) {
          sendError(res, 401, "INVALID_PASSWORD", "That password is incorrect.");
          return;
        }
      } else {
        sendError(res, 400, "PIN_REQUIRED", "Enter your 4-digit PIN to confirm account deletion.");
        return;
      }
    } else if (existingUser.passwordHash) {
      if (!parsed.data.password) {
        sendError(res, 400, "PASSWORD_REQUIRED", "Enter your password to confirm account deletion.");
        return;
      }
      const passwordMatches = await verifyPassword(parsed.data.password, existingUser.passwordHash);
      if (!passwordMatches) {
        sendError(res, 401, "INVALID_PASSWORD", "That password is incorrect.");
        return;
      }
    }

    const anonymizedEmail = `deleted-${existingUser.id}@deleted.circuvo.invalid`;
    await releaseActiveWork(existingUser.id, "CLOSED");

    await prisma.$transaction([
      prisma.refreshToken.deleteMany({ where: { userId: existingUser.id } }),
      prisma.emailVerificationCode.deleteMany({ where: { userId: existingUser.id } }),
      prisma.passwordResetCode.deleteMany({ where: { userId: existingUser.id } }),
      prisma.oAuthAccount.deleteMany({ where: { userId: existingUser.id } }),
      prisma.notification.deleteMany({ where: { userId: existingUser.id } }),
      prisma.pushSubscription.deleteMany({ where: { userId: existingUser.id } }),
      prisma.wasteAnalysisReport.deleteMany({ where: { requesterId: existingUser.id } }),
      prisma.greenPointsTransaction.deleteMany({ where: { userId: existingUser.id } }),
      prisma.collectorProfile.deleteMany({ where: { userId: existingUser.id } }),

      prisma.user.update({
        where: { id: existingUser.id },
        data: {
          email: anonymizedEmail,
          phone: null,
          passwordHash: null,
          pinHash: null,
          failedPinAttempts: 0,
          pinLockedUntil: null,
          fullName: "Deleted user",
          placeId: null,
          formattedAddress: null,
          latitude: null,
          longitude: null,
          avatarUrl: null,
          emailNotificationsEnabled: false,
          rewardsEmailNotificationsEnabled: false,
          referralCode: null,
        },
      }),
    ]);

    if (existingUser.avatarUrl && isCloudinaryConfigured()) {
      try {
        await deleteAvatarImage(existingUser.avatarUrl);
      } catch (err) {
        logger.error({ err }, "Failed to delete avatar from Cloudinary during account deletion");
      }
    }

    clearAuthCookies(res, requestPortal(req));
    sendData(res, 200, { success: true });
  }),
);
