import { getMaterials, resolveItemMaterials } from "../lib/materials";
import { guessCityCorporation } from "../lib/cityCorporation";
import { Router } from "express";
import { getSellableCategories } from "../lib/catalog";
import { OfferStatus, PickupStatus, Prisma, VerificationStatus, WasteAnalysisReviewStatus } from "@prisma/client";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { formatOrderNumber } from "../lib/orderCode";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { authorizePickupAccess } from "../lib/pickupAccess";
import { createNotification } from "../lib/notifications";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT } from "../realtime/pickupEvents";
import { computeRecyclingReminder } from "../lib/recyclingPattern";
import { normalizeLocale } from "../lib/serverI18n";
import {
  deriveGeneralArea,
  getPickupPrivacyFlags,
  isHandoverCodeMatch,
  MAX_HANDOVER_ATTEMPTS,
} from "../lib/doorSafety";
import { boundingBox, distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM } from "../lib/geoDistance";
import { writeRateLimiter } from "../middleware/security";
import { estimateOfferRange, estimateTotalKg } from "../lib/weightEstimate";
import { notifyNearbyCollectors } from "../lib/pickupNotifications";
import {
  confirmWeightsSchema,
  createPickupRequestSchema,
  ratePickupSchema,
  reschedulePickupSchema,
  stopPickupSchema,
  verifyHandoverSchema,
} from "./pickups.schemas";
import { completePickupWithWeights } from "../services/pickupCompletion.service";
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
      sendValidationError(res, parsed.error);
      return;
    }
    const { items, pickupDate, placeId, formattedAddress, latitude, longitude, serviceArea, cityCorporation: chosenCity, preferredCollectorIds, wasteAnalysisId, photoUrls, wasteDescription } = parsed.data;

    const openCount = await prisma.pickupRequest.count({
      where: { requesterId: req.user!.id, status: { in: [PickupStatus.PENDING, PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] } },
    });
    const sellable = await getSellableCategories();
    const blocked = items.find((i) => !sellable.has(i.category));
    if (blocked) {
      sendError(res, 400, "CATEGORY_NOT_ACCEPTED", "This material is not accepted right now.", { category: blocked.category });
      return;
    }
    const resolved = resolveItemMaterials(items, await getMaterials());
    if (!resolved.ok) {
      sendError(res, 400, "CATEGORY_NOT_ACCEPTED", "This material is not accepted right now.", { field: "materialKey", material: resolved.key });
      return;
    }

    if (openCount >= MAX_OPEN_PICKUPS_PER_HOUSEHOLD) {
      sendError(
        res,
        429,
        "TOO_MANY_OPEN_PICKUPS",
        `You can have up to ${MAX_OPEN_PICKUPS_PER_HOUSEHOLD} active pickups at a time.`,
        { max: MAX_OPEN_PICKUPS_PER_HOUSEHOLD },
      );
      return;
    }

    if (wasteAnalysisId) {
      const report = await prisma.wasteAnalysisReport.findUnique({ where: { id: wasteAnalysisId }, select: { requesterId: true } });
      if (!report || report.requesterId !== req.user!.id) {
        sendError(res, 400, "WASTE_SCAN_NOT_FOUND", "That waste scan was not found.");
        return;
      }
    }

    if (preferredCollectorIds) {
      const approvedCount = await prisma.collectorProfile.count({
        where: {
          userId: { in: preferredCollectorIds },
          verificationStatus: VerificationStatus.APPROVED,
          isAvailable: true,
          user: { isBanned: false },
        },
      });
      if (approvedCount !== preferredCollectorIds.length) {
        sendError(
          res,
          400,
          "COLLECTOR_UNAVAILABLE",
          "One or more selected collectors are no longer available.",
        );
        return;
      }
    }

    const resolvedAddress = { formattedAddress, latitude, longitude };
    const generalArea = deriveGeneralArea(resolvedAddress.formattedAddress, serviceArea);

    const { minKg, maxKg } = estimateTotalKg(items);
    // Household's choice, else what this address says, else their saved one (an unclear address).
    const requester = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { cityCorporation: true } });
    const cityCorporation = chosenCity ?? guessCityCorporation(resolvedAddress.formattedAddress) ?? requester?.cityCorporation ?? null;
    // Remember it for their profile: an explicit choice always, a guess only when nothing is saved yet.
    if (cityCorporation && (chosenCity || !requester?.cityCorporation) && cityCorporation !== requester?.cityCorporation) {
      await prisma.user.update({ where: { id: req.user!.id }, data: { cityCorporation } });
    }

    const pickup = await prisma.pickupRequest.create({
      data: {
        requesterId: req.user!.id,
        items: {
          create: items.map((item, i) => ({ category: item.category, materialKey: resolved.keys[i], quantity: item.quantity, quantityUnit: item.quantityUnit, exactWeightKg: item.exactWeightKg })),
        },
        pickupDate: new Date(pickupDate),
        placeId: placeId ?? `geo:${latitude.toFixed(6)},${longitude.toFixed(6)}`,
        pickupFormattedAddress: resolvedAddress.formattedAddress,
        latitude: resolvedAddress.latitude,
        longitude: resolvedAddress.longitude,
        serviceArea: generalArea,
        cityCorporation,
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
      // AI flagged this one for admin approval; hold collector alerts until cleared.
    } else if (preferredCollectorIds) {
      const orderCode = formatOrderNumber(pickup.id);
      // Targeted request: only the household's chosen collectors are notified (general area only pre-accept).
      for (const collectorId of preferredCollectorIds) {
        void createNotification({
          userId: collectorId,
          type: "GENERIC",
          template: { kind: "DIRECT_PICKUP_REQUEST", orderCode, area: generalArea },
          relatedPickupRequestId: pickup.id,
        });
      }
    } else if (resolvedAddress.latitude !== null && resolvedAddress.longitude !== null) {
      // Open request: broadcast to every verified collector within range.
      void notifyNearbyCollectors(
        pickup.id,
        { lat: resolvedAddress.latitude, lng: resolvedAddress.longitude },
        resolvedAddress.formattedAddress,
        generalArea,
      );
    }

    sendData(res, 201, {
      pickup: toPickupDetail(pickup, pickup.weightRecord, null, null, {
        viewerUserId: req.user!.id,
        viewerRole: req.user!.role,
      }),
    });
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
      include: {
        items: true,
        offers: { where: { status: OfferStatus.ACCEPTED } },
        rating: true,
        weightRecord: true,
        requester: { select: { fullName: true, phone: true, avatarUrl: true } },
        assignedCollector: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            phone: true,
            email: true,
            isBanned: true,
            collectorProfile: {
              select: {
                vehicleType: true,
                vehicleNumber: true,
                verificationStatus: true,
                averageRating: true,
                totalRatings: true,
              },
            },
          },
        },
        payments: { where: { OR: [{ status: "COMPLETED" }, { status: "PENDING", paymentMethod: "COD" }] }, select: { id: true, status: true } },
        wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } },
        stopEvents: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    const { items, nextCursor } = paginateResults(pickups, query.limit);

    sendPaginated(
      res,
      200,
      items.map((p) => toPickupSummary(p, { viewerUserId: req.user!.id, viewerRole: req.user!.role })),
      nextCursor,
    );
  }),
);

