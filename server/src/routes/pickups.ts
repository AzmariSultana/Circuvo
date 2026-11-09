import { Router } from "express";
import { OfferStatus, PickupStatus, PickupStopReason, Prisma, VerificationStatus, WasteAnalysisReviewStatus } from "@prisma/client";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { authorizePickupAccess } from "../lib/pickupAccess";
import { createNotification } from "../lib/notifications";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import {
  GeocodingResolutionError,
  isGeocodingConfigured,
  resolveAddressFromPlaceId,
} from "../lib/geocoding";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT } from "../realtime/pickupEvents";
import { computeRecyclingReminder } from "../lib/recyclingPattern";
import { boundingBox, distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM } from "../lib/geoDistance";
import { writeRateLimiter } from "../middleware/security";
import { notifyNearbyCollectors } from "../lib/pickupNotifications";
import { createPickupRequestSchema, ratePickupSchema, reschedulePickupSchema, stopPickupSchema } from "./pickups.schemas";
import { startOfTodayInDhaka } from "../lib/dhakaTime";
import { removePickupFromActiveRoute } from "../lib/routeService";



import { toPickupSummary, toPickupDetail } from "../services/pickup.service";
export { toPickupSummary, toPickupDetail };

export const pickupsRouter = Router();

const PICKUP_LIST_LIMIT = 50;
/** Upper bound on rows pulled for one open-jobs board before the exact distance filter. */
const OPEN_JOBS_SCAN_LIMIT = 300;
/** A household can't flood every collector's board with requests. */
const MAX_OPEN_PICKUPS_PER_HOUSEHOLD = 10;



