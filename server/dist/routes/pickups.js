"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pickupsRouter = exports.toPickupDetail = exports.toPickupSummary = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const pickupAccess_1 = require("../lib/pickupAccess");
const notifications_1 = require("../lib/notifications");
const prisma_1 = require("../lib/prisma");
const logger_1 = require("../lib/logger");
const geocoding_1 = require("../lib/geocoding");
const loadSize_1 = require("../lib/loadSize");
const emitToRoom_1 = require("../realtime/emitToRoom");
const pickupEvents_1 = require("../realtime/pickupEvents");
const recyclingPattern_1 = require("../lib/recyclingPattern");
const geoDistance_1 = require("../lib/geoDistance");
const pickups_schemas_1 = require("./pickups.schemas");
const pickup_service_1 = require("../services/pickup.service");
Object.defineProperty(exports, "toPickupSummary", { enumerable: true, get: function () { return pickup_service_1.toPickupSummary; } });
Object.defineProperty(exports, "toPickupDetail", { enumerable: true, get: function () { return pickup_service_1.toPickupDetail; } });
exports.pickupsRouter = (0, express_1.Router)();
const PICKUP_LIST_LIMIT = 50;
exports.pickupsRouter.post("/", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = pickups_schemas_1.createPickupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { items, pickupDate, placeId, formattedAddress, latitude, longitude, serviceArea, preferredCollectorId, isExclusiveToPreferred, isBulk, wasteAnalysisId, photoUrls, wasteDescription } = parsed.data;
    let resolvedAddress;
    if (formattedAddress && latitude !== undefined && longitude !== undefined) {
        resolvedAddress = { formattedAddress, latitude, longitude };
    }
    else {
        // Fallback
        if (!(0, geocoding_1.isGeocodingConfigured)()) {
            (0, apiResponse_1.sendError)(res, 503, "GEOCODING_NOT_CONFIGURED", "Address lookup is currently unavailable. Please try again later.");
            return;
        }
        try {
            resolvedAddress = await (0, geocoding_1.resolveAddressFromPlaceId)(placeId);
        }
        catch (err) {
            if (err instanceof geocoding_1.GeocodingResolutionError) {
                if (err.details.type === "not_found") {
                    (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", "That address could not be found — try selecting a suggestion from the list again.");
                    return;
                }
                logger_1.logger.error({ err: err.details }, "Geocoding upstream failure during pickup request");
                (0, apiResponse_1.sendError)(res, 502, "GEOCODING_FAILED", "We couldn't verify that address right now. Please try again shortly.");
                return;
            }
            throw err;
        }
    }
    let minKg = 0;
    let maxKg = 0;
    const calc = items.reduce((sum, item) => {
        let min = 0, max = 0;
        if (item.exactWeightKg) {
            min = max = item.exactWeightKg;
        }
        else if (item.loadSize) {
            const range = (0, loadSize_1.getLoadSizeKgRange)(item.loadSize);
            min = range.minKg;
            max = range.maxKg;
        }
        else if (item.quantityUnit === 'kg' && item.quantity) {
            min = max = item.quantity;
        }
        else if (item.quantityUnit === 'bags' && item.quantity) {
            min = item.quantity * 3;
            max = item.quantity * 8;
        }
        else if (item.quantityUnit === 'boxes' && item.quantity) {
            min = item.quantity * 5;
            max = item.quantity * 15;
        }
        else if (item.quantityUnit === 'pieces' && item.quantity) {
            if (item.category === 'ELECTRONIC') {
                min = item.quantity * 2;
                max = item.quantity * 10;
            }
            else if (item.category === 'METAL') {
                min = item.quantity * 1;
                max = item.quantity * 5;
            }
            else if (item.category === 'PLASTIC' || item.category === 'PAPER' || item.category === 'GLASS') {
                min = item.quantity * 0.5;
                max = item.quantity * 2;
            }
            else {
                min = item.quantity * 1;
                max = item.quantity * 3;
            }
        }
        return { minKg: sum.minKg + min, maxKg: sum.maxKg + max };
    }, { minKg: 0, maxKg: 0 });
    minKg = calc.minKg;
    maxKg = calc.maxKg;
    const pickup = await prisma_1.prisma.pickupRequest.create({
        data: {
            requesterId: req.user.id,
            items: {
                create: items.map((item) => ({ category: item.category, loadSize: item.loadSize, quantity: item.quantity, quantityUnit: item.quantityUnit, exactWeightKg: item.exactWeightKg })),
            },
            pickupDate: new Date(pickupDate),
            placeId,
            pickupFormattedAddress: resolvedAddress.formattedAddress,
            latitude: resolvedAddress.latitude,
            longitude: resolvedAddress.longitude,
            serviceArea,
            preferredCollectorId,
            isExclusiveToPreferred,
            isBulk,
            wasteAnalysisId,
            photoUrls: photoUrls || [],
            wasteDescription,
            weightRecord: {
                create: {
                    estimatedMinKg: minKg,
                    estimatedMaxKg: maxKg,
                },
            },
        },
        include: { items: true, weightRecord: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    // Notify verified collectors whose service radius covers this pickup.
    if (resolvedAddress.latitude !== null && resolvedAddress.longitude !== null) {
        const pickupLocation = { lat: resolvedAddress.latitude, lng: resolvedAddress.longitude };
        const candidateCollectors = await prisma_1.prisma.collectorProfile.findMany({
            where: {
                verificationStatus: client_1.VerificationStatus.APPROVED,
                serviceAreaLatitude: { not: null },
                serviceAreaLongitude: { not: null },
                serviceAreaRadiusKm: { not: null },
            },
            select: { userId: true, serviceAreaLatitude: true, serviceAreaLongitude: true, serviceAreaRadiusKm: true },
        });
        for (const collector of candidateCollectors) {
            const isInRange = (0, geoDistance_1.isWithinRadiusKm)(pickupLocation, { lat: collector.serviceAreaLatitude, lng: collector.serviceAreaLongitude }, Math.min(collector.serviceAreaRadiusKm, geoDistance_1.MAX_COLLECTOR_MATCH_DISTANCE_KM));
            if (!isInRange)
                continue;
            void (0, notifications_1.createNotification)({
                userId: collector.userId,
                type: "GENERIC",
                title: "New Pickup Request Near You",
                message: `A household requested a pickup at ${resolvedAddress.formattedAddress}, within your service area.`,
                relatedPickupRequestId: pickup.id,
            });
        }
    }
    (0, apiResponse_1.sendData)(res, 201, { pickup: (0, pickup_service_1.toPickupDetail)(pickup, pickup.weightRecord) });
}));
exports.pickupsRouter.get("/", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: { requesterId: req.user.id },
        orderBy: { createdAt: "desc" },
        take: PICKUP_LIST_LIMIT,
        include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, rating: true, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, assignedCollector: { select: { fullName: true, avatarUrl: true } }, payments: { where: { status: "COMPLETED" }, select: { id: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    (0, apiResponse_1.sendData)(res, 200, { pickups: pickups.map(pickup_service_1.toPickupSummary) });
}));
exports.pickupsRouter.get("/reminders/summary", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const completedPickups = await prisma_1.prisma.pickupRequest.findMany({
        where: { requesterId: req.user.id, status: client_1.PickupStatus.COMPLETED },
        select: { updatedAt: true },
        orderBy: { updatedAt: "asc" },
    });
    const reminder = (0, recyclingPattern_1.computeRecyclingReminder)(completedPickups.map((p) => p.updatedAt));
    (0, apiResponse_1.sendData)(res, 200, {
        hasPattern: reminder.hasPattern,
        averageIntervalDays: reminder.averageIntervalDays,
        lastPickupDate: reminder.lastPickupDate,
        daysSinceLastPickup: reminder.daysSinceLastPickup,
        isDue: reminder.isDue,
        message: reminder.message,
    });
}));
exports.pickupsRouter.get("/open", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const collectorProfile = await prisma_1.prisma.collectorProfile.findUnique({
        where: { userId: req.user.id },
    });
    if (collectorProfile?.verificationStatus !== client_1.VerificationStatus.APPROVED) {
        (0, apiResponse_1.sendError)(res, 403, "COLLECTOR_NOT_VERIFIED", "Your collector account must be verified before you can view open pickup requests.");
        return;
    }
    if (!collectorProfile?.serviceArea) {
        (0, apiResponse_1.sendError)(res, 403, "COLLECTOR_SERVICE_AREA_MISSING", "You must select a service area in your profile to view open pickup requests.");
        return;
    }
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            status: client_1.PickupStatus.PENDING,
            ignoredByCollectors: { none: { id: req.user.id } },
            isBulk: false,
            AND: [
                {
                    OR: [
                        { isExclusiveToPreferred: false },
                        { preferredCollectorId: req.user.id }
                    ]
                },
                {
                    OR: [
                        { wasteAnalysisId: null },
                        { wasteAnalysisReport: { needsAdminReview: false } },
                        { wasteAnalysisReport: { reviewStatus: client_1.WasteAnalysisReviewStatus.REVIEWED } }
                    ]
                }
            ]
        },
        include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    logger_1.logger.debug(`[GET /open] Found ${pickups.length} PENDING pickups for collector ${req.user.id}`);
    // A collector 100km away can't realistically make the trip — cap browsing
    // to the same hard distance limit used for notification matching, even if
    // the collector configured a larger self-service radius. Collectors who
    // haven't set a geocoded service point yet fall back to unfiltered.
    const hasServiceArea = collectorProfile.serviceAreaLatitude !== null &&
        collectorProfile.serviceAreaLongitude !== null &&
        collectorProfile.serviceAreaRadiusKm !== null;
    const collectorCenter = hasServiceArea ? { lat: collectorProfile.serviceAreaLatitude, lng: collectorProfile.serviceAreaLongitude } : null;
    const maxRadius = hasServiceArea ? Math.min(collectorProfile.serviceAreaRadiusKm, geoDistance_1.MAX_COLLECTOR_MATCH_DISTANCE_KM) : Infinity;
    const pickupsWithDistance = pickups.map(pickup => {
        let dist = Infinity;
        if (hasServiceArea && pickup.latitude !== null && pickup.longitude !== null) {
            dist = (0, geoDistance_1.distanceKm)({ lat: pickup.latitude, lng: pickup.longitude }, collectorCenter);
        }
        return { pickup, dist };
    });
    const nearbyPickups = pickupsWithDistance.filter(p => {
        if (!hasServiceArea)
            return true;
        if (p.pickup.latitude === null || p.pickup.longitude === null)
            return false;
        return p.dist <= maxRadius;
    });
    nearbyPickups.sort((a, b) => {
        const dateA = a.pickup.pickupDate.getTime();
        const dateB = b.pickup.pickupDate.getTime();
        if (dateA !== dateB)
            return dateA - dateB; // Soonest first
        if (a.dist !== Infinity && b.dist !== Infinity && a.dist !== b.dist) {
            return a.dist - b.dist; // Closest first
        }
        return b.pickup.createdAt.getTime() - a.pickup.createdAt.getTime(); // Newest first fallback
    });
    (0, apiResponse_1.sendData)(res, 200, { pickups: nearbyPickups.map(p => (0, pickup_service_1.toPickupSummary)(p.pickup)).slice(0, PICKUP_LIST_LIMIT) });
    logger_1.logger.debug(`[GET /open] Filtered to ${nearbyPickups.length} nearby pickups`);
}));
exports.pickupsRouter.get("/assigned", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            assignedCollectorId: req.user.id,
            isBulk: false,
            status: { in: [client_1.PickupStatus.ASSIGNED, client_1.PickupStatus.EN_ROUTE, client_1.PickupStatus.ARRIVED, client_1.PickupStatus.VERIFYING_WEIGHTS] },
        },
        orderBy: { createdAt: "desc" },
        take: PICKUP_LIST_LIMIT,
        include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    (0, apiResponse_1.sendData)(res, 200, { pickups: pickups.map(pickup_service_1.toPickupSummary) });
}));
exports.pickupsRouter.get("/collector-history", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const pickups = await prisma_1.prisma.pickupRequest.findMany({
        where: {
            assignedCollectorId: req.user.id,
            isBulk: false,
            status: client_1.PickupStatus.COMPLETED,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, rating: true, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, payments: { where: { status: "COMPLETED" }, select: { id: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    (0, apiResponse_1.sendData)(res, 200, { pickups: pickups.map(pickup_service_1.toPickupSummary) });
}));
exports.pickupsRouter.get("/:id", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(req.user.id, id);
    if (!access.ok) {
        if (access.reason === "not_found") {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
            return;
        }
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "You are not authorized to view this pickup.");
        return;
    }
    const [items, weightRecord, offers, rating, pointsTxn] = await Promise.all([
        prisma_1.prisma.pickupRequestItem.findMany({
            where: { pickupRequestId: access.pickup.id },
            orderBy: { createdAt: "asc" },
        }),
        prisma_1.prisma.weightRecord.findUnique({
            where: { pickupRequestId: access.pickup.id },
        }),
        prisma_1.prisma.offer.findMany({
            where: { pickupRequestId: access.pickup.id, status: client_1.OfferStatus.ACCEPTED },
        }),
        prisma_1.prisma.rating.findUnique({
            where: { pickupRequestId: access.pickup.id },
        }),
        prisma_1.prisma.greenPointsTransaction.findFirst({
            where: { pickupRequestId: access.pickup.id },
        }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, { pickup: (0, pickup_service_1.toPickupDetail)({ ...access.pickup, items, offers }, weightRecord, rating, pointsTxn?.points ?? null) });
}));
exports.pickupsRouter.post("/:id/cancel", rbac_1.requireAuth, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(req.user.id, id);
    if (!access.ok) {
        if (access.reason === "not_found") {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
            return;
        }
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "You are not authorized to cancel this pickup.");
        return;
    }
    if (access.role !== "requester") {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only the requester can cancel this pickup.");
        return;
    }
    if (access.pickup.status !== client_1.PickupStatus.PENDING) {
        (0, apiResponse_1.sendError)(res, 409, "INVALID_STATUS_TRANSITION", `This pickup can no longer be cancelled (current status: ${access.pickup.status}).`);
        return;
    }
    // Grab pending bidders *before* the transaction rejects them, so we know
    // who to notify that their offer fell through.
    const pendingOffers = await prisma_1.prisma.offer.findMany({
        where: { pickupRequestId: id, status: client_1.OfferStatus.PENDING },
        select: { collectorId: true },
    });
    const [updatedPickup] = await prisma_1.prisma.$transaction([
        prisma_1.prisma.pickupRequest.update({
            where: { id },
            data: { status: client_1.PickupStatus.CANCELLED },
            include: { items: true, offers: { where: { status: client_1.OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
        }),
        prisma_1.prisma.pickupTrackingEvent.create({
            data: { pickupRequestId: id, status: client_1.PickupStatus.CANCELLED },
        }),
        prisma_1.prisma.offer.updateMany({
            where: { pickupRequestId: id, status: client_1.OfferStatus.PENDING },
            data: { status: client_1.OfferStatus.REJECTED },
        }),
    ]);
    for (const { collectorId } of pendingOffers) {
        void (0, notifications_1.createNotification)({
            userId: collectorId,
            type: "PICKUP_STATUS_UPDATE",
            title: "Pickup Request Cancelled",
            message: "The household cancelled this pickup request, so your offer is no longer active.",
            relatedPickupRequestId: id,
        });
    }
    try {
        (0, emitToRoom_1.emitToRoom)(id, pickupEvents_1.PICKUP_STATUS_EVENT, {
            pickupRequestId: id,
            status: updatedPickup.status,
            createdAt: updatedPickup.updatedAt,
        });
    }
    catch (err) {
        logger_1.logger.debug({ err, pickupRequestId: id }, "Skipped real-time broadcast for REST pickup cancel");
    }
    (0, apiResponse_1.sendData)(res, 200, { pickup: (0, pickup_service_1.toPickupSummary)(updatedPickup) });
}));
exports.pickupsRouter.get("/:id/tracking", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const access = await (0, pickupAccess_1.authorizePickupAccess)(req.user.id, id);
    if (!access.ok) {
        if (access.reason === "not_found") {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
            return;
        }
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "You are not authorized to track this pickup.");
        return;
    }
    let collectorLocation = null;
    let collector = null;
    if (access.pickup.assignedCollectorId) {
        const [collectorProfile, collectorUser] = await Promise.all([
            prisma_1.prisma.collectorProfile.findUnique({
                where: { userId: access.pickup.assignedCollectorId },
            }),
            prisma_1.prisma.user.findUnique({
                where: { id: access.pickup.assignedCollectorId },
                select: { id: true, fullName: true, phone: true, avatarUrl: true },
            }),
        ]);
        const isCollectorApproved = collectorProfile?.verificationStatus === client_1.VerificationStatus.APPROVED;
        if (isCollectorApproved &&
            collectorProfile?.lastKnownLatitude != null &&
            collectorProfile?.lastKnownLongitude != null &&
            collectorProfile?.lastLocationUpdatedAt != null) {
            collectorLocation = {
                lat: collectorProfile.lastKnownLatitude,
                lng: collectorProfile.lastKnownLongitude,
                updatedAt: collectorProfile.lastLocationUpdatedAt,
            };
        }
        if (isCollectorApproved && collectorUser) {
            collector = {
                id: collectorUser.id,
                fullName: collectorUser.fullName,
                phone: collectorUser.phone,
                vehicleType: collectorProfile?.vehicleType ?? null,
                avatarUrl: collectorUser.avatarUrl,
            };
        }
    }
    (0, apiResponse_1.sendData)(res, 200, {
        pickupRequestId: access.pickup.id,
        status: access.pickup.status,
        pickupLocation: {
            lat: access.pickup.latitude,
            lng: access.pickup.longitude,
        },
        collectorLocation,
        collector,
    });
}));
exports.pickupsRouter.get("/:id/offers", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const pickup = await prisma_1.prisma.pickupRequest.findUnique({ where: { id } });
    if (!pickup) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
    }
    if (pickup.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only the requester can view offers on this pickup.");
        return;
    }
    const offers = await prisma_1.prisma.offer.findMany({
        where: {
            pickupRequestId: id,
            collector: { collectorProfile: { verificationStatus: client_1.VerificationStatus.APPROVED } },
        },
        orderBy: { createdAt: "desc" },
        take: PICKUP_LIST_LIMIT,
        include: { collector: { include: { collectorProfile: true } } },
    });
    (0, apiResponse_1.sendData)(res, 200, {
        offers: offers.map((offer) => ({
            id: offer.id,
            pickupRequestId: offer.pickupRequestId,
            bidAmount: offer.bidAmount,
            bidAmountsPerKg: offer.bidAmountsPerKg,
            message: offer.message,
            status: offer.status,
            createdAt: offer.createdAt,
            updatedAt: offer.updatedAt,
            collector: {
                id: offer.collector.id,
                fullName: offer.collector.fullName,
                vehicleType: offer.collector.collectorProfile?.vehicleType ?? null,
                avatarUrl: offer.collector.avatarUrl,
            },
        })),
    });
}));
exports.pickupsRouter.post("/:id/rate", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const parsed = pickups_schemas_1.ratePickupSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { score, comment } = parsed.data;
    const pickup = await prisma_1.prisma.pickupRequest.findUnique({ where: { id } });
    if (!pickup) {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
    }
    if (pickup.requesterId !== req.user.id) {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only the requester can rate this pickup.");
        return;
    }
    if (pickup.status !== client_1.PickupStatus.COMPLETED) {
        (0, apiResponse_1.sendError)(res, 400, "INVALID_STATUS", "You can only rate a completed pickup.");
        return;
    }
    if (!pickup.assignedCollectorId) {
        (0, apiResponse_1.sendError)(res, 400, "NO_COLLECTOR", "No collector was assigned to this pickup.");
        return;
    }
    const existingRating = await prisma_1.prisma.rating.findUnique({ where: { pickupRequestId: id } });
    if (existingRating) {
        (0, apiResponse_1.sendError)(res, 409, "ALREADY_RATED", "You have already rated this pickup.");
        return;
    }
    const assignedCollectorId = pickup.assignedCollectorId;
    await prisma_1.prisma.$transaction(async (tx) => {
        await tx.rating.create({
            data: {
                pickupRequestId: id,
                raterId: req.user.id,
                collectorId: assignedCollectorId,
                score,
                comment,
            },
        });
        const profile = await tx.collectorProfile.findUnique({
            where: { userId: assignedCollectorId },
        });
        if (profile) {
            const oldTotal = profile.totalRatings;
            const oldAvg = profile.averageRating ?? 0;
            const newTotal = oldTotal + 1;
            const newAvg = ((oldAvg * oldTotal) + score) / newTotal;
            await tx.collectorProfile.update({
                where: { userId: assignedCollectorId },
                data: {
                    totalRatings: newTotal,
                    averageRating: newAvg,
                },
            });
        }
    });
    (0, apiResponse_1.sendData)(res, 201, { success: true });
}));
exports.pickupsRouter.post("/:id/ignore", rbac_1.requireAuth, (0, rbac_1.requireRole)("COLLECTOR"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const pickupId = req.params.id;
    await prisma_1.prisma.user.update({
        where: { id: req.user.id },
        data: {
            ignoredPickups: {
                connect: { id: pickupId },
            },
        },
    });
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