pickupsRouter.get(
  "/reminders/summary",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const [user, completedPickups] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { preferredLocale: true },
      }),
      prisma.pickupRequest.findMany({
        where: { requesterId: req.user!.id, status: PickupStatus.COMPLETED },
        select: { completedAt: true },
        orderBy: { completedAt: "asc" },
        take: 200,
      }),
    ]);

    const reminder = computeRecyclingReminder(
      completedPickups.map((p) => p.completedAt!),
      new Date(),
      normalizeLocale(user?.preferredLocale),
    );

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
  "/preferred-collector/:collectorId",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const { collectorId } = req.params;

    // Require prior completed history with this collector to prevent profile enumeration.
    const completedCount = await prisma.pickupRequest.count({
      where: {
        requesterId: req.user!.id,
        assignedCollectorId: collectorId,
        status: PickupStatus.COMPLETED,
      },
    });
    if (completedCount === 0) {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }

    const collectorUser = await prisma.user.findUnique({
      where: { id: collectorId },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        isBanned: true,
        collectorProfile: {
          select: {
            vehicleType: true,
            vehicleNumber: true,
            verificationStatus: true,
            averageRating: true,
            totalRatings: true,
            isAvailable: true,
          },
        },
      },
    });

    if (!collectorUser || !collectorUser.collectorProfile || collectorUser.fullName === "Deleted user") {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }

    const available =
      !collectorUser.isBanned &&
      collectorUser.collectorProfile.verificationStatus === VerificationStatus.APPROVED &&
      collectorUser.collectorProfile.isAvailable !== false;

    sendData(res, 200, {
      collector: {
        id: collectorUser.id,
        fullName: collectorUser.fullName,
        avatarUrl: collectorUser.avatarUrl,
        vehicleType: collectorUser.collectorProfile.vehicleType,
        vehicleNumber: collectorUser.collectorProfile.vehicleNumber || null,
        averageRating: collectorUser.collectorProfile.averageRating ?? null,
        totalRatings: collectorUser.collectorProfile.totalRatings,
        completedPickups: completedCount,
        available,
      },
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

    // A collector 100km away can't realistically make the trip, cap browsing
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

    sendData(res, 200, {
      pickups: nearbyPickups
        .map((p) => ({
          ...toPickupSummary(p.pickup, {
            currentCollectorId: req.user!.id,
            viewerUserId: req.user!.id,
            viewerRole: req.user!.role,
          }),
          distanceKm: Number.isFinite(p.dist) ? Math.round(p.dist * 10) / 10 : null,
        }))
        .slice(0, PICKUP_LIST_LIMIT),
    });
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

    sendPaginated(
      res,
      200,
      items.map((p) => toPickupSummary(p, { viewerUserId: req.user!.id, viewerRole: req.user!.role })),
      nextCursor,
    );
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
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, rating: true, weightRecord: true, requester: { select: { fullName: true, avatarUrl: true } }, payments: { where: { OR: [{ status: "COMPLETED" }, { status: "PENDING", paymentMethod: "COD" }] }, select: { id: true, status: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });
    const { items, nextCursor } = paginateResults(pickups, query.limit);

    sendPaginated(
      res,
      200,
      items.map((p) => toPickupSummary(p, { viewerUserId: req.user!.id, viewerRole: req.user!.role })),
      nextCursor,
    );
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

    const [items, weightRecord, offers, rating, pointsAgg] = await Promise.all([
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
      prisma.greenPointsTransaction.aggregate({
        where: { pickupRequestId: access.pickup.id, points: { gt: 0 } },
        _sum: { points: true },
      }),
    ]);

    sendData(res, 200, {
      pickup: toPickupDetail(
        { ...access.pickup, items, offers },
        weightRecord,
        rating,
        pointsAgg._sum.points ?? null,
        { viewerUserId: req.user!.id, viewerRole: req.user!.role },
      ),
    });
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
    // date after those transitions, not just while the pickup is still ASSIGNED. The same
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
        { status: access.pickup.status },
      );
      return;
    }

    if (isAssignedAndExpired) {
      const assignedCollectorId = access.pickup.assignedCollectorId;
      const orderCode = formatOrderNumber(id);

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
          template: { kind: "PICKUP_CANCELLED_EXPIRED", orderCode },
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

      sendData(res, 200, {
        pickup: toPickupSummary(updatedPickup, { viewerUserId: req.user!.id, viewerRole: req.user!.role }),
      });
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

    const orderCode = formatOrderNumber(id);
    for (const { collectorId } of pendingOffers) {
      void createNotification({
        userId: collectorId,
        type: "PICKUP_STATUS_UPDATE",
        template: { kind: "PICKUP_CANCELLED_BY_HOUSEHOLD", orderCode },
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

    sendData(res, 200, {
      pickup: toPickupSummary(updatedPickup, { viewerUserId: req.user!.id, viewerRole: req.user!.role }),
    });
  }),
);

pickupsRouter.post(
  "/:id/stop",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const parsed = stopPickupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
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
        { status: access.pickup.status },
      );
      return;
    }

    const requesterId = access.pickup.requesterId;
    const collectorId = req.user!.id;

    // Stays assigned to this collector: stopping is a pause, not a handoff.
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

    const orderCode = formatOrderNumber(id);

    void createNotification({
      userId: requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: {
        kind: "PICKUP_PAUSED_BY_COLLECTOR",
        orderCode,
        reason,
        customReason,
      },
      relatedPickupRequestId: id,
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

    sendData(res, 200, {
      pickup: toPickupSummary(updatedPickup, { viewerUserId: req.user!.id, viewerRole: req.user!.role }),
    });
  }),
);