pickupsRouter.post(
  "/",
  requireAuth,
  requireRole("USER"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = createPickupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { items, pickupDate, placeId, formattedAddress, latitude, longitude, serviceArea, preferredCollectorIds, wasteAnalysisId, photoUrls, wasteDescription } = parsed.data;

    const openCount = await prisma.pickupRequest.count({
      where: { requesterId: req.user!.id, status: { in: [PickupStatus.PENDING, PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] } },
    });
    if (openCount >= MAX_OPEN_PICKUPS_PER_HOUSEHOLD) {
      sendError(res, 429, "TOO_MANY_OPEN_PICKUPS", `You can have up to ${MAX_OPEN_PICKUPS_PER_HOUSEHOLD} active pickups at a time.`);
      return;
    }

    if (wasteAnalysisId) {
      const report = await prisma.wasteAnalysisReport.findUnique({ where: { id: wasteAnalysisId }, select: { requesterId: true } });
      if (!report || report.requesterId !== req.user!.id) {
        sendError(res, 400, "VALIDATION_ERROR", "That waste scan was not found.");
        return;
      }
    }

    if (preferredCollectorIds) {
      const approvedCount = await prisma.collectorProfile.count({
        where: { userId: { in: preferredCollectorIds }, verificationStatus: VerificationStatus.APPROVED },
      });
      if (approvedCount !== preferredCollectorIds.length) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "One or more selected collectors are no longer available.",
        );
        return;
      }
    }

    let resolvedAddress: { formattedAddress: string; latitude: number | null; longitude: number | null };

    if (formattedAddress && latitude !== undefined && longitude !== undefined) {
      resolvedAddress = { formattedAddress, latitude, longitude };
    } else {
      // Fallback
      if (!isGeocodingConfigured()) {
        sendError(
          res,
          503,
          "GEOCODING_NOT_CONFIGURED",
          "Address lookup is currently unavailable. Please try again later.",
        );
        return;
      }

      try {
        resolvedAddress = await resolveAddressFromPlaceId(placeId);
      } catch (err) {
        if (err instanceof GeocodingResolutionError) {
          if (err.details.type === "not_found") {
            sendError(
              res,
              400,
              "VALIDATION_ERROR",
              "That address could not be found — try selecting a suggestion from the list again.",
            );
            return;
          }
          logger.error({ err: err.details }, "Geocoding upstream failure during pickup request");
          sendError(
            res,
            502,
            "GEOCODING_FAILED",
            "We couldn't verify that address right now. Please try again shortly.",
          );
          return;
        }
        throw err;
      }
    }

    const calc = items.reduce(
      (sum, item) => {
        let min = 0, max = 0;
        if (item.exactWeightKg) {
          min = max = item.exactWeightKg;
        } else if (item.quantityUnit === 'kg' && item.quantity) {
          min = max = item.quantity;
        } else if (item.quantityUnit === 'bags' && item.quantity) {
          min = item.quantity * 3;
          max = item.quantity * 8;
        } else if (item.quantityUnit === 'boxes' && item.quantity) {
          min = item.quantity * 5;
          max = item.quantity * 15;
        } else if (item.quantityUnit === 'pieces' && item.quantity) {
          if (item.category === 'ELECTRONIC') {
            min = item.quantity * 2;
            max = item.quantity * 10;
          } else if (item.category === 'METAL') {
            min = item.quantity * 1;
            max = item.quantity * 5;
          } else if (item.category === 'PLASTIC' || item.category === 'PAPER' || item.category === 'GLASS') {
            min = item.quantity * 0.5;
            max = item.quantity * 2;
          } else {
            min = item.quantity * 1;
            max = item.quantity * 3;
          }
        }
        return { minKg: sum.minKg + min, maxKg: sum.maxKg + max };
      },
      { minKg: 0, maxKg: 0 },
    );
    const { minKg, maxKg } = calc;

    const pickup = await prisma.pickupRequest.create({
      data: {
        requesterId: req.user!.id,
        items: {
          create: items.map((item) => ({ category: item.category, quantity: item.quantity, quantityUnit: item.quantityUnit, exactWeightKg: item.exactWeightKg })),
        },
        pickupDate: new Date(pickupDate),
        placeId,
        pickupFormattedAddress: resolvedAddress.formattedAddress,
        latitude: resolvedAddress.latitude,
        longitude: resolvedAddress.longitude,
        serviceArea,
        preferredCollectors: preferredCollectorIds
          ? { connect: preferredCollectorIds.map((id) => ({ id })) }
          : undefined,
        isExclusiveToPreferred: !!preferredCollectorIds?.length,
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
      include: { items: true, weightRecord: true, offers: { where: { status: OfferStatus.ACCEPTED } }, preferredCollectors: { select: { id: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true, needsAdminReview: true, reviewStatus: true } } },
    });

    const isHeldForAdminReview =
      !!pickup.wasteAnalysisReport?.needsAdminReview &&
      pickup.wasteAnalysisReport.reviewStatus !== WasteAnalysisReviewStatus.REVIEWED;

    if (isHeldForAdminReview) {
      // AI flagged this one for admin approval — don't tip off collectors before it's cleared.
    } else if (preferredCollectorIds) {
      // Targeted request — only the household's chosen collectors are told about it.
      for (const collectorId of preferredCollectorIds) {
        void createNotification({
          userId: collectorId,
          type: "GENERIC",
          title: "You've Been Requested Directly",
          message: `A household has requested you directly for a pickup at ${resolvedAddress.formattedAddress}.`,
          relatedPickupRequestId: pickup.id,
        });
      }
    } else if (resolvedAddress.latitude !== null && resolvedAddress.longitude !== null) {
      // Open request — broadcast to every verified collector within range.
      void notifyNearbyCollectors(
        pickup.id,
        { lat: resolvedAddress.latitude, lng: resolvedAddress.longitude },
        resolvedAddress.formattedAddress,
      );
    }

    sendData(res, 201, { pickup: toPickupDetail(pickup, pickup.weightRecord) });
  }),
);

pickupsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);

    const pickups = await prisma.pickupRequest.findMany({
      where: { requesterId: req.user!.id },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, rating: true, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, assignedCollector: { select: { fullName: true, avatarUrl: true, phone: true, email: true, collectorProfile: { select: { vehicleType: true } } } }, payments: { where: { OR: [{ status: "COMPLETED" }, { status: "PENDING", paymentMethod: "COD" }] }, select: { id: true, status: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } }, stopEvents: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    const { items, nextCursor } = paginateResults(pickups, query.limit);

    sendPaginated(res, 200, items.map((p) => toPickupSummary(p)), nextCursor);
  }),
);

