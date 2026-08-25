"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PICKUP_STATUS_EVENT = void 0;
exports.registerPickupTrackingHandlers = registerPickupTrackingHandlers;
const client_1 = require("@prisma/client");
const paymentCalculator_1 = require("../lib/paymentCalculator");
const prisma_1 = require("../lib/prisma");
const logger_1 = require("../lib/logger");
const notifications_1 = require("../lib/notifications");
const pickupAccess_1 = require("../lib/pickupAccess");
const socket_1 = require("./socket");
const events_1 = require("./events");
Object.defineProperty(exports, "PICKUP_STATUS_EVENT", { enumerable: true, get: function () { return events_1.PICKUP_STATUS_EVENT; } });
const routeService_1 = require("../lib/routeService");
const pickups_schemas_1 = require("../routes/pickups.schemas");
const PICKUP_JOIN_EVENT = "pickup:join";
const PICKUP_LOCATION_UPDATE_EVENT = "pickup:location-update";
const PICKUP_STATUS_UPDATE_EVENT = "pickup:status-update";
const PICKUP_SUBMIT_WEIGHTS_EVENT = "pickup:submit-weights";
const PICKUP_ACCEPT_WEIGHTS_EVENT = "pickup:accept-weights";
const PICKUP_REJECT_WEIGHTS_EVENT = "pickup:reject-weights";
const PICKUP_JOINED_EVENT = "pickup:joined";
const PICKUP_LOCATION_EVENT = "pickup:location";
const PICKUP_ERROR_EVENT = "pickup:error";
const TERMINAL_STATUSES = [client_1.PickupStatus.COMPLETED, client_1.PickupStatus.CANCELLED];
function emitEvent(emitter, event, payload) {
    emitter.emit(event, payload);
}
function extractPickupRequestId(payload) {
    if (payload && typeof payload === "object" && "pickupRequestId" in payload) {
        const value = payload.pickupRequestId;
        return typeof value === "string" ? value : undefined;
    }
    return undefined;
}
function emitPickupError(socket, sourceEvent, pickupRequestId, code, message) {
    emitEvent(socket, PICKUP_ERROR_EVENT, {
        event: sourceEvent,
        pickupRequestId,
        error: { code, message },
    });
}
function safeHandler(socket, eventName, handler) {
    return (payload) => {
        handler(socket, payload).catch((err) => {
            logger_1.logger.error({ err, event: eventName, userId: socket.data.user.id }, "Unhandled error in pickup tracking socket handler");
            emitPickupError(socket, eventName, extractPickupRequestId(payload), "INTERNAL_ERROR", "Something went wrong. Please try again.");
        });
    };
}
async function handleJoin(socket, payload) {
    const parsed = pickups_schemas_1.joinPickupRoomSchema.safeParse(payload);
    if (!parsed.success) {
        emitPickupError(socket, PICKUP_JOIN_EVENT, extractPickupRequestId(payload), "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { pickupRequestId } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok) {
        emitPickupError(socket, PICKUP_JOIN_EVENT, pickupRequestId, access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN", access.reason === "not_found"
            ? "Pickup not found."
            : "You are not authorized to track this pickup.");
        return;
    }
    await socket.join((0, socket_1.pickupRoomName)(pickupRequestId));
    emitEvent(socket, PICKUP_JOINED_EVENT, { pickupRequestId, status: access.pickup.status });
}
async function handleLocationUpdate(socket, payload) {
    const parsed = pickups_schemas_1.locationUpdateSchema.safeParse(payload);
    if (!parsed.success) {
        emitPickupError(socket, PICKUP_LOCATION_UPDATE_EVENT, extractPickupRequestId(payload), "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { pickupRequestId, lat, lng } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok) {
        emitPickupError(socket, PICKUP_LOCATION_UPDATE_EVENT, pickupRequestId, access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN", access.reason === "not_found"
            ? "Pickup not found."
            : "You are not authorized to update location for this pickup.");
        return;
    }
    if (access.role !== "collector" && access.role !== "both") {
        emitPickupError(socket, PICKUP_LOCATION_UPDATE_EVENT, pickupRequestId, "FORBIDDEN", "Only the assigned collector can push location updates.");
        return;
    }
    const updatedAt = new Date();
    const result = await prisma_1.prisma.collectorProfile.updateMany({
        where: { userId: socket.data.user.id },
        data: {
            lastKnownLatitude: lat,
            lastKnownLongitude: lng,
            lastLocationUpdatedAt: updatedAt,
        },
    });
    if (result.count === 0) {
        logger_1.logger.warn({ userId: socket.data.user.id, pickupRequestId }, "Location update from a collector with no CollectorProfile row");
        emitPickupError(socket, PICKUP_LOCATION_UPDATE_EVENT, pickupRequestId, "COLLECTOR_PROFILE_NOT_FOUND", "Your collector profile could not be found.");
        return;
    }
    emitEvent((0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId)), PICKUP_LOCATION_EVENT, {
        pickupRequestId,
        lat,
        lng,
        updatedAt,
    });
}
async function handleStatusUpdate(socket, payload) {
    const parsed = pickups_schemas_1.statusUpdateSchema.safeParse(payload);
    if (!parsed.success) {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, extractPickupRequestId(payload), "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { pickupRequestId, status } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok) {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN", access.reason === "not_found"
            ? "Pickup not found."
            : "You are not authorized to update status for this pickup.");
        return;
    }
    if (access.role !== "collector" && access.role !== "both") {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, "FORBIDDEN", "Only the assigned collector can update pickup status.");
        return;
    }
    if (TERMINAL_STATUSES.includes(access.pickup.status)) {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, "VALIDATION_ERROR", `This pickup is already ${access.pickup.status.toLowerCase()} and its status cannot be changed further.`);
        return;
    }
    // Enforce forward transitions only for standard status updates
    if (access.pickup.status === client_1.PickupStatus.VERIFYING_WEIGHTS) {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, "VALIDATION_ERROR", "Cannot update status directly while verifying weights.");
        return;
    }
    if (access.pickup.status === client_1.PickupStatus.ARRIVED &&
        status !== client_1.PickupStatus.ARRIVED &&
        status !== client_1.PickupStatus.EN_ROUTE) {
        emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, "VALIDATION_ERROR", "Cannot change status from ARRIVED using this method.");
        return;
    }
    const [updatedPickup, trackingEvent] = (await prisma_1.prisma.$transaction([
        prisma_1.prisma.pickupRequest.update({ where: { id: pickupRequestId }, data: { status } }),
        prisma_1.prisma.pickupTrackingEvent.create({ data: { pickupRequestId, status } }),
    ]));
    emitEvent((0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId)), events_1.PICKUP_STATUS_EVENT, {
        pickupRequestId,
        status: updatedPickup.status,
        createdAt: trackingEvent.createdAt,
    });
    void (0, notifications_1.createNotification)({
        userId: updatedPickup.requesterId,
        type: "PICKUP_STATUS_UPDATE",
        title: "Pickup Status Updated",
        message: `Your pickup is now ${status.replace("_", " ")}.`,
        relatedPickupRequestId: pickupRequestId,
        emailPreference: "emailNotificationsEnabled",
    });
}
async function handleSubmitWeights(socket, payload) {
    const parsed = pickups_schemas_1.submitWeightsSchema.safeParse(payload);
    if (!parsed.success) {
        emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, extractPickupRequestId(payload), "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { pickupRequestId, weights } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok || (access.role !== "collector" && access.role !== "both")) {
        emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the assigned collector can submit weights.");
        return;
    }
    if (access.pickup.status !== client_1.PickupStatus.ARRIVED) {
        emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in ARRIVED status to submit weights.");
        return;
    }
    const [updatedPickup, trackingEvent] = await prisma_1.prisma.$transaction(async (tx) => {
        const pickup = await tx.pickupRequest.update({
            where: { id: pickupRequestId },
            data: { status: client_1.PickupStatus.VERIFYING_WEIGHTS },
        });
        for (const [category, exactWeightKg] of Object.entries(weights)) {
            await tx.pickupRequestItem.updateMany({
                where: { pickupRequestId, category: category },
                data: { exactWeightKg },
            });
        }
        const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: client_1.PickupStatus.VERIFYING_WEIGHTS } });
        return [pickup, tracking];
    });
    emitEvent((0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId)), events_1.PICKUP_STATUS_EVENT, {
        pickupRequestId,
        status: updatedPickup.status,
        createdAt: trackingEvent.createdAt,
    });
    void (0, notifications_1.createNotification)({
        userId: updatedPickup.requesterId,
        type: "PICKUP_STATUS_UPDATE",
        title: "Weights Submitted",
        message: `The collector has submitted the exact weights for your pickup. Please verify them.`,
        relatedPickupRequestId: pickupRequestId,
        emailPreference: "emailNotificationsEnabled",
    });
}
async function handleAcceptWeights(socket, payload) {
    const parsed = pickups_schemas_1.acceptWeightsSchema.safeParse(payload);
    if (!parsed.success)
        return;
    const { pickupRequestId } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok || (access.role !== "requester" && access.role !== "both")) {
        emitPickupError(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the requester can accept weights.");
        return;
    }
    if (access.pickup.status !== client_1.PickupStatus.VERIFYING_WEIGHTS) {
        emitPickupError(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in VERIFYING_WEIGHTS status.");
        return;
    }
    const [updatedPickup, trackingEvent] = await prisma_1.prisma.$transaction([
        prisma_1.prisma.pickupRequest.update({ where: { id: pickupRequestId }, data: { status: client_1.PickupStatus.COMPLETED } }),
        prisma_1.prisma.pickupTrackingEvent.create({ data: { pickupRequestId, status: client_1.PickupStatus.COMPLETED } }),
    ]);
    if (updatedPickup.assignedCollectorId) {
        try {
            const { amount, customerId } = await (0, paymentCalculator_1.calculateSmartPickupAmount)(pickupRequestId);
            await prisma_1.prisma.payment.create({
                data: {
                    pickupId: pickupRequestId,
                    customerId,
                    payerId: updatedPickup.assignedCollectorId,
                    amount,
                    paymentMethod: client_1.PaymentMethod.NOT_SELECTED,
                    status: client_1.PaymentStatus.PENDING,
                }
            });
        }
        catch (err) {
            logger_1.logger.error({ err, pickupRequestId }, "Failed to auto-create pending payment");
        }
    }
    emitEvent((0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId)), events_1.PICKUP_STATUS_EVENT, {
        pickupRequestId,
        status: updatedPickup.status,
        createdAt: trackingEvent.createdAt,
    });
    await (0, routeService_1.advanceRouteIfNeeded)(pickupRequestId);
    if (updatedPickup.assignedCollectorId) {
        void (0, notifications_1.createNotification)({
            userId: updatedPickup.assignedCollectorId,
            type: "PICKUP_STATUS_UPDATE",
            title: "Pickup Completed",
            message: `The household has verified the weights. Please proceed to payment.`,
            relatedPickupRequestId: pickupRequestId,
            emailPreference: "emailNotificationsEnabled",
        });
    }
}
async function handleRejectWeights(socket, payload) {
    const parsed = pickups_schemas_1.rejectWeightsSchema.safeParse(payload);
    if (!parsed.success)
        return;
    const { pickupRequestId } = parsed.data;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(socket.data.user.id, pickupRequestId);
    if (!access.ok || (access.role !== "requester" && access.role !== "both")) {
        emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the requester can reject weights.");
        return;
    }
    if (access.pickup.status !== client_1.PickupStatus.VERIFYING_WEIGHTS) {
        emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in VERIFYING_WEIGHTS status.");
        return;
    }
    const [updatedPickup, trackingEvent] = await prisma_1.prisma.$transaction([
        prisma_1.prisma.pickupRequest.update({ where: { id: pickupRequestId }, data: { status: client_1.PickupStatus.ARRIVED } }),
        prisma_1.prisma.pickupTrackingEvent.create({ data: { pickupRequestId, status: client_1.PickupStatus.ARRIVED } }),
    ]);
    emitEvent((0, socket_1.getIO)().to((0, socket_1.pickupRoomName)(pickupRequestId)), events_1.PICKUP_STATUS_EVENT, {
        pickupRequestId,
        status: updatedPickup.status,
        createdAt: trackingEvent.createdAt,
    });
    if (updatedPickup.assignedCollectorId) {
        void (0, notifications_1.createNotification)({
            userId: updatedPickup.assignedCollectorId,
            type: "PICKUP_STATUS_UPDATE",
            title: "Weights Rejected",
            message: `The household has rejected the submitted weights. Please re-verify and submit again.`,
            relatedPickupRequestId: pickupRequestId,
            emailPreference: "emailNotificationsEnabled",
        });
    }
}
function registerPickupTrackingHandlers(io) {
    io.on("connection", (socket) => {
        socket.on(PICKUP_JOIN_EVENT, safeHandler(socket, PICKUP_JOIN_EVENT, handleJoin));
        socket.on(PICKUP_LOCATION_UPDATE_EVENT, safeHandler(socket, PICKUP_LOCATION_UPDATE_EVENT, handleLocationUpdate));
        socket.on(PICKUP_STATUS_UPDATE_EVENT, safeHandler(socket, PICKUP_STATUS_UPDATE_EVENT, handleStatusUpdate));
        socket.on(PICKUP_SUBMIT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, handleSubmitWeights));
        socket.on(PICKUP_ACCEPT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, handleAcceptWeights));
        socket.on(PICKUP_REJECT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_REJECT_WEIGHTS_EVENT, handleRejectWeights));
    });
}
