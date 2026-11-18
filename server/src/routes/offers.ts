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
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_OFFER_CREATED_EVENT } from "../realtime/pickupEvents";
import { submitOfferSchema } from "./offers.schemas";
import { acceptPendingOffer } from "../services/offerAccept.service";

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
        items: { select: { category: true, materialKey: true, exactWeightKg: true, quantity: true, quantityUnit: true } },
        preferredCollectors: { where: { id: req.user!.id }, select: { id: true } },
        ignoredByCollectors: { where: { id: req.user!.id }, select: { id: true } },
        wasteAnalysisReport: { select: { needsAdminReview: true, reviewStatus: true } },
      },
    });
    // Same visibility rules as the open-jobs board, a collector can't bid on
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
    const missingRate = pickup.items.find((i) => !((bidAmountsPerKg[i.materialKey] ?? 0) > 0));
    if (missingRate) {
      sendError(
        res,
        400,
        "MISSING_CATEGORY_RATE",
        `Enter a price per kg for ${missingRate.materialKey}.`,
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

    const result = await acceptPendingOffer(offer);
    if (!result) {
      sendError(
        res,
        409,
        "PICKUP_NOT_OPEN",
        "This pickup was already assigned to another collector.",
      );
      return;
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