pickupsRouter.get(
  "/reminders/summary",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const completedPickups = await prisma.pickupRequest.findMany({
      where: { requesterId: req.user!.id, status: PickupStatus.COMPLETED },
      select: { completedAt: true },
      orderBy: { completedAt: "asc" },
      take: 200,
    });

    const reminder = computeRecyclingReminder(completedPickups.map((p) => p.completedAt!));

    sendData(res, 200, {
      hasPattern: reminder.hasPattern,
      averageIntervalDays: reminder.averageIntervalDays,
      lastPickupDate: reminder.lastPickupDate,
      daysSinceLastPickup: reminder.daysSinceLastPickup,
      isDue: reminder.isDue,
      message: reminder.message,
    });
  }),
);

pickupsRouter.get(
  "/open",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {


    const collectorProfile = await prisma.collectorProfile.findUnique({
      where: { userId: req.user!.id },
    });
    if (collectorProfile?.verificationStatus !== VerificationStatus.APPROVED) {
      sendError(
        res,
        403,
        "COLLECTOR_NOT_VERIFIED",
        "Your collector account must be verified before you can view open pickup requests.",
      );
      return;
    }
    
    if (!collectorProfile?.serviceArea) {
      sendError(
        res,
        403,
        "COLLECTOR_SERVICE_AREA_MISSING",
        "You must select a service area in your profile to view open pickup requests.",
      );
      return;
    }

    const hasServiceArea =
      collectorProfile.serviceAreaLatitude !== null &&
      collectorProfile.serviceAreaLongitude !== null &&
      collectorProfile.serviceAreaRadiusKm !== null;
    const collectorCenter = hasServiceArea ? { lat: collectorProfile.serviceAreaLatitude as number, lng: collectorProfile.serviceAreaLongitude as number } : null;
    const maxRadius = hasServiceArea ? Math.min(collectorProfile.serviceAreaRadiusKm as number, MAX_COLLECTOR_MATCH_DISTANCE_KM) : Infinity;

    const pickups = await prisma.pickupRequest.findMany({
      where: {
        status: PickupStatus.PENDING,
        // Past-date requests are expired by the scheduler; never show them meanwhile.
        pickupDate: { gte: startOfTodayInDhaka() },
        // Index-backed box around the collector's area; exact circle check below.
        ...(collectorCenter ? boundingBox(collectorCenter, maxRadius) : {}),
        ignoredByCollectors: { none: { id: req.user!.id } },
        AND: [
          {
            OR: [
              { isExclusiveToPreferred: false },
              { preferredCollectors: { some: { id: req.user!.id } } }
            ]
          },
          {
            OR: [
              { wasteAnalysisId: null },
              { wasteAnalysisReport: { needsAdminReview: false } },
              { wasteAnalysisReport: { reviewStatus: WasteAnalysisReviewStatus.REVIEWED } }
            ]
          }
        ]
      },
      // The household's phone is only shared once a collector is assigned.
      include: { items: true, offers: { where: { OR: [{ status: OfferStatus.ACCEPTED }, { collectorId: req.user!.id }] } }, weightRecord: true, requester: { select: { fullName: true, avatarUrl: true } }, preferredCollectors: { select: { id: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
      orderBy: [{ pickupDate: "asc" }, { createdAt: "desc" }],
      take: OPEN_JOBS_SCAN_LIMIT,
    });

    logger.debug(`[GET /open] Found ${pickups.length} PENDING pickups for collector ${req.user!.id}`);

    // A collector 100km away can't realistically make the trip — cap browsing
    // to the same hard distance limit used for notification matching, even if
    // the collector configured a larger self-service radius. Collectors who
    // haven't set a geocoded service point yet fall back to unfiltered.

    const pickupsWithDistance = pickups.map(pickup => {
      let dist = Infinity;
      if (hasServiceArea && pickup.latitude !== null && pickup.longitude !== null) {
        dist = distanceKm({ lat: pickup.latitude, lng: pickup.longitude }, collectorCenter!);
      }
      return { pickup, dist };
    });

    const nearbyPickups = pickupsWithDistance.filter(p => {
      if (!hasServiceArea) return true;
      if (p.pickup.latitude === null || p.pickup.longitude === null) return false;
      return p.dist <= maxRadius;
    });

    nearbyPickups.sort((a, b) => {
      const dateA = a.pickup.pickupDate.getTime();
      const dateB = b.pickup.pickupDate.getTime();
      if (dateA !== dateB) return dateA - dateB; // Soonest first
      
      if (a.dist !== Infinity && b.dist !== Infinity && a.dist !== b.dist) {
        return a.dist - b.dist; // Closest first
      }
      
      return b.pickup.createdAt.getTime() - a.pickup.createdAt.getTime(); // Newest first fallback
    });

    sendData(res, 200, { pickups: nearbyPickups.map(p => toPickupSummary(p.pickup, req.user!.id)).slice(0, PICKUP_LIST_LIMIT) });
    logger.debug(`[GET /open] Filtered to ${nearbyPickups.length} nearby pickups`);
  }),
);

pickupsRouter.get(
  "/assigned",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const pickups = await prisma.pickupRequest.findMany({
      where: {
        assignedCollectorId: req.user!.id,
        status: { in: [PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] },
      },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    const { items, nextCursor } = paginateResults(pickups, query.limit);

    sendPaginated(res, 200, items.map((p) => toPickupSummary(p)), nextCursor);
  }),
);

pickupsRouter.get(
  "/collector-history",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req, res) => {
    const query = paginationQuerySchema.parse(req.query);
    const pickups = await prisma.pickupRequest.findMany({
      where: {
        assignedCollectorId: req.user!.id,
        status: PickupStatus.COMPLETED,
      },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, rating: true, weightRecord: true, requester: { select: { fullName: true, phone: true, avatarUrl: true } }, payments: { where: { OR: [{ status: "COMPLETED" }, { status: "PENDING", paymentMethod: "COD" }] }, select: { id: true, status: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    const { items, nextCursor } = paginateResults(pickups, query.limit);

    sendPaginated(res, 200, items.map((p) => toPickupSummary(p)), nextCursor);
  }),
);

pickupsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to view this pickup.");
      return;
    }

    const [items, weightRecord, offers, rating, pointsTxn] = await Promise.all([
      prisma.pickupRequestItem.findMany({
        where: { pickupRequestId: access.pickup.id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.weightRecord.findUnique({
        where: { pickupRequestId: access.pickup.id },
      }),
      prisma.offer.findMany({
        where: { pickupRequestId: access.pickup.id, status: OfferStatus.ACCEPTED },
      }),
      prisma.rating.findUnique({
        where: { pickupRequestId: access.pickup.id },
      }),
      prisma.greenPointsTransaction.findFirst({
        where: { pickupRequestId: access.pickup.id },
      }),
    ]);

    sendData(res, 200, { pickup: toPickupDetail({ ...access.pickup, items, offers }, weightRecord, rating, pointsTxn?.points ?? null) });
  }),
);

pickupsRouter.post(
  "/:id/cancel",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to cancel this pickup.");
      return;
    }
    if (access.role !== "requester") {
      sendError(res, 403, "FORBIDDEN", "Only the requester can cancel this pickup.");
      return;
    }

    // A collector can advance a pickup through EN_ROUTE/ARRIVED/VERIFYING_WEIGHTS without
    // completing it, so a household must still be able to cancel/complain about a missed
    // date after those transitions — not just while the pickup is still ASSIGNED. The same
    // applies the moment a collector stops the pickup themselves (stoppedAt set), regardless
    // of whether the scheduled date has actually passed yet.
    const activeUncompletedStatuses: PickupStatus[] = [
      PickupStatus.ASSIGNED,
      PickupStatus.EN_ROUTE,
      PickupStatus.ARRIVED,
      PickupStatus.VERIFYING_WEIGHTS,
    ];
    const isAssignedAndExpired =
      activeUncompletedStatuses.includes(access.pickup.status) &&
      (access.pickup.stoppedAt !== null || access.pickup.pickupDate < startOfTodayInDhaka());

    if (access.pickup.status !== PickupStatus.PENDING && !isAssignedAndExpired) {
      if (activeUncompletedStatuses.includes(access.pickup.status)) {
        sendError(
          res,
          409,
          "PICKUP_NOT_YET_CANCELLABLE",
          "A collector is already assigned to this pickup. You can cancel it once the scheduled date has passed.",
        );
        return;
      }
      sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        `This pickup can no longer be cancelled (current status: ${access.pickup.status}).`,
      );
      return;
    }

    if (isAssignedAndExpired) {
      const assignedCollectorId = access.pickup.assignedCollectorId;

      const [updatedPickup] = await prisma.$transaction([
        prisma.pickupRequest.update({
          // Pinned to the status checked above: a concurrent change makes this a clean 409.
          where: { id, status: access.pickup.status },
          data: { status: PickupStatus.CANCELLED },
          include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
        }),
        prisma.pickupTrackingEvent.create({
          data: { pickupRequestId: id, status: PickupStatus.CANCELLED },
        }),
      ]);

      if (assignedCollectorId) {
        void createNotification({
          userId: assignedCollectorId,
          type: "PICKUP_STATUS_UPDATE",
          title: "Pickup Cancelled",
          message: "The household cancelled this pickup since the scheduled date passed.",
          relatedPickupRequestId: id,
        });
      }

      await removePickupFromActiveRoute(id);

      try {
        emitToRoom(id, PICKUP_STATUS_EVENT, {
          pickupRequestId: id,
          status: updatedPickup.status,
          createdAt: updatedPickup.updatedAt,
        });
      } catch (err) {
        logger.debug({ err, pickupRequestId: id }, "Skipped real-time broadcast for REST pickup cancel");
      }

      sendData(res, 200, { pickup: toPickupSummary(updatedPickup) });
      return;
    }

    // Grab pending bidders *before* the transaction rejects them, so we know
    // who to notify that their offer fell through.
    const pendingOffers = await prisma.offer.findMany({
      where: { pickupRequestId: id, status: OfferStatus.PENDING },
      select: { collectorId: true },
    });

    const [updatedPickup] = await prisma.$transaction([
      prisma.pickupRequest.update({
        where: { id, status: PickupStatus.PENDING },
        data: { status: PickupStatus.CANCELLED },
        include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
      }),
      prisma.pickupTrackingEvent.create({
        data: { pickupRequestId: id, status: PickupStatus.CANCELLED },
      }),
      prisma.offer.updateMany({
        where: { pickupRequestId: id, status: OfferStatus.PENDING },
        data: { status: OfferStatus.REJECTED },
      }),
    ]);

    for (const { collectorId } of pendingOffers) {
      void createNotification({
        userId: collectorId,
        type: "PICKUP_STATUS_UPDATE",
        title: "Pickup Request Cancelled",
        message: "The household cancelled this pickup request, so your offer is no longer active.",
        relatedPickupRequestId: id,
      });
    }

    try {
      emitToRoom(id, PICKUP_STATUS_EVENT, {
        pickupRequestId: id,
        status: updatedPickup.status,
        createdAt: updatedPickup.updatedAt,
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId: id }, "Skipped real-time broadcast for REST pickup cancel");
    }

    sendData(res, 200, { pickup: toPickupSummary(updatedPickup) });
  }),
);

