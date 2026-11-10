import { Router } from "express";
import { OfferStatus, PickupStatus, Prisma, VerificationStatus, WasteAnalysisReviewStatus } from "@prisma/client";
import { distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM } from "../lib/geoDistance";
import { writeRateLimiter } from "../middleware/security";
import { estimateOfferRange, estimateOfferTotal } from "../lib/weightEstimate";
import type { Offer } from "@prisma/client";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { formatOrderNumber } from "../lib/orderCode";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { createNotification } from "../lib/notifications";
import { attachPickupToActiveRouteIfAny } from "../lib/routeService";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT, PICKUP_OFFER_CREATED_EVENT, JOB_ASSIGNED_EVENT } from "../realtime/pickupEvents";
import { PICKUP_CLAIMED_EVENT, OPEN_JOBS_ROOM } from "../realtime/events";
import { getIO, userRoomName } from "../realtime/socket";
import { submitOfferSchema } from "./offers.schemas";

export const offersRouter = Router();

function toOfferSummary(offer: Offer) {
  return {
    id: offer.id,
    pickupRequestId: offer.pickupRequestId,
    collectorId: offer.collectorId,
    bidAmount: offer.bidAmount,
    bidAmountsPerKg: offer.bidAmountsPerKg as Record<string, number> | null,
    message: offer.message,
    status: offer.status,
    createdAt: offer.createdAt,
    updatedAt: offer.updatedAt,
  };
}

