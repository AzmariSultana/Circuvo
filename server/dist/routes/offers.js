"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.offersRouter = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const prisma_1 = require("../lib/prisma");
const logger_1 = require("../lib/logger");
const notifications_1 = require("../lib/notifications");
const routeService_1 = require("../lib/routeService");
const emitToRoom_1 = require("../realtime/emitToRoom");
const pickupEvents_1 = require("../realtime/pickupEvents");
const offers_schemas_1 = require("./offers.schemas");
exports.offersRouter = (0, express_1.Router)();
function toOfferSummary(offer) {
    return {
        id: offer.id,
        pickupRequestId: offer.pickupRequestId,
        collectorId: offer.collectorId,
        bidAmount: offer.bidAmount,
        bidAmountsPerKg: offer.bidAmountsPerKg,
        message: offer.message,
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
    };
}
exports.offersRouter.post("/", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = offers_schemas_1.submitOfferSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { pickupRequestId, bidAmount, bidAmountsPerKg, message } = parsed.data;
    const collectorProfile = await prisma_1.prisma.collectorProfile.findUnique({
        where: { userId: req.user.id },
    });
    if (collectorProfile?.verificationStatus !== client_1.VerificationStatus.APPROVED) {
        (0, apiResponse_1.sendError)(res, 403, "COLLECTOR_NOT_VERIFIED", "Your collector account must be verified before you can submit an offer.");
        return;
    }
    const pickup = await prisma_1.prisma.pickupRequest.findUnique({ where: { id: pickupRequestId } });
    if (!pickup) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
    }
    if (pickup.status !== client_1.PickupStatus.PENDING) {
        (0, apiResponse_1.sendError)(res, 409, "PICKUP_NOT_OPEN", `This pickup is no longer open for offers (current status: ${pickup.status}).`);
        return;
    }
    let offer;
    try {
        offer = await prisma_1.prisma.offer.create({
            data: {
                pickupRequestId,
                collectorId: req.user.id,
                bidAmount,
                bidAmountsPerKg,
                message,
            },
        });
    }
    catch (err) {
        if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            (0, apiResponse_1.sendError)(res, 409, "OFFER_ALREADY_EXISTS", "You have already submitted an offer on this pickup.");
            return;
        }
        throw err;
    }
    // Notify the requester about the new offer
    void (0, notifications_1.createNotification)({
        userId: pickup.requesterId,
        type: "OFFER_RECEIVED",
        title: "New Offer Received",
        message: `A collector has submitted a new bid on your pickup request.`,
        relatedPickupRequestId: pickup.id,
        emailPreference: "emailNotificationsEnabled",
    });
    (0, apiResponse_1.sendData)(res, 201, { offer: toOfferSummary(offer) });
}));
exports.offersRouter.post("/:offerId/accept", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { offerId } = req.params;
    const offer = await prisma_1.prisma.offer.findUnique({
        where: { id: offerId },
        include: { pickupRequest: true },
    });
    if (!offer) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Offer not found.");
        return;
    }
    if (offer.pickupRequest.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only the request's owner can accept an offer on it.");
        return;
    }
    if (offer.pickupRequest.status !== client_1.PickupStatus.PENDING) {
        (0, apiResponse_1.sendError)(res, 409, "PICKUP_NOT_OPEN", `This pickup is no longer open for offers (current status: ${offer.pickupRequest.status}).`);
        return;
    }
    if (offer.status !== client_1.OfferStatus.PENDING) {
        (0, apiResponse_1.sendError)(res, 409, "OFFER_NOT_PENDING", "This offer is no longer pending.");
        return;
    }
    const result = await prisma_1.prisma.$transaction(async (tx) => {
        const claimed = await tx.pickupRequest.updateMany({
            where: { id: offer.pickupRequestId, status: client_1.PickupStatus.PENDING },
            data: { status: client_1.PickupStatus.ASSIGNED, assignedCollectorId: offer.collectorId },
        });
        if (claimed.count === 0) {
            return null;
        }
        // Grab the other pending bidders *before* rejecting them, so we know
        // who to notify that they didn't get this pickup.
        const otherPendingOffers = await tx.offer.findMany({
            where: {
                pickupRequestId: offer.pickupRequestId,
                id: { not: offer.id },
                status: client_1.OfferStatus.PENDING,
            },
            select: { collectorId: true },
        });
        const acceptedOffer = await tx.offer.update({
            where: { id: offer.id },
            data: { status: client_1.OfferStatus.ACCEPTED },
        });
        await tx.offer.updateMany({
            where: {
                pickupRequestId: offer.pickupRequestId,
                id: { not: offer.id },
                status: client_1.OfferStatus.PENDING,
            },
            data: { status: client_1.OfferStatus.REJECTED },
        });
        await tx.pickupTrackingEvent.create({
            data: { pickupRequestId: offer.pickupRequestId, status: client_1.PickupStatus.ASSIGNED },
        });
        const updatedPickup = await tx.pickupRequest.findUniqueOrThrow({
            where: { id: offer.pickupRequestId },
        });
        return { offer: acceptedOffer, pickup: updatedPickup, rejectedCollectorIds: otherPendingOffers.map((o) => o.collectorId) };
    });
    if (!result) {
        (0, apiResponse_1.sendError)(res, 409, "PICKUP_NOT_OPEN", "This pickup was already assigned to another collector.");
        return;
    }
    try {
        (0, emitToRoom_1.emitToRoom)(offer.pickupRequestId, pickupEvents_1.PICKUP_STATUS_EVENT, {
            pickupRequestId: offer.pickupRequestId,
            status: result.pickup.status,
            createdAt: result.pickup.updatedAt,
        });
    }
    catch (err) {
        logger_1.logger.debug({ err, pickupRequestId: offer.pickupRequestId }, "Skipped real-time broadcast for REST offer accept");
    }
    void (0, routeService_1.attachPickupToActiveRouteIfAny)(offer.collectorId, offer.pickupRequestId);
    // Notify the collector that their offer was accepted
    void (0, notifications_1.createNotification)({
        userId: offer.collectorId,
        type: "PICKUP_STATUS_UPDATE",
        title: "Offer Accepted!",
        message: `Your bid for the pickup request has been accepted. You have been assigned the pickup.`,
        relatedPickupRequestId: offer.pickupRequestId,
        emailPreference: "emailNotificationsEnabled",
    });
    // Notify the other bidders that they didn't get this one
    for (const collectorId of result.rejectedCollectorIds) {
        void (0, notifications_1.createNotification)({
            userId: collectorId,
            type: "GENERIC",
            title: "Offer Not Selected",
            message: "The household chose another collector for this pickup request.",
            relatedPickupRequestId: offer.pickupRequestId,
        });
    }
    (0, apiResponse_1.sendData)(res, 200, {
        offer: toOfferSummary(result.offer),
        pickup: {
            id: result.pickup.id,
            status: result.pickup.status,
            assignedCollectorId: result.pickup.assignedCollectorId,
            updatedAt: result.pickup.updatedAt,
        },
    });
}));