const PICKUP_STOP_REASON_LABEL: Record<PickupStopReason, string> = {
  UNABLE_TO_COMPLETE: "Unable to complete the pickup",
  CUSTOMER_UNAVAILABLE: "Customer unavailable",
  VEHICLE_PROBLEM: "Vehicle or transportation problem",
  EMERGENCY: "Emergency",
  ROUTE_SCHEDULING_ISSUE: "Route or scheduling issue",
  OTHER: "Other",
};

pickupsRouter.post(
  "/:id/stop",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const parsed = stopPickupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { reason, customReason } = parsed.data;

    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to stop this pickup.");
      return;
    }
    if (access.role !== "collector" && access.role !== "both") {
      sendError(res, 403, "FORBIDDEN", "Only the assigned collector can stop this pickup.");
      return;
    }

    const stoppableStatuses: PickupStatus[] = [
      PickupStatus.ASSIGNED,
      PickupStatus.EN_ROUTE,
      PickupStatus.ARRIVED,
      PickupStatus.VERIFYING_WEIGHTS,
    ];
    if (!stoppableStatuses.includes(access.pickup.status)) {
      sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        `This pickup can no longer be stopped (current status: ${access.pickup.status}).`,
      );
      return;
    }

    const requesterId = access.pickup.requesterId;
    const collectorId = req.user!.id;

    // Stays assigned to this collector — stopping is a pause, not a handoff. The
    // pickup drops back to ASSIGNED (out of whatever in-progress status it was in)
    // and `stoppedAt` marks it as unresolved until the collector resumes or the
    // household cancels; the PickupStopEvent row is the permanent history record.
    const [updatedPickup] = await prisma.$transaction([
      prisma.pickupRequest.update({
        where: { id, status: access.pickup.status },
        data: { status: PickupStatus.ASSIGNED, stoppedAt: new Date() },
        include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
      }),
      prisma.pickupTrackingEvent.create({
        data: { pickupRequestId: id, status: PickupStatus.ASSIGNED },
      }),
      prisma.pickupStopEvent.create({
        data: { pickupRequestId: id, collectorId, reason, customReason: reason === "OTHER" ? customReason : null },
      }),
    ]);

    await removePickupFromActiveRoute(id);

    const reasonLabel = PICKUP_STOP_REASON_LABEL[reason];
    const reasonText = reason === "OTHER" && customReason ? `${reasonLabel}: ${customReason}` : reasonLabel;

    void createNotification({
      userId: requesterId,
      type: "PICKUP_STATUS_UPDATE",
      title: "Your Collector Stopped This Pickup",
      message: `Your collector reported: "${reasonText}". You can message them in chat, cancel the pickup, or file a complaint from your dashboard.`,
      relatedPickupRequestId: id,
      emailPreference: "emailNotificationsEnabled",
    });

    try {
      emitToRoom(id, PICKUP_STATUS_EVENT, {
        pickupRequestId: id,
        status: updatedPickup.status,
        createdAt: updatedPickup.updatedAt,
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId: id }, "Skipped real-time broadcast for REST pickup stop");
    }

    sendData(res, 200, { pickup: toPickupSummary(updatedPickup) });
  }),
);

