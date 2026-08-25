"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRouter = void 0;
exports.toPublicCollectorProfile = toPublicCollectorProfile;
const express_1 = require("express");
const multer_1 = __importStar(require("multer"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../lib/prisma");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const cookies_1 = require("../lib/cookies");
const logger_1 = require("../lib/logger");
const hash_1 = require("../lib/hash");
const geocoding_1 = require("../lib/geocoding");
const cloudinary_1 = require("../lib/cloudinary");
const passwords_1 = require("../lib/passwords");
const users_schemas_1 = require("./users.schemas");
exports.usersRouter = (0, express_1.Router)();
function toPublicCollectorProfile(profile) {
    return {
        vehicleType: profile.vehicleType,
        vehicleNumber: profile.vehicleNumber,
        licenseNumber: profile.licenseNumber,
        nidNumber: profile.nidNumber,
        presentAddress: profile.presentAddress,
        permanentAddress: profile.permanentAddress,
        serviceArea: profile.serviceArea,
        serviceAreaPlaceId: profile.serviceAreaPlaceId,
        serviceAreaFormattedAddress: profile.serviceAreaFormattedAddress,
        serviceAreaLatitude: profile.serviceAreaLatitude,
        serviceAreaLongitude: profile.serviceAreaLongitude,
        serviceAreaRadiusKm: profile.serviceAreaRadiusKm,
        verificationStatus: profile.verificationStatus,
        verificationRejectionReason: profile.verificationRejectionReason,
        averageRating: profile.averageRating,
        totalRatings: profile.totalRatings,
    };
}
function toPublicProfile(user) {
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
        smsNotificationsEnabled: user.smsNotificationsEnabled,
        rewardsEmailNotificationsEnabled: user.rewardsEmailNotificationsEnabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        collectorProfile: user.collectorProfile ? toPublicCollectorProfile(user.collectorProfile) : null,
    };
}
const AVATAR_MIME_EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
function detectImageSignature(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { ext: "jpg" };
    }
    if (buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a) {
        return { ext: "png" };
    }
    if (buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP") {
        return { ext: "webp" };
    }
    return null;
}
const avatarUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: MAX_AVATAR_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!AVATAR_MIME_EXTENSIONS[file.mimetype]) {
            cb(new Error("UNSUPPORTED_FILE_TYPE"));
            return;
        }
        cb(null, true);
    },
});
function runAvatarUpload(req, res) {
    return new Promise((resolve, reject) => {
        avatarUpload.single("avatar")(req, res, (err) => {
            if (err)
                reject(err);
            else
                resolve();
        });
    });
}
exports.usersRouter.get("/me", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.user.id },
        include: { collectorProfile: true },
    });
    if (!user) {
        (0, cookies_1.clearAuthCookies)(res);
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicProfile(user) });
}));
exports.usersRouter.patch("/me/collector-profile", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = users_schemas_1.updateCollectorProfileSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { vehicleType, vehicleNumber, licenseNumber, nidNumber, presentAddress, permanentAddress, serviceArea, serviceAreaPlaceId, serviceAreaFormattedAddress, serviceAreaLatitude, serviceAreaLongitude, serviceAreaRadiusKm } = parsed.data;
    const collectorProfile = await prisma_1.prisma.collectorProfile.upsert({
        where: { userId: req.user.id },
        create: {
            userId: req.user.id,
            vehicleType,
            vehicleNumber,
            licenseNumber,
            nidNumber,
            presentAddress,
            permanentAddress,
            serviceArea,
            serviceAreaPlaceId,
            serviceAreaFormattedAddress,
            serviceAreaLatitude,
            serviceAreaLongitude,
            serviceAreaRadiusKm,
            verificationStatus: "PENDING",
        },
        update: {
            vehicleType,
            vehicleNumber,
            licenseNumber,
            nidNumber,
            presentAddress,
            permanentAddress,
            serviceArea,
            serviceAreaPlaceId,
            serviceAreaFormattedAddress,
            serviceAreaLatitude,
            serviceAreaLongitude,
            serviceAreaRadiusKm,
            verificationStatus: "PENDING",
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { collectorProfile: toPublicCollectorProfile(collectorProfile) });
}));
exports.usersRouter.patch("/me", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = users_schemas_1.updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    if (req.user.role === "COLLECTOR" && parsed.data.phone === null) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "Phone number is required for collector accounts and can't be cleared.");
        return;
    }
    const { placeId, formattedAddress, latitude, longitude, email, ...rest } = parsed.data;
    let updateData = rest;
    if (email !== undefined) {
        const existingUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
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
        }
        else {
            // Fallback for older clients that don't send coordinates directly
            if (!(0, geocoding_1.isGeocodingConfigured)()) {
                (0, apiResponse_1.sendError)(res, 503, "GEOCODING_NOT_CONFIGURED", "Address lookup is currently unavailable. Please try again later.");
                return;
            }
            try {
                const resolved = await (0, geocoding_1.resolveAddressFromPlaceId)(placeId);
                updateData = {
                    ...updateData,
                    placeId,
                    formattedAddress: resolved.formattedAddress,
                    latitude: resolved.latitude,
                    longitude: resolved.longitude,
                };
            }
            catch (err) {
                if (err instanceof geocoding_1.GeocodingResolutionError) {
                    if (err.details.type === "not_found") {
                        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "That address could not be found — try selecting a suggestion from the list again.");
                        return;
                    }
                    logger_1.logger.error({ err: err.details }, "Geocoding upstream failure");
                    (0, apiResponse_1.sendError)(res, 502, "GEOCODING_FAILED", "We couldn't verify that address right now. Please try again shortly.");
                    return;
                }
                throw err;
            }
        }
    }
    let user;
    try {
        user = await prisma_1.prisma.user.update({
            where: { id: req.user.id },
            data: updateData,
        });
    }
    catch (err) {
        if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
            if (err.code === "P2025") {
                (0, cookies_1.clearAuthCookies)(res);
                (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
                return;
            }
            if (err.code === "P2002") {
                const target = err.meta?.target;
                if (Array.isArray(target) && target.includes("email") || target === "email" || (typeof target === 'string' && target.includes('email'))) {
                    (0, apiResponse_1.sendError)(res, 409, "EMAIL_IN_USE", "That email address is already linked to another account.");
                    return;
                }
                (0, apiResponse_1.sendError)(res, 409, "PHONE_IN_USE", "That phone number is already linked to another account.");
                return;
            }
        }
        throw err;
    }
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicProfile(user) });
}));
exports.usersRouter.post("/me/avatar", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const existingUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!existingUser) {
        (0, cookies_1.clearAuthCookies)(res);
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    try {
        await runAvatarUpload(req, res);
    }
    catch (err) {
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_FILE_SIZE") {
            (0, apiResponse_1.sendError)(res, 400, "FILE_TOO_LARGE", "Avatar image must be 2MB or smaller.");
            return;
        }
        if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
            (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Avatar must be a JPEG, PNG, or WebP image.");
            return;
        }
        throw err;
    }
    if (!req.file) {
        (0, apiResponse_1.sendError)(res, 400, "FILE_REQUIRED", "An avatar image file is required (multipart field name: avatar).");
        return;
    }
    const signature = detectImageSignature(req.file.buffer);
    if (!signature) {
        (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Avatar must be a JPEG, PNG, or WebP image.");
        return;
    }
    if (!(0, cloudinary_1.isCloudinaryConfigured)()) {
        (0, apiResponse_1.sendError)(res, 503, "CLOUDINARY_NOT_CONFIGURED", "Avatar upload is currently unavailable. Please try again later.");
        return;
    }
    let publicId;
    try {
        ({ publicId } = await (0, cloudinary_1.uploadAvatarImage)(req.file.buffer, existingUser.id));
    }
    catch (err) {
        logger_1.logger.error({ err }, "Cloudinary avatar upload failed");
        (0, apiResponse_1.sendError)(res, 502, "AVATAR_UPLOAD_FAILED", "Couldn't upload that image. Please try again.");
        return;
    }
    const updated = await prisma_1.prisma.user.update({
        where: { id: existingUser.id },
        data: { avatarUrl: publicId },
    });
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicProfile(updated) });
}));
exports.usersRouter.get("/me/ratings", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ratings = await prisma_1.prisma.rating.findMany({
        where: { collectorId: req.user.id },
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            score: true,
            comment: true,
            createdAt: true,
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { ratings });
}));
exports.usersRouter.get("/me/stats", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const collectorId = req.user.id;
    // Get pickups completed by this collector
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            assignedCollectorId: collectorId,
            status: "COMPLETED",
        },
        include: {
            items: true,
            weightRecord: true,
        },
    });
    const categoryStats = {};
    const dailyStats = {};
    // Initialize daily stats for the last 7 days
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split("T")[0];
        dailyStats[dateStr] = 0;
    }
    pickups.forEach((pickup) => {
        // For category stats, use the exactWeightKg if available (from items)
        pickup.items.forEach((item) => {
            const weight = item.exactWeightKg || 0;
            if (!categoryStats[item.category]) {
                categoryStats[item.category] = 0;
            }
            categoryStats[item.category] += weight;
        });
        // For daily stats, use the exactWeightKg sum of all items
        // Group by the day the pickup was updated to COMPLETED (updatedAt)
        const dateStr = pickup.updatedAt.toISOString().split("T")[0];
        if (dailyStats[dateStr] !== undefined) {
            const totalWeight = pickup.items.reduce((sum, item) => sum + (item.exactWeightKg || 0), 0);
            dailyStats[dateStr] += totalWeight;
        }
    });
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
    (0, apiResponse_1.sendData)(res, 200, {
        categoryStats: formattedCategoryStats,
        dailyStats: formattedDailyStats,
    });
}));
// Changes the password for an already-authenticated user by proving
// knowledge of the current one — unlike /auth/reset-password (which proves
// identity via an emailed OTP for someone who's locked out), this is the
// in-profile "change password" flow. OAuth-only accounts (no passwordHash
// yet) skip the current-password check and just set one for the first time.
exports.usersRouter.patch("/me/password", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = users_schemas_1.changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const existingUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!existingUser) {
        (0, cookies_1.clearAuthCookies)(res);
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    if (existingUser.passwordHash) {
        if (!parsed.data.currentPassword) {
            (0, apiResponse_1.sendError)(res, 400, "CURRENT_PASSWORD_REQUIRED", "Enter your current password to continue.");
            return;
        }
        const passwordMatches = await (0, passwords_1.verifyPassword)(parsed.data.currentPassword, existingUser.passwordHash);
        if (!passwordMatches) {
            (0, apiResponse_1.sendError)(res, 401, "INVALID_PASSWORD", "That current password is incorrect.");
            return;
        }
    }
    const passwordHash = await (0, passwords_1.hashPassword)(parsed.data.newPassword);
    // Sign out every other session/device on a password change, but leave
    // this browser's own session alone so the user isn't logged out by the
    // very form they just submitted.
    const currentRefreshToken = req.cookies?.[cookies_1.REFRESH_TOKEN_COOKIE];
    const currentTokenHash = currentRefreshToken ? (0, hash_1.sha256Hex)(currentRefreshToken) : null;
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.user.update({
            where: { id: existingUser.id },
            data: { passwordHash },
        }),
        prisma_1.prisma.refreshToken.updateMany({
            where: {
                userId: existingUser.id,
                revokedAt: null,
                ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
            },
            data: { revokedAt: new Date() },
        }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
// Deletes everything owned solely by this user (tokens, verification codes,
// role-specific profile, notifications, waste-recognition history, points
// ledger) and anonymizes the User row itself rather than removing it —
// PickupRequest/Offer/Rating/Complaint/BulkMarketplaceRequest/etc. rows
// reference this id from the *other* party's side, and deleting the row
// would either cascade-destroy that party's history or hit a foreign key
// restriction. Keeping an anonymized row means those records just show
// "Deleted user" going forward, with no schema changes required.
exports.usersRouter.delete("/me", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (req.user.role === "ADMIN") {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Admin accounts can't be deleted from here.");
        return;
    }
    const parsed = users_schemas_1.deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const existingUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!existingUser) {
        (0, cookies_1.clearAuthCookies)(res);
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    if (existingUser.passwordHash) {
        if (!parsed.data.password) {
            (0, apiResponse_1.sendError)(res, 400, "PASSWORD_REQUIRED", "Enter your password to confirm account deletion.");
            return;
        }
        const passwordMatches = await (0, passwords_1.verifyPassword)(parsed.data.password, existingUser.passwordHash);
        if (!passwordMatches) {
            (0, apiResponse_1.sendError)(res, 401, "INVALID_PASSWORD", "That password is incorrect.");
            return;
        }
    }
    const anonymizedEmail = `deleted-${existingUser.id}@deleted.circuvo.invalid`;
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.refreshToken.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.emailVerificationCode.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.passwordResetCode.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.oAuthAccount.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.notification.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.wasteAnalysisReport.deleteMany({ where: { requesterId: existingUser.id } }),
        prisma_1.prisma.mobileRechargeTransaction.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.greenPointsTransaction.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.collectorProfile.deleteMany({ where: { userId: existingUser.id } }),
        prisma_1.prisma.user.update({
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
                smsNotificationsEnabled: false,
                rewardsEmailNotificationsEnabled: false,
                referralCode: null,
                sustainabilityCertificateUrl: null,
            },
        }),
    ]);
    if (existingUser.avatarUrl && (0, cloudinary_1.isCloudinaryConfigured)()) {
        try {
            await (0, cloudinary_1.deleteAvatarImage)(existingUser.avatarUrl);
        }
        catch (err) {
            logger_1.logger.error({ err }, "Failed to delete avatar from Cloudinary during account deletion");
        }
    }
    (0, cookies_1.clearAuthCookies)(res);
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