offersRouter.post(
  "/",
  requireAuth,
  requireRole("COLLECTOR"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = submitOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { pickupRequestId, bidAmountsPerKg, message } = parsed.data;

    const collectorProfile = await prisma.collectorProfile.findUnique({
      where: { userId: req.user!.id },
    });
    if (collectorProfile?.verificationStatus !== VerificationStatus.APPROVED) {
      sendError(
        res,
        403,
        "COLLECTOR_NOT_VERIFIED",
        "Your collector account must be verified before you can submit an offer.",
      );
      return;
    }

    // Read from the DB, not the token: an admin may have just approved a profile change.
    const collectorUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { cityCorporation: true, isBanned: true } });
    if (!collectorUser || collectorUser.isBanned) {
      sendError(res, 403, "FORBIDDEN", "Your account can't submit offers.");
      return;
    }
    if (!collectorUser.cityCorporation) {
      sendError(
        res,
        403,
        "CITY_CORPORATION_REQUIRED",
        "Select your city corporation area in your profile before you can submit an offer.",
      );
      return;
    }

    const pickup = await prisma.pickupRequest.findUnique({
      where: { id: pickupRequestId },
      include: {
        items: { select: { category: true, exactWeightKg: true, quantity: true, quantityUnit: true } },
        preferredCollectors: { where: { id: req.user!.id }, select: { id: true } },
        ignoredByCollectors: { where: { id: req.user!.id }, select: { id: true } },
        wasteAnalysisReport: { select: { needsAdminReview: true, reviewStatus: true } },
      },
    });
    // Same visibility rules as the open-jobs board — a collector can't bid on
    // something they can't see by guessing its id.
    const heldForReview =
      !!pickup?.wasteAnalysisReport?.needsAdminReview &&
      pickup.wasteAnalysisReport.reviewStatus !== WasteAnalysisReviewStatus.REVIEWED;
    const notInvited = !!pickup?.isExclusiveToPreferred && pickup.preferredCollectors.length === 0;
    const outOfRange =
      !!pickup &&
      pickup.latitude !== null &&
      pickup.longitude !== null &&
      collectorProfile.serviceAreaLatitude !== null &&
      collectorProfile.serviceAreaLongitude !== null &&
      distanceKm(
        { lat: pickup.latitude, lng: pickup.longitude },
        { lat: collectorProfile.serviceAreaLatitude, lng: collectorProfile.serviceAreaLongitude },
      ) > Math.min(collectorProfile.serviceAreaRadiusKm ?? MAX_COLLECTOR_MATCH_DISTANCE_KM, MAX_COLLECTOR_MATCH_DISTANCE_KM);
    if (!pickup || heldForReview || notInvited || outOfRange || pickup.ignoredByCollectors.length > 0) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    if (pickup.status !== PickupStatus.PENDING) {
      sendError(
        res,
        409,
        "PICKUP_NOT_OPEN",
        `This pickup is no longer open for offers (current status: ${pickup.status}).`,
        { status: pickup.status },
      );
      return;
    }

    // Every requested category needs a rate, and the headline total is derived
    // here from those rates; never taken from the client.
    const missingRate = pickup.items.find((i) => !(bidAmountsPerKg[i.category] && bidAmountsPerKg[i.category]! > 0));
    if (missingRate) {
      sendError(
        res,
        400,
        "MISSING_CATEGORY_RATE",
        `Enter a price per kg for ${missingRate.category}.`,
        { category: missingRate.category },
      );
      return;
    }
    const estimatedTotal = estimateOfferTotal(pickup.items, bidAmountsPerKg);

    let offer: Offer & { collector: { fullName: string; avatarUrl: string | null } };
    try {
      offer = await prisma.offer.create({
        data: {
          pickupRequestId,
          collectorId: req.user!.id,
          bidAmount: estimatedTotal,
          bidAmountsPerKg,
          message,
        },
        include: { collector: { select: { fullName: true, avatarUrl: true } } },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        sendError(
          res,
          409,
          "OFFER_ALREADY_EXISTS",
          "You have already submitted an offer on this pickup.",
        );
        return;
      }
      throw err;
    }

    try {
      emitToRoom(pickupRequestId, PICKUP_OFFER_CREATED_EVENT, {
        id: offer.id,
        pickupRequestId: offer.pickupRequestId,
        bidAmount: offer.bidAmount,
        bidAmountsPerKg: offer.bidAmountsPerKg as Record<string, number> | null,
        estimatedTotal: estimateOfferRange(pickup.items, bidAmountsPerKg),
        message: offer.message,
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
        collector: {
          id: offer.collectorId,
          fullName: offer.collector.fullName,
          vehicleType: collectorProfile.vehicleType,
          avatarUrl: offer.collector.avatarUrl,
          averageRating: collectorProfile.averageRating,
          totalRatings: collectorProfile.totalRatings,
        },
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId }, "Skipped real-time broadcast for new offer");
    }

    // Notify the requester about the new offer
    const pickupOrderCode = formatOrderNumber(pickup.id);
    void createNotification({
      userId: pickup.requesterId,
      type: "OFFER_RECEIVED",
      template: { kind: "NEW_OFFER_RECEIVED", orderCode: pickupOrderCode },
      relatedPickupRequestId: pickup.id,
      emailPreference: "emailNotificationsEnabled",
    });

    sendData(res, 201, { offer: toOfferSummary(offer) });
  }),
);