pickupsRouter.post(
  "/:id/reschedule",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to reschedule this pickup.");
      return;
    }
    if (access.role !== "requester") {
      sendError(res, 403, "FORBIDDEN", "Only the requester can reschedule this pickup.");
      return;
    }
    if (access.pickup.status !== PickupStatus.PENDING) {
      sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        `This pickup can no longer be rescheduled (current status: ${access.pickup.status}).`,
      );
      return;
    }

    const parsed = reschedulePickupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const updatedPickup = await prisma.pickupRequest.update({
      where: { id, status: PickupStatus.PENDING },
      data: { pickupDate: parsed.data.pickupDate },
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });

    sendData(res, 200, { pickup: toPickupSummary(updatedPickup) });
  }),
);

pickupsRouter.get(
  "/:id/tracking",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to track this pickup.");
      return;
    }

    let collectorLocation: { lat: number; lng: number; updatedAt: Date } | null = null;
    let collector: {
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
      vehicleType: string | null;
      avatarUrl: string | null;
    } | null = null;
    if (access.pickup.assignedCollectorId) {
      const [collectorProfile, collectorUser] = await Promise.all([
        prisma.collectorProfile.findUnique({
          where: { userId: access.pickup.assignedCollectorId },
        }),
        prisma.user.findUnique({
          where: { id: access.pickup.assignedCollectorId },
          select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true },
        }),
      ]);
      const isCollectorApproved = collectorProfile?.verificationStatus === VerificationStatus.APPROVED;

      if (
        isCollectorApproved &&
        collectorProfile?.lastKnownLatitude != null &&
        collectorProfile?.lastKnownLongitude != null &&
        collectorProfile?.lastLocationUpdatedAt != null
      ) {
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
          email: collectorUser.email,
          phone: collectorUser.phone,
          vehicleType: collectorProfile?.vehicleType ?? null,
          avatarUrl: collectorUser.avatarUrl,
        };
      }
    }

    sendData(res, 200, {
      pickupRequestId: access.pickup.id,
      status: access.pickup.status,
      pickupLocation: {
        lat: access.pickup.latitude,
        lng: access.pickup.longitude,
      },
      collectorLocation,
      collector,
    });
  }),
);

