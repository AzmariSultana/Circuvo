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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mobileUploadsRouter = void 0;
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importStar(require("multer"));
const prisma_1 = require("../lib/prisma");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const cloudinary_1 = require("../lib/cloudinary");
const imageUtils_1 = require("../lib/imageUtils");
const logger_1 = require("../lib/logger");
const client_1 = require("@prisma/client");
const security_1 = require("../middleware/security");
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 4;
const ALLOWED_PHOTO_MIMETYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic", // iPhone default format
    "image/heif", // iPhone HEIF variant
    "image/gif",
    "image/bmp",
]);
const photoUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_PHOTO_MIMETYPES.has(file.mimetype)) {
            cb(new Error("UNSUPPORTED_FILE_TYPE"));
            return;
        }
        cb(null, true);
    },
});
function runPhotoUpload(req, res) {
    return new Promise((resolve, reject) => {
        photoUpload.array("photos", MAX_PHOTOS)(req, res, (err) => {
            if (err)
                reject(err);
            else
                resolve();
        });
    });
}
function hashToken(token) {
    return crypto_1.default.createHash("sha256").update(token).digest("hex");
}
exports.mobileUploadsRouter = (0, express_1.Router)();
// Generate a new mobile upload session
exports.mobileUploadsRouter.post("/", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    // Generate a secure 32-byte token
    const token = crypto_1.default.randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    // Expires in 30 minutes
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const session = await prisma_1.prisma.mobileUploadSession.create({
        data: {
            tokenHash,
            userId: req.user.id,
            expiresAt,
            status: client_1.MobileUploadStatus.PENDING,
        },
    });
    (0, apiResponse_1.sendData)(res, 201, { id: session.id, token });
}));
// Check session status from desktop
exports.mobileUploadsRouter.get("/:id/status", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const session = await prisma_1.prisma.mobileUploadSession.findUnique({
        where: { id: req.params.id },
    });
    if (!session || session.userId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Session not found");
        return;
    }
    if (session.status === client_1.MobileUploadStatus.PENDING && session.expiresAt < new Date()) {
        await prisma_1.prisma.mobileUploadSession.update({
            where: { id: session.id },
            data: { status: client_1.MobileUploadStatus.EXPIRED },
        });
        session.status = client_1.MobileUploadStatus.EXPIRED;
    }
    (0, apiResponse_1.sendData)(res, 200, {
        status: session.status,
        photoUrls: session.photoUrls,
        description: session.description,
    });
}));
// Verify token validity from mobile device
exports.mobileUploadsRouter.get("/session/:token", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const tokenHash = hashToken(req.params.token);
    const session = await prisma_1.prisma.mobileUploadSession.findUnique({
        where: { tokenHash },
    });
    if (!session) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Invalid or expired session");
        return;
    }
    if (session.status === client_1.MobileUploadStatus.PENDING && session.expiresAt < new Date()) {
        await prisma_1.prisma.mobileUploadSession.update({
            where: { id: session.id },
            data: { status: client_1.MobileUploadStatus.EXPIRED },
        });
        session.status = client_1.MobileUploadStatus.EXPIRED;
    }
    (0, apiResponse_1.sendData)(res, 200, {
        status: session.status,
        expiresAt: session.expiresAt,
    });
}));
// Submit photos from mobile device — rate-limited to prevent upload spam
exports.mobileUploadsRouter.post("/session/:token/submit", security_1.uploadRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const tokenHash = hashToken(req.params.token);
    const session = await prisma_1.prisma.mobileUploadSession.findUnique({
        where: { tokenHash },
    });
    if (!session) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Invalid or expired session");
        return;
    }
    if (session.status !== client_1.MobileUploadStatus.PENDING || session.expiresAt < new Date()) {
        (0, apiResponse_1.sendError)(res, 400, "SESSION_EXPIRED", "This upload link has expired or was already used.");
        return;
    }
    try {
        await runPhotoUpload(req, res);
    }
    catch (err) {
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_FILE_SIZE") {
            (0, apiResponse_1.sendError)(res, 400, "FILE_TOO_LARGE", "Photos must be 5MB or smaller.");
            return;
        }
        if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
            (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, WebP, or HEIC images.");
            return;
        }
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
            (0, apiResponse_1.sendError)(res, 400, "TOO_MANY_FILES", `You can upload a maximum of ${MAX_PHOTOS} photos.`);
            return;
        }
        throw err;
    }
    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        (0, apiResponse_1.sendError)(res, 400, "FILE_REQUIRED", "At least one photo file is required.");
        return;
    }
    if (!(0, cloudinary_1.isCloudinaryConfigured)()) {
        (0, apiResponse_1.sendError)(res, 503, "CLOUDINARY_NOT_CONFIGURED", "Photo upload is currently unavailable. Please try again later.");
        return;
    }
    const description = req.body.description;
    const urls = [];
    for (const file of req.files) {
        try {
            const { buffer: compressed } = await (0, imageUtils_1.compressImage)(file.buffer);
            const result = await (0, cloudinary_1.uploadImage)(compressed, "circuvo/pickups");
            urls.push(result.url);
        }
        catch (err) {
            logger_1.logger.error({ err }, "Cloudinary mobile photo upload failed");
            (0, apiResponse_1.sendError)(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photo. Please try again.");
            return;
        }
    }
    await prisma_1.prisma.mobileUploadSession.update({
        where: { id: session.id },
        data: {
            status: client_1.MobileUploadStatus.COMPLETED,
            photoUrls: urls,
            description: description?.trim() || null,
        },
    });
    (0, apiResponse_1.sendData)(res, 201, { success: true });
}));