pickupsRouter.post(
  "/:id/verify-handover",
  requireAuth,
  requireRole("COLLECTOR"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = verifyHandoverSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { id } = req.params;
    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "You are not authorized to verify this pickup.");
      return;
    }
    if (access.role !== "collector" && access.role !== "both") {
      sendError(res, 403, "FORBIDDEN", "Only the assigned collector can verify the arrival code.");
      return;
    }
    if (access.pickup.status !== PickupStatus.ARRIVED) {
      sendError(
        res,
        409,
        "INVALID_STATUS_TRANSITION",
        "Mark yourself as arrived before entering the arrival code.",
        { status: access.pickup.status },
      );
      return;
    }

    if (access.pickup.handoverVerifiedAt) {
      sendData(res, 200, {
        verified: true,
        handoverVerifiedAt: access.pickup.handoverVerifiedAt,
      });
      return;
    }

    if (access.pickup.handoverFailedAttempts >= MAX_HANDOVER_ATTEMPTS) {
      sendError(
        res,
        429,
        "HANDOVER_LOCKED",
        "Too many wrong arrival codes entered. Ask the household or support for help.",
      );
      return;
    }

    if (!isHandoverCodeMatch(access.pickup.handoverCode, parsed.data.code)) {
      const updatedFail = await prisma.pickupRequest.updateMany({
        where: {
          id,
          status: PickupStatus.ARRIVED,
          handoverVerifiedAt: null,
          handoverFailedAttempts: { lt: MAX_HANDOVER_ATTEMPTS },
        },
        data: { handoverFailedAttempts: { increment: 1 } },
      });

      const nextAttempts =
        updatedFail.count === 1 ? access.pickup.handoverFailedAttempts + 1 : MAX_HANDOVER_ATTEMPTS;
      const remainingAttempts = Math.max(0, MAX_HANDOVER_ATTEMPTS - nextAttempts);

      if (remainingAttempts === 0) {
        sendError(
          res,
          429,
          "HANDOVER_LOCKED",
          "Too many wrong arrival codes entered. Ask the household or support for help.",
        );
        return;
      }

      sendError(
        res,
        400,
        "INVALID_HANDOVER_CODE",
        "That arrival code does not match the household's code.",
        { remainingAttempts },
      );
      return;
    }

    const verifiedAt = new Date();
    await prisma.pickupRequest.updateMany({
      where: { id, status: PickupStatus.ARRIVED, handoverVerifiedAt: null },
      data: { handoverVerifiedAt: verifiedAt, handoverFailedAttempts: 0 },
    });

    try {
      emitToRoom(id, PICKUP_STATUS_EVENT, {
        pickupRequestId: id,
        status: PickupStatus.ARRIVED,
        createdAt: verifiedAt,
        handoverVerified: true,
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId: id }, "Skipped real-time broadcast for handover verification");
    }

    sendData(res, 200, {
      verified: true,
      handoverVerifiedAt: verifiedAt,
    });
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
        { status: access.pickup.status },
      );
      return;
    }

    const parsed = reschedulePickupSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const updatedPickup = await prisma.pickupRequest.update({
      where: { id, status: PickupStatus.PENDING },
      data: { pickupDate: parsed.data.pickupDate },
      include: { items: true, offers: { where: { status: OfferStatus.ACCEPTED } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true } } },
    });

    sendData(res, 200, {
      pickup: toPickupSummary(updatedPickup, { viewerUserId: req.user!.id, viewerRole: req.user!.role }),
    });
  }),
);