offersRouter.post(
  "/:offerId/accept",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const { offerId } = req.params;

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: { pickupRequest: true },
    });
    if (!offer) {
      sendError(res, 404, "NOT_FOUND", "Offer not found.");
      return;
    }
    if (offer.pickupRequest.requesterId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Only the request's owner can accept an offer on it.");
      return;
    }
    if (offer.pickupRequest.status !== PickupStatus.PENDING) {
      sendError(
        res,
        409,
        "PICKUP_NOT_OPEN",
        `This pickup is no longer open for offers (current status: ${offer.pickupRequest.status}).`,
        { status: offer.pickupRequest.status },
      );
      return;
    }
    if (offer.status !== OfferStatus.PENDING) {
      sendError(res, 409, "OFFER_NOT_PENDING", "This offer is no longer pending.");
      return;
    }
    const bidder = await prisma.user.findUnique({
      where: { id: offer.collectorId },
      select: { isBanned: true, collectorProfile: { select: { verificationStatus: true } } },
    });
    if (!bidder || bidder.isBanned || bidder.collectorProfile?.verificationStatus !== VerificationStatus.APPROVED) {
      sendError(res, 409, "COLLECTOR_UNAVAILABLE", "This collector is no longer available. Please choose another offer.");
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.pickupRequest.updateMany({
        where: { id: offer.pickupRequestId, status: PickupStatus.PENDING },
        data: { status: PickupStatus.ASSIGNED, assignedCollectorId: offer.collectorId },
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
          status: OfferStatus.PENDING,
        },
        select: { collectorId: true },
      });

      const acceptedOffer = await tx.offer.update({
        where: { id: offer.id },
        data: { status: OfferStatus.ACCEPTED },
      });
      await tx.offer.updateMany({
        where: {
          pickupRequestId: offer.pickupRequestId,
          id: { not: offer.id },
          status: OfferStatus.PENDING,
        },
        data: { status: OfferStatus.REJECTED },
      });
      await tx.pickupTrackingEvent.create({
        data: { pickupRequestId: offer.pickupRequestId, status: PickupStatus.ASSIGNED },
      });
      const updatedPickup = await tx.pickupRequest.findUniqueOrThrow({
        where: { id: offer.pickupRequestId },
      });

      return { offer: acceptedOffer, pickup: updatedPickup, rejectedCollectorIds: otherPendingOffers.map((o: { collectorId: string }) => o.collectorId) };
    });

    if (!result) {
      sendError(
        res,
        409,
        "PICKUP_NOT_OPEN",
        "This pickup was already assigned to another collector.",
      );
      return;
    }

    try {
      emitToRoom(offer.pickupRequestId, PICKUP_STATUS_EVENT, {
        pickupRequestId: offer.pickupRequestId,
        status: result.pickup.status,
        createdAt: result.pickup.updatedAt,
      });

      const emitter = getIO().to(userRoomName(offer.collectorId)) as unknown as {
        emit: (event: string, payload: unknown) => void;
      };
      emitter.emit(JOB_ASSIGNED_EVENT, { pickupRequestId: offer.pickupRequestId });

      // Tell every other browsing collector this job is gone, so it doesn't
      // sit stale on their open-jobs board until a failed bid tells them.
      (getIO().to(OPEN_JOBS_ROOM) as unknown as { emit: (event: string, payload: unknown) => void }).emit(
        PICKUP_CLAIMED_EVENT,
        { pickupRequestId: offer.pickupRequestId },
      );
    } catch (err) {
      logger.debug(
        { err, pickupRequestId: offer.pickupRequestId },
        "Skipped real-time broadcast for REST offer accept",
      );
    }

    void attachPickupToActiveRouteIfAny(offer.collectorId, offer.pickupRequestId);

    const acceptOrderCode = formatOrderNumber(offer.pickupRequestId);
    // Notify the collector that their offer was accepted
    void createNotification({
      userId: offer.collectorId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "OFFER_ACCEPTED", orderCode: acceptOrderCode },
      relatedPickupRequestId: offer.pickupRequestId,
      emailPreference: "emailNotificationsEnabled",
    });

    // Notify the other bidders that they didn't get this one
    for (const collectorId of result.rejectedCollectorIds) {
      void createNotification({
        userId: collectorId,
        type: "GENERIC",
        template: { kind: "OFFER_NOT_SELECTED", orderCode: acceptOrderCode },
        relatedPickupRequestId: offer.pickupRequestId,
      });
    }

    sendData(res, 200, {
      offer: toOfferSummary(result.offer),
      pickup: {
        id: result.pickup.id,
        status: result.pickup.status,
        assignedCollectorId: result.pickup.assignedCollectorId,
        updatedAt: result.pickup.updatedAt,
      },
    });
  }),
);
