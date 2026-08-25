"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSuggestedRoute = getSuggestedRoute;
exports.startRoute = startRoute;
exports.advanceRouteIfNeeded = advanceRouteIfNeeded;
exports.attachPickupToActiveRouteIfAny = attachPickupToActiveRouteIfAny;
exports.skipStop = skipStop;
exports.getActiveRoute = getActiveRoute;
const client_1 = require("@prisma/client");
const prisma_1 = require("./prisma");
const logger_1 = require("./logger");
const notifications_1 = require("./notifications");
const emitToRoom_1 = require("../realtime/emitToRoom");
const events_1 = require("../realtime/events");
const routeOptimizationAsync_1 = require("./routeOptimizationAsync");
const osrmClient_1 = require("./osrmClient");
const geoDistance_1 = require("./geoDistance");
const vehicleCapacity_1 = require("./vehicleCapacity");
const ROUTE_CANDIDATE_LIMIT = 30;
const NEARBY_OPEN_PICKUP_LIMIT = 5;
async function resolveCollectorOrigin(collectorId) {
    const profile = await prisma_1.prisma.collectorProfile.findUnique({ where: { userId: collectorId } });
    if (!profile)
        return null;
    if (profile.lastKnownLatitude !== null && profile.lastKnownLongitude !== null) {
        return { lat: profile.lastKnownLatitude, lng: profile.lastKnownLongitude };
    }
    if (profile.serviceAreaLatitude !== null && profile.serviceAreaLongitude !== null) {
        return { lat: profile.serviceAreaLatitude, lng: profile.serviceAreaLongitude };
    }
    return null;
}
async function getNearbyOpenPickupIds(collectorId, origin, excludePickupIds) {
    const collectorProfile = await prisma_1.prisma.collectorProfile.findUnique({ where: { userId: collectorId } });
    if (!collectorProfile || collectorProfile.verificationStatus !== "APPROVED")
        return [];
    const openPickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            status: client_1.PickupStatus.PENDING,
            id: { notIn: excludePickupIds },
            latitude: { not: null },
            longitude: { not: null },
            OR: [{ isExclusiveToPreferred: { not: true } }, { preferredCollectorId: collectorId }],
        },
        select: { id: true, latitude: true, longitude: true },
        take: 100,
    });
    const radiusKm = collectorProfile.serviceAreaRadiusKm !== null
        ? Math.min(collectorProfile.serviceAreaRadiusKm, geoDistance_1.MAX_COLLECTOR_MATCH_DISTANCE_KM)
        : geoDistance_1.MAX_COLLECTOR_MATCH_DISTANCE_KM;
    return openPickups
        .map((p) => ({ id: p.id, distance: (0, geoDistance_1.distanceKm)(origin, { lat: p.latitude, lng: p.longitude }) }))
        .filter((p) => p.distance <= radiusKm)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, NEARBY_OPEN_PICKUP_LIMIT)
        .map((p) => p.id);
}
/** Re-broadcasts live queue position/ETA (not a new Notification row) to every not-yet-visited stop on a route. */
async function broadcastQueuePositions(routePlanId) {
    const queuedStops = await prisma_1.prisma.routeStop.findMany({
        where: { routePlanId, status: client_1.RouteStopStatus.QUEUED },
        orderBy: { sequence: "asc" },
        include: { pickupRequest: { select: { status: true, updatedAt: true } } },
    });
    const stopsRemaining = queuedStops.length;
    queuedStops.forEach((stop, index) => {
        try {
            (0, emitToRoom_1.emitToRoom)(stop.pickupRequestId, events_1.PICKUP_STATUS_EVENT, {
                pickupRequestId: stop.pickupRequestId,
                status: stop.pickupRequest.status,
                createdAt: stop.pickupRequest.updatedAt,
                routePlanId,
                queuePosition: index + 1,
                stopsRemaining,
            });
        }
        catch (err) {
            logger_1.logger.debug({ err, pickupRequestId: stop.pickupRequestId }, "Skipped real-time broadcast for route queue update");
        }
    });
}
/** Stateless — computed fresh every call, nothing persisted. */
async function getSuggestedRoute(collectorId) {
    const origin = await resolveCollectorOrigin(collectorId);
    if (!origin)
        return { ok: false, reason: "no_origin" };
    const alreadyRouted = await prisma_1.prisma.routeStop.findMany({
        where: { routePlan: { collectorId, status: client_1.RoutePlanStatus.ACTIVE } },
        select: { pickupRequestId: true },
    });
    const excludeIds = alreadyRouted.map((s) => s.pickupRequestId);
    const assignedPickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            assignedCollectorId: collectorId,
            status: client_1.PickupStatus.ASSIGNED,
            id: { notIn: excludeIds },
            latitude: { not: null },
            longitude: { not: null },
        },
        take: ROUTE_CANDIDATE_LIMIT,
    });
    const candidates = assignedPickups.map((p) => ({
        pickupRequestId: p.id,
        lat: p.latitude,
        lng: p.longitude,
        pickupDate: p.pickupDate,
    }));
    const matrix = await (0, osrmClient_1.getRoutingMatrix)(origin, candidates.map(c => ({ lat: c.lat, lng: c.lng })));
    const stops = await (0, routeOptimizationAsync_1.optimizeRouteAsync)(candidates, matrix);
    const nearbyOpenPickupIds = await getNearbyOpenPickupIds(collectorId, origin, [...excludeIds, ...stops.map((s) => s.pickupRequestId)]);
    return { ok: true, origin, stops, nearbyOpenPickupIds };
}
/** Re-validates and re-optimizes server-side — never trusts client-submitted order. */
async function startRoute(collectorId, pickupRequestIds) {
    const profile = await prisma_1.prisma.collectorProfile.findUnique({
        where: { userId: collectorId },
    });
    if (!profile)
        return { ok: false, reason: "no_origin" };
    let origin = null;
    if (profile.lastKnownLatitude !== null && profile.lastKnownLongitude !== null) {
        origin = { lat: profile.lastKnownLatitude, lng: profile.lastKnownLongitude };
    }
    else if (profile.serviceAreaLatitude !== null && profile.serviceAreaLongitude !== null) {
        origin = { lat: profile.serviceAreaLatitude, lng: profile.serviceAreaLongitude };
    }
    if (!origin)
        return { ok: false, reason: "no_origin" };
    const existingActive = await prisma_1.prisma.routePlan.findFirst({
        where: { collectorId, status: client_1.RoutePlanStatus.ACTIVE },
        select: { id: true },
    });
    if (existingActive)
        return { ok: false, reason: "already_active" };
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            id: { in: pickupRequestIds },
            assignedCollectorId: collectorId,
            status: client_1.PickupStatus.ASSIGNED,
            latitude: { not: null },
            longitude: { not: null },
        },
        include: { items: true },
    });
    if (pickups.length === 0)
        return { ok: false, reason: "no_valid_stops" };
    const maxCapacity = (0, vehicleCapacity_1.getVehicleCapacityKg)(profile.vehicleType);
    const totalEstimatedWeight = pickups.reduce((acc, p) => acc + (0, vehicleCapacity_1.getPickupEstimatedMaxWeight)(p.items), 0);
    if (totalEstimatedWeight > maxCapacity) {
        return { ok: false, reason: "capacity_exceeded" };
    }
    const validPickups = new Set(pickups.map((p) => p.id));
    const ordered = pickupRequestIds
        .filter((id) => validPickups.has(id))
        .map((id, index) => ({ pickupRequestId: id, sequence: index + 1 }));
    const requesterById = new Map(pickups.map((p) => [p.id, p.requesterId]));
    const { routePlanId, firstPickupRequestId } = await prisma_1.prisma.$transaction(async (tx) => {
        const routePlan = await tx.routePlan.create({
            data: {
                collectorId,
                status: client_1.RoutePlanStatus.ACTIVE,
                originLatitude: origin.lat,
                originLongitude: origin.lng,
                stops: { create: ordered.map((s) => ({ pickupRequestId: s.pickupRequestId, sequence: s.sequence })) },
            },
        });
        const first = ordered[0];
        let firstPickupRequestId = null;
        if (first) {
            const claimed = await tx.pickupRequest.updateMany({
                where: { id: first.pickupRequestId, status: client_1.PickupStatus.ASSIGNED },
                data: { status: client_1.PickupStatus.EN_ROUTE },
            });
            if (claimed.count > 0) {
                await tx.pickupTrackingEvent.create({
                    data: { pickupRequestId: first.pickupRequestId, status: client_1.PickupStatus.EN_ROUTE },
                });
                firstPickupRequestId = first.pickupRequestId;
            }
        }
        return { routePlanId: routePlan.id, firstPickupRequestId };
    });
    const stopsRemaining = ordered.length;
    ordered.forEach((stop, index) => {
        const requesterId = requesterById.get(stop.pickupRequestId);
        if (!requesterId)
            return;
        if (stop.pickupRequestId === firstPickupRequestId) {
            void (0, notifications_1.createNotification)({
                userId: requesterId,
                type: "PICKUP_STATUS_UPDATE",
                title: "Collector On The Way",
                message: "Your collector has started their route and is on the way to you.",
                relatedPickupRequestId: stop.pickupRequestId,
                emailPreference: "emailNotificationsEnabled",
            });
        }
        else {
            void (0, notifications_1.createNotification)({
                userId: requesterId,
                type: "ROUTE_UPDATE",
                title: "You're On Your Collector's Route",
                message: `Your collector started their route today. You're stop ${index + 1} of ${stopsRemaining}.`,
                relatedPickupRequestId: stop.pickupRequestId,
                emailPreference: "emailNotificationsEnabled",
            });
        }
    });
    await broadcastQueuePositions(routePlanId);
    return { ok: true, routePlanId, firstPickupRequestId };
}
/**
 * Idempotent — no-ops unless `pickupRequestId` is the current stop on an active route.
 * Called both when a route stop's pickup completes naturally and after a skip.
 */