pickupsRouter.get(
  "/:id/offers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const pickup = await prisma.pickupRequest.findUnique({ where: { id } });
    if (!pickup) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    if (pickup.requesterId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Only the requester can view offers on this pickup.");
      return;
    }

    const query = paginationQuerySchema.parse(req.query);
    const offers = await prisma.offer.findMany({
      where: {
        pickupRequestId: id,
        collector: { collectorProfile: { verificationStatus: VerificationStatus.APPROVED } },
      },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
      include: { collector: { include: { collectorProfile: true } } },
    });
    const { items, nextCursor } = paginateResults(offers, query.limit);

    sendPaginated(
      res,
      200,
      items.map((offer) => ({
        id: offer.id,
        pickupRequestId: offer.pickupRequestId,
        bidAmount: offer.bidAmount,
        bidAmountsPerKg: offer.bidAmountsPerKg as Record<string, number> | null,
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
      nextCursor,
    );
  }),
);

pickupsRouter.post(
  "/:id/rate",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const parsed = ratePickupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { score, comment } = parsed.data;

    const pickup = await prisma.pickupRequest.findUnique({ where: { id } });
    if (!pickup) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    if (pickup.requesterId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Only the requester can rate this pickup.");
      return;
    }
    if (pickup.status !== PickupStatus.COMPLETED) {
      sendError(res, 400, "INVALID_STATUS", "You can only rate a completed pickup.");
      return;
    }
    if (!pickup.assignedCollectorId) {
      sendError(res, 400, "NO_COLLECTOR", "No collector was assigned to this pickup.");
      return;
    }

    const existingRating = await prisma.rating.findUnique({ where: { pickupRequestId: id } });
    if (existingRating) {
      sendError(res, 409, "ALREADY_RATED", "You have already rated this pickup.");
      return;
    }

    const assignedCollectorId = pickup.assignedCollectorId;
    
    const rated = await prisma.$transaction(async (tx) => {
      await tx.rating.create({
        data: {
          pickupRequestId: id,
          raterId: req.user!.id,
          collectorId: assignedCollectorId,
          score,
          comment,
        },
      });

      // One UPDATE statement: Postgres row-locks it, so concurrent ratings for
      // the same collector can't overwrite each other's contribution.
      await tx.$executeRaw`
        UPDATE "CollectorProfile"
        SET "averageRating" = (COALESCE("averageRating", 0) * "totalRatings" + ${score}) / ("totalRatings" + 1),
            "totalRatings" = "totalRatings" + 1,
            "updatedAt" = NOW()
        WHERE "userId" = ${assignedCollectorId}`;
    }).catch((err) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return "duplicate" as const;
      throw err;
    });
    if (rated === "duplicate") {
      sendError(res, 409, "ALREADY_RATED", "You have already rated this pickup.");
      return;
    }

    sendData(res, 201, { success: true });
  }),
);

