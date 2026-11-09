import { Router, type Request, type Response } from "express";
import multer, { MulterError } from "multer";
import { Prisma, type CollectorProfile, type User, type CollectorProfileUpdateRequest } from "@prisma/client";
import { releaseActiveWork } from "../lib/releaseActiveWork";
import { dhakaDayKey, startOfTodayInDhaka } from "../lib/dhakaTime";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole, requireSession } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { clearAuthCookies, cookieNames, requestPortal, setAccessCookie } from "../lib/cookies";
import { signAccessTokenFor } from "../lib/authTokens";
import { logger } from "../lib/logger";
import { sha256Hex } from "../lib/hash";
import {
  GeocodingResolutionError,
  isGeocodingConfigured,
  resolveAddressFromPlaceId,
} from "../lib/geocoding";
import { deleteAvatarImage, isCloudinaryConfigured, uploadAvatarImage } from "../lib/cloudinary";
import { isAllowedImageUpload, detectImageSignature, normalizeHeicBuffer } from "../lib/imageUtils";
import { hashPassword, verifyPassword } from "../lib/passwords";
import {
  updateProfileSchema,
  updateCollectorProfileSchema,
  deleteAccountSchema,
  changePasswordSchema,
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
    verificationRejectionReason: profile.verificationRejectionReason,
    averageRating: profile.averageRating,
    totalRatings: profile.totalRatings,
  };
}


function toPublicProfile(
  user: User & {
    collectorProfile?: CollectorProfile | null;
    profileUpdateRequests?: CollectorProfileUpdateRequest[] | null;
  },
) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    accountType: user.accountType,
    isEmailVerified: user.isEmailVerified,
    hasPassword: Boolean(user.passwordHash),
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
    pendingProfileUpdate: user.profileUpdateRequests?.[0] ?? null,
  };
}

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageUpload(file)) {
      cb(new Error("UNSUPPORTED_FILE_TYPE"));
      return;
    }
    cb(null, true);
  },
});

function runAvatarUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    avatarUpload.single("avatar")(req, res, (err: any) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

usersRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { 
        collectorProfile: true,
        profileUpdateRequests: { where: { status: "PENDING" } }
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
  "/me/collector-profile",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = updateCollectorProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    // Check if the collector already has a profile (to ensure they exist)
    const existingProfile = await prisma.collectorProfile.findUnique({
      where: { userId: req.user!.id }
    });

    // Instead of updating the profile directly, create a pending update request
    // First, find if there's already a pending request
    const existingPendingRequest = await prisma.collectorProfileUpdateRequest.findFirst({
      where: {
        collectorId: req.user!.id,
        status: "PENDING"
      }
    });

    if (existingPendingRequest) {
      await prisma.collectorProfileUpdateRequest.update({
        where: { id: existingPendingRequest.id },
        data: {
          requestedChanges: parsed.data as any
        }
      });
    } else {
      await prisma.collectorProfileUpdateRequest.create({
        data: {
          collectorId: req.user!.id,
          status: "PENDING",
          requestedChanges: parsed.data as any
        }
      });
    }

    // Bump the profile's updatedAt so the admin review list (sorted by it in SQL) surfaces this collector first.
    await prisma.collectorProfile.updateMany({ where: { userId: req.user!.id }, data: { updatedAt: new Date() } });

    // Return the currently approved profile, the frontend will refetch and get the pending request from toPublicUser
    sendData(res, 200, { collectorProfile: existingProfile ? toPublicCollectorProfile(existingProfile) : null });
  }),
);


