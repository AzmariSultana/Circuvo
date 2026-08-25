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
exports.complaintsRouter = void 0;
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const asyncHandler_1 = require("../lib/asyncHandler");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const apiResponse_1 = require("../lib/apiResponse");
const complaints_schemas_1 = require("./complaints.schemas");
const multer_1 = __importStar(require("multer"));
const cloudinary_1 = require("../lib/cloudinary");
const logger_1 = require("../lib/logger");
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2MB
const PHOTO_MIME_EXTENSIONS = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const photoUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!PHOTO_MIME_EXTENSIONS[file.mimetype]) {
            cb(new Error("UNSUPPORTED_FILE_TYPE"));
            return;
        }
        cb(null, true);
    },
});
function runPhotoUpload(req, res) {
    return new Promise((resolve, reject) => {
        photoUpload.array("photos", 2)(req, res, (err) => {
            if (err)
                reject(err);
            else
                resolve();
        });
    });
}
exports.complaintsRouter = (0, express_1.Router)();
exports.complaintsRouter.post("/", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    try {
        await runPhotoUpload(req, res);
    }
    catch (err) {
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_FILE_SIZE") {
            (0, apiResponse_1.sendError)(res, 400, "FILE_TOO_LARGE", "Photos must be 2MB or smaller.");
            return;
        }
        if (err instanceof Error && err.message === "UNSUPPORTED_FILE_TYPE") {
            (0, apiResponse_1.sendError)(res, 400, "UNSUPPORTED_FILE_TYPE", "Photos must be JPEG, PNG, or WebP images.");
            return;
        }
        if (err instanceof multer_1.MulterError && err.code === "LIMIT_UNEXPECTED_FILE") {
            (0, apiResponse_1.sendError)(res, 400, "TOO_MANY_FILES", "You can upload a maximum of 2 photos.");
            return;
        }
        throw err;
    }
    const parsed = complaints_schemas_1.createComplaintSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { requestId, againstUserId, description } = parsed.data;
    const searchId = requestId.trim().toLowerCase();
    // Verify the request exists by partial ID matching
    const pickupRequests = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            OR: [
                { id: { endsWith: searchId } },
                { id: { startsWith: searchId } },
            ]
        },
    });
    if (pickupRequests.length === 0) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Request not found.");
        return;
    }
    if (pickupRequests.length > 1) {
        (0, apiResponse_1.sendError)(res, 400, "AMBIGUOUS_ID", "Request ID matches multiple records. Please provide a more specific ID.");
        return;
    }
    const actualPickupRequestId = pickupRequests.length === 1 ? pickupRequests[0].id : null;
    const photos = [];
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
        if (!(0, cloudinary_1.isCloudinaryConfigured)()) {
            (0, apiResponse_1.sendError)(res, 503, "CLOUDINARY_NOT_CONFIGURED", "Photo upload is currently unavailable. Please try again later.");
            return;
        }
        for (const file of req.files) {
            try {
                const result = await (0, cloudinary_1.uploadImage)(file.buffer, "circuvo/complaints");
                photos.push(result.url);
            }
            catch (err) {
                logger_1.logger.error({ err }, "Cloudinary complaint photo upload failed");
                (0, apiResponse_1.sendError)(res, 502, "PHOTO_UPLOAD_FAILED", "Couldn't upload photo. Please try again.");
                return;
            }
        }
    }
    const complaint = await prisma_1.prisma.complaint.create({
        data: {
            complainantId: req.user.id,
            pickupRequestId: actualPickupRequestId,
            againstUserId,
            description,
            status: "OPEN",
            photos,
        },
        include: {
            againstUser: { select: { id: true, fullName: true, email: true } },
            pickupRequest: { select: { id: true, status: true } },
        }
    });
    (0, apiResponse_1.sendData)(res, 201, { complaint });
}));
exports.complaintsRouter.get("/", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const complaints = await prisma_1.prisma.complaint.findMany({
        where: { complainantId: req.user.id },
        include: {
            againstUser: { select: { id: true, fullName: true, email: true } },
            pickupRequest: { select: { id: true, status: true, pickupDate: true, pickupFormattedAddress: true } },
            resolvedByAdmin: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
    });
    (0, apiResponse_1.sendData)(res, 200, { complaints });
}));