pickupsRouter.post(
  "/:id/ignore",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const pickupId = req.params.id;

    const target = await prisma.pickupRequest.findUnique({ where: { id: pickupId }, select: { status: true } });
    if (!target) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    if (target.status !== PickupStatus.PENDING) {
      sendData(res, 200, { success: true });
      return;
    }

    await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ignoredPickups: {
          connect: { id: pickupId },
        },
      },
    });

    // If this was a targeted request, check whether every preferred collector
    // has now declined it — if so, fall back to broadcasting it to everyone
    // nearby instead of leaving it stranded.
    const pickup = await prisma.pickupRequest.findUnique({
      where: { id: pickupId },
      select: {
        status: true,
        isExclusiveToPreferred: true,
        requesterId: true,
        latitude: true,
        longitude: true,
        pickupFormattedAddress: true,
        preferredCollectors: { select: { id: true } },
        ignoredByCollectors: { select: { id: true } },
      },
    });

    if (
      pickup &&
      pickup.status === PickupStatus.PENDING &&
      pickup.isExclusiveToPreferred &&
      pickup.preferredCollectors.length > 0
    ) {
      const ignoredIds = new Set(pickup.ignoredByCollectors.map((u) => u.id));
      const allDeclined = pickup.preferredCollectors.every((c) => ignoredIds.has(c.id));

      if (allDeclined) {
        // Only the request that flips the flag broadcasts (two last declines can race).
        const flipped = await prisma.pickupRequest.updateMany({
          where: { id: pickupId, isExclusiveToPreferred: true },
          data: { isExclusiveToPreferred: false },
        });

        if (flipped.count === 1 && pickup.latitude !== null && pickup.longitude !== null) {
          void notifyNearbyCollectors(
            pickupId,
            { lat: pickup.latitude, lng: pickup.longitude },
            pickup.pickupFormattedAddress,
          );
        }

        if (flipped.count === 1) void createNotification({
          userId: pickup.requesterId,
          type: "GENERIC",
          title: "Request Sent to Nearby Collectors",
          message: "Your selected collectors weren't available, so we've sent your pickup request to everyone nearby.",
          relatedPickupRequestId: pickupId,
        });
      }
    }

    sendData(res, 200, { success: true });
  }),
);
