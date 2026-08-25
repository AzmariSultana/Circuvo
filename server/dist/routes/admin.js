"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const asyncHandler_1 = require("../lib/asyncHandler");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const apiResponse_1 = require("../lib/apiResponse");
const client_1 = require("@prisma/client");
const notifications_1 = require("../lib/notifications");
const users_1 = require("./users");
const complaints_schemas_1 = require("./complaints.schemas");
exports.adminRouter = (0, express_1.Router)();
const verifySchema = zod_1.z.object({
    action: zod_1.z.enum(["APPROVE", "REJECT"]),
    rejectionReason: zod_1.z.string().optional(),
});
exports.adminRouter.get("/overview", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [activeRoutes, pendingPickups, completedPickupsToday, pendingCollectors] = await Promise.all([
        prisma_1.prisma.routePlan.count({ where: { status: client_1.RoutePlanStatus.ACTIVE } }),
        prisma_1.prisma.pickupRequest.count({ where: { status: client_1.PickupStatus.PENDING } }),
        prisma_1.prisma.pickupRequest.count({
            where: {
                status: client_1.PickupStatus.COMPLETED,
                updatedAt: { gte: startOfToday },
            },
        }),
        prisma_1.prisma.collectorProfile.count({ where: { verificationStatus: client_1.VerificationStatus.PENDING } }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, {
        activeRoutes,
        pendingPickups,
        completedPickupsToday,
        pendingCollectors,
    });
}));
const updateMarketPriceSchema = zod_1.z.object({
    pricePerKg: zod_1.z.number().min(0),
});
exports.adminRouter.get("/market-prices", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const prices = await prisma_1.prisma.scrapMarketPrice.findMany();
    // Return a map of category -> price for easy usage in frontend
    const priceMap = prices.reduce((acc, p) => ({ ...acc, [p.category]: p.pricePerKg }), {});
    (0, apiResponse_1.sendData)(res, 200, { prices: priceMap });
}));
exports.adminRouter.patch("/market-prices/:category", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = updateMarketPriceSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { category } = req.params;
    if (!(category in client_1.WasteCategory)) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "Invalid waste category");
        return;
    }
    const updated = await prisma_1.prisma.scrapMarketPrice.upsert({
        where: { category: category },
        update: { pricePerKg: parsed.data.pricePerKg },
        create: { category: category, pricePerKg: parsed.data.pricePerKg },
    });
    (0, apiResponse_1.sendData)(res, 200, { price: updated });
}));
exports.adminRouter.get("/collectors", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const collectors = await prisma_1.prisma.collectorProfile.findMany({
        include: {
            user: true,
        },
        orderBy: {
            createdAt: "asc",
        },
    });
    const publicCollectors = collectors.map((c) => ({
        ...(0, users_1.toPublicCollectorProfile)(c),
        user: {
            id: c.user.id,
            email: c.user.email,
            phone: c.user.phone,
            fullName: c.user.fullName,
            avatarUrl: c.user.avatarUrl,
        },
    }));
    (0, apiResponse_1.sendData)(res, 200, { collectors: publicCollectors });
}));
exports.adminRouter.patch("/collectors/:id/verify", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { action, rejectionReason } = parsed.data;
    const { id } = req.params;
    const collector = await prisma_1.prisma.collectorProfile.findUnique({
        where: { userId: id },
    });
    if (!collector) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Collector not found.");
        return;
    }
    const updated = await prisma_1.prisma.collectorProfile.update({
        where: { userId: id },
        data: {
            verificationStatus: action === "APPROVE" ? client_1.VerificationStatus.APPROVED : client_1.VerificationStatus.REJECTED,
            verificationRejectionReason: action === "REJECT" ? rejectionReason : null,
            verificationReviewedAt: new Date(),
            verificationReviewedByAdminId: req.user.id,
        },
        include: {
            user: true,
        }
    });
    const publicCollector = {
        ...(0, users_1.toPublicCollectorProfile)(updated),
        user: {
            id: updated.user.id,
            email: updated.user.email,
            phone: updated.user.phone,
            fullName: updated.user.fullName,
            avatarUrl: updated.user.avatarUrl,
        }
    };
    void (0, notifications_1.createNotification)({
        userId: id,
        type: "VERIFICATION_UPDATE",
        title: action === "APPROVE" ? "Collector Account Verified" : "Collector Verification Rejected",
        message: action === "APPROVE"
            ? "You're verified! You can now view and bid on open pickup requests."
            : `Your collector verification was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : " Please review your submitted documents and try again."}`,
    });
    (0, apiResponse_1.sendData)(res, 200, { collector: publicCollector });
}));
exports.adminRouter.get("/complaints", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const complaints = await prisma_1.prisma.complaint.findMany({
        include: {
            complainant: { select: { id: true, fullName: true, email: true, role: true } },
            againstUser: { select: { id: true, fullName: true, email: true, role: true } },
            pickupRequest: { select: { id: true, status: true } },
            resolvedByAdmin: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
    });
    (0, apiResponse_1.sendData)(res, 200, { complaints });
}));
exports.adminRouter.patch("/complaints/:id/status", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = complaints_schemas_1.updateComplaintStatusSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { status, resolutionNotes } = parsed.data;
    const { id } = req.params;
    const complaint = await prisma_1.prisma.complaint.findUnique({
        where: { id },
        include: { complainant: true },
    });
    if (!complaint) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Complaint not found.");
        return;
    }
    const updated = await prisma_1.prisma.complaint.update({
        where: { id },
        data: {
            status,
            resolutionNotes,
            resolvedAt: status === "RESOLVED" || status === "DISMISSED" ? new Date() : null,
            resolvedByAdminId: req.user.id,
        },
        include: {
            complainant: { select: { id: true, fullName: true, email: true, role: true } },
            againstUser: { select: { id: true, fullName: true, email: true, role: true } },
            pickupRequest: { select: { id: true, status: true } },
            resolvedByAdmin: { select: { id: true, fullName: true } },
        },
    });
    if (complaint.status !== status) {
        void (0, notifications_1.createNotification)({
            userId: complaint.complainant.id,
            type: "COMPLAINT_UPDATE",
            title: "Complaint Status Updated",
            message: `Your complaint (ID: ${complaint.id.slice(-6)}) status has been updated to ${status}.${resolutionNotes ? ` Admin Notes: ${resolutionNotes}` : ""}`,
        });
    }
    (0, apiResponse_1.sendData)(res, 200, { complaint: updated });
}));
const wasteAnalysisReportInclude = {
    requester: { select: { id: true, fullName: true, email: true, role: true } },
    pickupRequest: { select: { id: true, status: true, pickupDate: true, pickupFormattedAddress: true } },
    reviewedByAdmin: { select: { id: true, fullName: true } },
};
exports.adminRouter.get("/waste-analysis-reports", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const reports = await prisma_1.prisma.wasteAnalysisReport.findMany({
        where: { needsAdminReview: true },
        include: wasteAnalysisReportInclude,
        orderBy: { createdAt: "desc" },
    });
    (0, apiResponse_1.sendData)(res, 200, { reports });
}));
function bump(counts, key) {
    if (!key)
        return;
    counts[key] = (counts[key] ?? 0) + 1;
}
const TOP_CLASSIFIED_PER_CATEGORY = 20;
exports.adminRouter.get("/waste-analysis-summary", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const classified = await prisma_1.prisma.wasteAnalysisReport.findMany({
        where: { needsAdminReview: false },
        include: wasteAnalysisReportInclude,
        orderBy: { confidence: "desc" },
    });
    const summary = { byCategory: {}, byCondition: {}, byObjectType: {} };
    // Top N highest-confidence examples per category — only ones with a
    // photo, since the point is letting admins visually spot-check real
    // results rather than trust a bare count.
    const topClassified = {};
    for (const item of classified) {
        bump(summary.byCategory, item.suggestedCategory);
        bump(summary.byCondition, item.visualCondition);
        bump(summary.byObjectType, item.objectType);
        if (!item.suggestedCategory || item.photoUrls.length === 0)
            continue;
        const existing = topClassified[item.suggestedCategory] ?? [];
        if (existing.length < TOP_CLASSIFIED_PER_CATEGORY) {
            topClassified[item.suggestedCategory] = [...existing, item];
        }
    }
    (0, apiResponse_1.sendData)(res, 200, { summary, topClassified });
}));
const updateWasteAnalysisReviewSchema = zod_1.z.object({
    status: zod_1.z.enum(["REVIEWED", "DISMISSED"]),
    reviewNotes: zod_1.z.string().trim().max(1000).optional(),
});
const deleteWasteAnalysisReportsSchema = zod_1.z.object({
    ids: zod_1.z.array(zod_1.z.string()),
});
exports.adminRouter.patch("/waste-analysis-reports/:id/review", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = updateWasteAnalysisReviewSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { id } = req.params;
    const report = await prisma_1.prisma.wasteAnalysisReport.findUnique({ where: { id } });
    if (!report) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Waste analysis report not found.");
        return;
    }
    if (parsed.data.status === "DISMISSED") {
        await prisma_1.prisma.wasteAnalysisReport.delete({ where: { id } });
        (0, apiResponse_1.sendData)(res, 200, { deleted: true, id });
        return;
    }
    const updated = await prisma_1.prisma.wasteAnalysisReport.update({
        where: { id },
        data: {
            reviewStatus: parsed.data.status,
            reviewNotes: parsed.data.reviewNotes,
            reviewedAt: new Date(),
            reviewedByAdminId: req.user.id,
        },
        include: wasteAnalysisReportInclude,
    });
    (0, apiResponse_1.sendData)(res, 200, { deleted: false, report: updated });
}));
exports.adminRouter.delete("/waste-analysis-reports", rbac_1.requireAuth, (0, rbac_1.requireRole)("ADMIN"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = deleteWasteAnalysisReportsSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { count } = await prisma_1.prisma.wasteAnalysisReport.deleteMany({
        where: {
            id: { in: parsed.data.ids },
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { deletedCount: count });
}));