pickupsRouter.post(
  "/:id/confirm-weights",
  requireAuth,
  requireRole("USER"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = confirmWeightsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await completePickupWithWeights({
      pickupRequestId: req.params.id,
      requesterId: req.user!.id,
      cashReceived: parsed.data.cashReceived,
    });

    if (!result.ok) {
      sendError(res, result.status, result.code, result.message, result.params);
      return;
    }

    sendData(res, 200, {
      pickup: {
        id: result.pickup.id,
        status: result.pickup.status,
        completedAt: result.pickup.completedAt,
        hasPayment: result.hasPayment,
      },
      paymentMethod: result.paymentMethod ?? null,
      amount: result.amount,
    });
  }),
);

pickupsRouter.post(
  "/:id/open-to-all",
  requireAuth,
  requireRole("USER"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const access = await authorizePickupAccess(req.user!.id, id);
    if (!access.ok) {
      if (access.reason === "not_found") {
        sendError(res, 404, "NOT_FOUND", "Pickup not found.");
        return;
      }
      sendError(res, 403, "FORBIDDEN", "Only the requester can open this pickup to all collectors.");
      return;
    }
    if (access.role !== "requester" && access.role !== "both") {
      sendError(res, 403, "FORBIDDEN", "Only the requester can open this pickup to all collectors.");
      return;
    }
    if (access.pickup.status !== PickupStatus.PENDING) {
      sendError(
        res,
        409,
        "PICKUP_NOT_OPEN",
        `This pickup is no longer open for offers (current status: ${access.pickup.status}).`,
        { status: access.pickup.status },
      );
      return;
    }

    // Conditional update prevents duplicate nearby-collector broadcasts on rapid double clicks.
    const updated = await prisma.pickupRequest.updateMany({
      where: {
        id,
        requesterId: req.user!.id,
        status: PickupStatus.PENDING,
        isExclusiveToPreferred: true,
      },
      data: { isExclusiveToPreferred: false },
    });

    if (updated.count === 1 && access.pickup.latitude !== null && access.pickup.longitude !== null) {
      void notifyNearbyCollectors(
        id,
        { lat: access.pickup.latitude, lng: access.pickup.longitude },
        access.pickup.pickupFormattedAddress,
        access.pickup.serviceArea,
      );
    }

    const pickup = await prisma.pickupRequest.findUniqueOrThrow({
      where: { id },
      include: {
        items: true,
        offers: { where: { status: OfferStatus.ACCEPTED } },
        preferredCollectors: { select: { id: true } },
        wasteAnalysisReport: {
          select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true },
        },
      },
    });

    sendData(res, 200, {
      pickup: toPickupSummary(pickup, { viewerUserId: req.user!.id, viewerRole: req.user!.role }),
    });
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
      email: string | null;
      phone: string | null;
      vehicleType: string | null;
      vehicleNumber: string | null;
      avatarUrl: string | null;
      averageRating: number | null;
      totalRatings: number;
      completedPickups: number;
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
        // Trust signals for the household: rating and how many pickups they've done (indexed count).
        const completedPickups = await prisma.pickupRequest.count({
          where: { assignedCollectorId: collectorUser.id, status: PickupStatus.COMPLETED },
        });
        collector = {
          id: collectorUser.id,
          fullName: collectorUser.fullName,
          email: collectorUser.email,
          phone: collectorUser.phone,
          vehicleType: collectorProfile?.vehicleType ?? null,
          vehicleNumber: collectorProfile?.vehicleNumber || null,
          avatarUrl: collectorUser.avatarUrl,
          averageRating: collectorProfile?.averageRating ?? null,
          totalRatings: collectorProfile?.totalRatings ?? 0,
          completedPickups,
        };
      }
    }

    const trackingPrivacy = getPickupPrivacyFlags({
      status: access.pickup.status,
      viewerUserId: req.user!.id,
      viewerRole: req.user!.role,
      requesterId: access.pickup.requesterId,
    });

    sendData(res, 200, {
      pickupRequestId: access.pickup.id,
      status: access.pickup.status,
      handoverVerified: Boolean(access.pickup.handoverVerifiedAt),
      pickupLocation: trackingPrivacy.redactHouseholdLocationAndPhone
        ? null
        : {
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

    const pickup = await prisma.pickupRequest.findUnique({ where: { id }, include: { items: true } });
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
        // Same low–high estimate on every screen, computed once here.
        estimatedTotal: estimateOfferRange(pickup.items, (offer.bidAmountsPerKg ?? {}) as Record<string, number>),
        message: offer.message,
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
        collector: {
          id: offer.collector.id,
          fullName: offer.collector.fullName,
          vehicleType: offer.collector.collectorProfile?.vehicleType ?? null,
          avatarUrl: offer.collector.avatarUrl,
          averageRating: offer.collector.collectorProfile?.averageRating ?? null,
          totalRatings: offer.collector.collectorProfile?.totalRatings ?? 0,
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
      sendValidationError(res, parsed.error);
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
    // has now declined it, if so, fall back to broadcasting it to everyone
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
        serviceArea: true,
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
            pickup.serviceArea,
          );
        }

        if (flipped.count === 1) {
          const orderCode = formatOrderNumber(pickupId);
          void createNotification({
            userId: pickup.requesterId,
            type: "GENERIC",
            template: { kind: "PREFERRED_COLLECTORS_FALLBACK", orderCode },
            relatedPickupRequestId: pickupId,
          });
        }
      }
    }

    sendData(res, 200, { success: true });
  }),
);