async function advanceRouteIfNeeded(pickupRequestId) {
    const stop = await prisma_1.prisma.routeStop.findFirst({
        where: {
            pickupRequestId,
            status: client_1.RouteStopStatus.QUEUED,
            routePlan: { status: client_1.RoutePlanStatus.ACTIVE },
        },
    });
    if (!stop)
        return;
    await prisma_1.prisma.routeStop.update({
        where: { id: stop.id },
        data: { status: client_1.RouteStopStatus.VISITED, visitedAt: new Date() },
    });
    const nextStop = await prisma_1.prisma.routeStop.findFirst({
        where: { routePlanId: stop.routePlanId, status: client_1.RouteStopStatus.QUEUED },
        orderBy: { sequence: "asc" },
    });
    if (!nextStop) {
        await prisma_1.prisma.routePlan.update({
            where: { id: stop.routePlanId },
            data: { status: client_1.RoutePlanStatus.COMPLETED, completedAt: new Date() },
        });
        return;
    }
    const claimed = await prisma_1.prisma.pickupRequest.updateMany({
        where: { id: nextStop.pickupRequestId, status: client_1.PickupStatus.ASSIGNED },
        data: { status: client_1.PickupStatus.EN_ROUTE },
    });
    if (claimed.count > 0) {
        const updatedPickup = await prisma_1.prisma.pickupRequest.findUniqueOrThrow({
            where: { id: nextStop.pickupRequestId },
        });
        await prisma_1.prisma.pickupTrackingEvent.create({
            data: { pickupRequestId: nextStop.pickupRequestId, status: client_1.PickupStatus.EN_ROUTE },
        });
        try {
            (0, emitToRoom_1.emitToRoom)(nextStop.pickupRequestId, events_1.PICKUP_STATUS_EVENT, {
                pickupRequestId: nextStop.pickupRequestId,
                status: client_1.PickupStatus.EN_ROUTE,
                createdAt: updatedPickup.updatedAt,
                routePlanId: stop.routePlanId,
            });
        }
        catch (err) {
            logger_1.logger.debug({ err, pickupRequestId: nextStop.pickupRequestId }, "Skipped real-time broadcast for route advance");
        }
        void (0, notifications_1.createNotification)({
            userId: updatedPickup.requesterId,
            type: "PICKUP_STATUS_UPDATE",
            title: "Collector On The Way",
            message: "Your collector has started their route and is on the way to you.",
            relatedPickupRequestId: nextStop.pickupRequestId,
            emailPreference: "emailNotificationsEnabled",
        });
    }
    await broadcastQueuePositions(stop.routePlanId);
}
/** Fire-and-forget from the offer-accept flow — failure here never affects the core assignment. */
async function attachPickupToActiveRouteIfAny(collectorId, pickupRequestId) {
    const routePlan = await prisma_1.prisma.routePlan.findFirst({
        where: { collectorId, status: client_1.RoutePlanStatus.ACTIVE },
    });
    if (!routePlan)
        return;
    const pickup = await prisma_1.prisma.pickupRequest.findUnique({ where: { id: pickupRequestId } });
    if (!pickup || pickup.latitude === null || pickup.longitude === null)
        return;
    const queuedStops = await prisma_1.prisma.routeStop.findMany({
        where: { routePlanId: routePlan.id, status: client_1.RouteStopStatus.QUEUED },
        include: { pickupRequest: true },
        orderBy: { sequence: "asc" },
    });
    const currentStop = queuedStops.find((s) => s.pickupRequest.status === client_1.PickupStatus.EN_ROUTE);
    const origin = currentStop && currentStop.pickupRequest.latitude !== null && currentStop.pickupRequest.longitude !== null
        ? { lat: currentStop.pickupRequest.latitude, lng: currentStop.pickupRequest.longitude }
        : { lat: routePlan.originLatitude, lng: routePlan.originLongitude };
    const remainingToReorder = queuedStops.filter((s) => s.id !== currentStop?.id);
    const candidates = [
        ...remainingToReorder.map((s) => ({
            pickupRequestId: s.pickupRequestId,
            lat: s.pickupRequest.latitude,
            lng: s.pickupRequest.longitude,
            pickupDate: s.pickupRequest.pickupDate,
        })),
        {
            pickupRequestId: pickup.id,
            lat: pickup.latitude,
            lng: pickup.longitude,
            pickupDate: pickup.pickupDate,
        },
    ];
    const matrix = await (0, osrmClient_1.getRoutingMatrix)(origin, candidates.map(c => ({ lat: c.lat, lng: c.lng })));
    const reordered = await (0, routeOptimizationAsync_1.optimizeRouteAsync)(candidates, matrix);
    const sequenceOffset = currentStop ? currentStop.sequence : 0;
    await prisma_1.prisma.$transaction(reordered.map((s, index) => prisma_1.prisma.routeStop.upsert({
        where: { routePlanId_pickupRequestId: { routePlanId: routePlan.id, pickupRequestId: s.pickupRequestId } },
        update: { sequence: sequenceOffset + index + 1 },
        create: { routePlanId: routePlan.id, pickupRequestId: s.pickupRequestId, sequence: sequenceOffset + index + 1 },
    })));
    void (0, notifications_1.createNotification)({
        userId: pickup.requesterId,
        type: "ROUTE_UPDATE",
        title: "Added To Collector's Route",
        message: "You've been added to your collector's route today.",
        relatedPickupRequestId: pickup.id,
        emailPreference: "emailNotificationsEnabled",
    });
    await broadcastQueuePositions(routePlan.id);
}
/** Only valid on a QUEUED, not-yet-in-flight stop — the underlying pickup stays ASSIGNED. */
async function skipStop(collectorId, routePlanId, pickupRequestId) {
    const routePlan = await prisma_1.prisma.routePlan.findUnique({ where: { id: routePlanId } });
    if (!routePlan || routePlan.collectorId !== collectorId || routePlan.status !== client_1.RoutePlanStatus.ACTIVE) {
        return { ok: false, reason: "not_found" };
    }
    const stop = await prisma_1.prisma.routeStop.findUnique({
        where: { routePlanId_pickupRequestId: { routePlanId, pickupRequestId } },
        include: { pickupRequest: { select: { status: true } } },
    });
    if (!stop)
        return { ok: false, reason: "not_found" };
    if (stop.status !== client_1.RouteStopStatus.QUEUED || stop.pickupRequest.status === client_1.PickupStatus.EN_ROUTE) {
        return { ok: false, reason: "not_skippable" };
    }
    await prisma_1.prisma.routeStop.update({
        where: { id: stop.id },
        data: { status: client_1.RouteStopStatus.SKIPPED, skippedAt: new Date() },
    });
    const remainingQueued = await prisma_1.prisma.routeStop.count({
        where: { routePlanId, status: client_1.RouteStopStatus.QUEUED },
    });
    if (remainingQueued === 0) {
        await prisma_1.prisma.routePlan.update({
            where: { id: routePlanId },
            data: { status: client_1.RoutePlanStatus.COMPLETED, completedAt: new Date() },
        });
    }
    await broadcastQueuePositions(routePlanId);
    return { ok: true };
}
async function getActiveRoute(collectorId) {
    return prisma_1.prisma.routePlan.findFirst({
        where: { collectorId, status: client_1.RoutePlanStatus.ACTIVE },
        include: { stops: { orderBy: { sequence: "asc" } } },
    });
}