usersRouter.patch(
  "/me",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    if (req.user!.role === "COLLECTOR" && parsed.data.phone === null) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Phone number is required for collector accounts and can't be cleared.",
      );
      return;
    }

    const { placeId, formattedAddress, latitude, longitude, email, ...rest } = parsed.data;
    let updateData: Prisma.UserUpdateInput = rest;

    if (email !== undefined) {
      const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (existingUser && email !== existingUser.email) {
        updateData.email = email;
        updateData.isEmailVerified = false; // Reset verification status if email changes
      }
    }

    if (placeId !== undefined) {
      if (formattedAddress && latitude !== undefined && longitude !== undefined) {
        updateData = {
          ...updateData,
          placeId,
          formattedAddress,
          latitude,
          longitude,
        };
      } else {
        // Fallback for older clients that don't send coordinates directly
        if (!isGeocodingConfigured()) {
          sendError(
            res,
            503,
            "GEOCODING_NOT_CONFIGURED",
            "Address lookup is currently unavailable. Please try again later.",
          );
          return;
        }

        try {
          const resolved = await resolveAddressFromPlaceId(placeId);
          updateData = {
            ...updateData,
            placeId,
            formattedAddress: resolved.formattedAddress,
            latitude: resolved.latitude,
            longitude: resolved.longitude,
          };
        } catch (err) {
          if (err instanceof GeocodingResolutionError) {
            if (err.details.type === "not_found") {
              sendError(
                res,
                400,
                "VALIDATION_ERROR",
                "That address could not be found — try selecting a suggestion from the list again.",
              );
              return;
            }
            logger.error({ err: err.details }, "Geocoding upstream failure");
            sendError(
              res,
              502,
              "GEOCODING_FAILED",
              "We couldn't verify that address right now. Please try again shortly.",
            );
            return;
          }
          throw err;
        }
      }
    }

    let user: User;
    try {
      user = await prisma.user.update({
        where: { id: req.user!.id },
        data: updateData,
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
          
          if (Array.isArray(target) && target.includes("email") || target === "email" || (typeof target === 'string' && target.includes('email'))) {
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
        sendError(res, 400, "FILE_TOO_LARGE", "Avatar image must be 2MB or smaller.");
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
    });

    sendData(res, 200, { user: toPublicProfile(updated) });
  }),
);

usersRouter.get(
  "/me/ratings",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const ratings = await prisma.rating.findMany({
      where: { collectorId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        score: true,
        comment: true,
        createdAt: true,
      },
    });

    sendData(res, 200, { ratings });
  }),
);

usersRouter.get(
  "/me/stats",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const collectorId = req.user!.id;
    
    // Category totals via one GROUP BY; daily chart only reads the last 7 Dhaka days.
    const weekStart = new Date(startOfTodayInDhaka().getTime() - 6 * 24 * 60 * 60 * 1000);
    const [byCategory, recent] = await Promise.all([
      prisma.pickupRequestItem.groupBy({
        by: ["category"],
        where: { pickupRequest: { assignedCollectorId: collectorId, status: "COMPLETED" } },
        _sum: { exactWeightKg: true },
      }),
      prisma.pickupRequest.findMany({
        where: { assignedCollectorId: collectorId, status: "COMPLETED", completedAt: { gte: weekStart } },
        select: { completedAt: true, items: { select: { exactWeightKg: true } } },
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
    });
  }),
);

// Changes the password for an already-authenticated user by proving
// knowledge of the current one — unlike /auth/reset-password (which proves
// identity via an emailed OTP for someone who's locked out), this is the
// in-profile "change password" flow. OAuth-only accounts (no passwordHash
// yet) skip the current-password check and just set one for the first time.
usersRouter.patch(
  "/me/password",
  requireSession,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    // Government accounts get exactly one password change — the mandatory
    // one right after an admin creates the account. After that, the only
    // way to get a new password is for an admin to delete and recreate the
    // account (see POST/DELETE /admin/government-accounts).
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

    // Sign out every other session/device on a password change, but leave
    // this browser's own session alone so the user isn't logged out by the
    // very form they just submitted.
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

    sendData(res, 200, { success: true });
  }),
);

// Deletes everything owned solely by this user (tokens, verification codes,
// role-specific profile, notifications, waste-recognition history, points
// ledger) and anonymizes the User row itself rather than removing it —
// PickupRequest/Offer/Rating/Complaint/etc. rows
// reference this id from the *other* party's side, and deleting the row
// would either cascade-destroy that party's history or hit a foreign key
// restriction. Keeping an anonymized row means those records just show
// "Deleted user" going forward, with no schema changes required.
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
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existingUser) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }

    if (existingUser.passwordHash) {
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
    await releaseActiveWork(existingUser.id, "closed their account");

    await prisma.$transaction([
      prisma.refreshToken.deleteMany({ where: { userId: existingUser.id } }),
      prisma.emailVerificationCode.deleteMany({ where: { userId: existingUser.id } }),
      prisma.passwordResetCode.deleteMany({ where: { userId: existingUser.id } }),
      prisma.oAuthAccount.deleteMany({ where: { userId: existingUser.id } }),
      prisma.notification.deleteMany({ where: { userId: existingUser.id } }),
      prisma.wasteAnalysisReport.deleteMany({ where: { requesterId: existingUser.id } }),
      prisma.greenPointsTransaction.deleteMany({ where: { userId: existingUser.id } }),
      prisma.collectorProfile.deleteMany({ where: { userId: existingUser.id } }),

      prisma.user.update({
        where: { id: existingUser.id },
        data: {
          email: anonymizedEmail,
          phone: null,
          passwordHash: null,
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
