"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.routesRouter = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const prisma_1 = require("../lib/prisma");
const routeService_1 = require("../lib/routeService");
const pickups_1 = require("./pickups");
const routes_schemas_1 = require("./routes.schemas");
exports.routesRouter = (0, express_1.Router)();
async function requireVerifiedCollector(userId) {
    const profile = await prisma_1.prisma.collectorProfile.findUnique({ where: { userId } });
    return profile?.verificationStatus === client_1.VerificationStatus.APPROVED;
}
exports.routesRouter.get("/suggested", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (!(await requireVerifiedCollector(req.user.id))) {
        (0, apiResponse_1.sendError)(res, 403, "COLLECTOR_NOT_VERIFIED", "Your collector account must be verified before you can plan a route.");
        return;
    }
    const result = await (0, routeService_1.getSuggestedRoute)(req.user.id);
    if (!result.ok) {
        (0, apiResponse_1.sendError)(res, 409, "NO_ORIGIN", "Set your current location or service area before planning a route.");
        return;
    }
    const pickupIds = result.stops.map((s) => s.pickupRequestId);
    const [stopPickups, nearbyPickups] = await Promise.all([
        prisma_1.prisma.pickupRequest.findMany({
            where: { id: { in: pickupIds } },
            include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } } },
        }),
        prisma_1.prisma.pickupRequest.findMany({
            where: { id: { in: result.nearbyOpenPickupIds } },
            include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } } },
        }),
    ]);
    const pickupById = new Map(stopPickups.map((p) => [p.id, p]));
    const nearbyById = new Map(nearbyPickups.map((p) => [p.id, p]));
    (0, apiResponse_1.sendData)(res, 200, {
        origin: result.origin,
        stops: result.stops
            .map((s) => {
            const pickup = pickupById.get(s.pickupRequestId);
            if (!pickup)
                return null;
            return {
                sequence: s.sequence,
                distanceFromPrevKm: s.distanceFromPrevKm,
                etaMinutes: s.etaMinutes,
                pickup: (0, pickups_1.toPickupSummary)(pickup),
            };
        })
            .filter((s) => s !== null),
        nearbyOpenPickups: result.nearbyOpenPickupIds
            .map((id) => nearbyById.get(id))
            .filter((p) => p !== undefined)
            .map(pickups_1.toPickupSummary),
    });
}));
exports.routesRouter.get("/active", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const routePlan = await (0, routeService_1.getActiveRoute)(req.user.id);
    if (!routePlan) {
        (0, apiResponse_1.sendData)(res, 200, { routePlan: null });
        return;
    }
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: { id: { in: routePlan.stops.map((s) => s.pickupRequestId) } },
        include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } } },
    });
    const pickupById = new Map(pickups.map((p) => [p.id, p]));
    (0, apiResponse_1.sendData)(res, 200, {
        routePlan: {
            id: routePlan.id,
            status: routePlan.status,
            startedAt: routePlan.startedAt,
            stops: routePlan.stops
                .map((stop) => {
                const pickup = pickupById.get(stop.pickupRequestId);
                if (!pickup)
                    return null;
                return {
                    sequence: stop.sequence,
                    status: stop.status,
                    pickup: (0, pickups_1.toPickupSummary)(pickup),
                };
            })
                .filter((s) => s !== null),
        },
    });
}));
exports.routesRouter.post("/start", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (!(await requireVerifiedCollector(req.user.id))) {
        (0, apiResponse_1.sendError)(res, 403, "COLLECTOR_NOT_VERIFIED", "Your collector account must be verified before you can start a route.");
        return;
    }
    const parsed = routes_schemas_1.startRouteSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const result = await (0, routeService_1.startRoute)(req.user.id, parsed.data.pickupRequestIds);
    if (!result.ok) {
        const errorsByReason = {
            no_origin: {
                status: 409,
                code: "NO_ORIGIN",
                message: "Set your current location or service area before starting a route.",
            },
            already_active: {
                status: 409,
                code: "ROUTE_ALREADY_ACTIVE",
                message: "You already have an active route. Finish or skip its remaining stops first.",
            },
            no_valid_stops: {
                status: 400,
                code: "NO_VALID_STOPS",
                message: "None of the selected pickups are currently assigned to you.",
            },
            capacity_exceeded: {
                status: 400,
                code: "CAPACITY_EXCEEDED",
                message: "The estimated weight of the selected pickups exceeds your vehicle's maximum capacity.",
            },
        };
        const { status, code, message } = errorsByReason[result.reason];
        (0, apiResponse_1.sendError)(res, status, code, message);
        return;
    }
    (0, apiResponse_1.sendData)(res, 201, { routePlanId: result.routePlanId, firstPickupRequestId: result.firstPickupRequestId });
}));
exports.routesRouter.post("/:routePlanId/stops/:pickupRequestId/skip", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { routePlanId, pickupRequestId } = req.params;
    const result = await (0, routeService_1.skipStop)(req.user.id, routePlanId, pickupRequestId);
    if (!result.ok) {
        if (result.reason === "not_found") {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Route stop not found.");
            return;
        }
        (0, apiResponse_1.sendError)(res, 409, "STOP_NOT_SKIPPABLE", "This stop can't be skipped — it may already be in progress, visited, or skipped.");
        return;
    }
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
