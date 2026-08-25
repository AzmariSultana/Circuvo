"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateComplaintStatusSchema = exports.createComplaintSchema = void 0;
const zod_1 = require("zod");
exports.createComplaintSchema = zod_1.z.object({
    requestId: zod_1.z.string().min(6, "Request ID is too short (must be at least 6 characters)"),
    againstUserId: zod_1.z.string().optional(),
    description: zod_1.z.string().min(10, "Description must be at least 10 characters long").max(1000),
});
exports.updateComplaintStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]),
    resolutionNotes: zod_1.z.string().optional(),
});
