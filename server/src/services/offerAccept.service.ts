import { OfferStatus, PickupStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { formatOrderNumber } from "../lib/orderCode";
import { createNotification } from "../lib/notifications";
import { attachPickupToActiveRouteIfAny } from "../lib/routeService";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT, JOB_ASSIGNED_EVENT } from "../realtime/pickupEvents";
import { PICKUP_CLAIMED_EVENT, OPEN_JOBS_ROOM } from "../realtime/events";
import { getIO, userRoomName } from "../realtime/socket";

/**
 * Accepts one PENDING offer: assigns the pickup to its collector, rejects the other offers,
 * tells everyone in real time and by notification. Shared by the household's "accept offer"
 * and the call center's manual assignment, so both behave exactly the same afterwards.
 * Returns null when the pickup was no longer open (someone else got there first).
 */
export async function acceptPendingOffer(
  offer: { id: string; pickupRequestId: string; collectorId: string },
  opts: { assignedByAdmin?: boolean } = {},
) {
  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.pickupRequest.updateMany({
      where: { id: offer.pickupRequestId, status: PickupStatus.PENDING },
      data: { status: PickupStatus.ASSIGNED, assignedCollectorId: offer.collectorId },
    });
    if (claimed.count === 0) return null;

    // Grab the other pending bidders before rejecting them, so we know who to tell.
    const otherPendingOffers = await tx.offer.findMany({
      where: { pickupRequestId: offer.pickupRequestId, id: { not: offer.id }, status: OfferStatus.PENDING },
      select: { collectorId: true },
    });
    const acceptedOffer = await tx.offer.update({ where: { id: offer.id }, data: { status: OfferStatus.ACCEPTED } });
    await tx.offer.updateMany({
      where: { pickupRequestId: offer.pickupRequestId, id: { not: offer.id }, status: OfferStatus.PENDING },
      data: { status: OfferStatus.REJECTED },
    });
    await tx.pickupTrackingEvent.create({ data: { pickupRequestId: offer.pickupRequestId, status: PickupStatus.ASSIGNED } });
    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: offer.pickupRequestId } });
    return { offer: acceptedOffer, pickup, rejectedCollectorIds: otherPendingOffers.map((o) => o.collectorId) };
  });
  if (!result) return null;

  try {
    emitToRoom(offer.pickupRequestId, PICKUP_STATUS_EVENT, {
      pickupRequestId: offer.pickupRequestId,
      status: result.pickup.status,
      createdAt: result.pickup.updatedAt,
    });
    const emitter = getIO().to(userRoomName(offer.collectorId)) as unknown as { emit: (event: string, payload: unknown) => void };
    emitter.emit(JOB_ASSIGNED_EVENT, { pickupRequestId: offer.pickupRequestId });
    // Tell every other browsing collector this job is gone, so it doesn't sit stale on their board.
    (getIO().to(OPEN_JOBS_ROOM) as unknown as { emit: (event: string, payload: unknown) => void }).emit(PICKUP_CLAIMED_EVENT, {
      pickupRequestId: offer.pickupRequestId,
    });
  } catch (err) {
    logger.debug({ err, pickupRequestId: offer.pickupRequestId }, "Skipped real-time broadcast for offer accept");
  }

  void attachPickupToActiveRouteIfAny(offer.collectorId, offer.pickupRequestId);

  const orderCode = formatOrderNumber(offer.pickupRequestId);
  void createNotification({
    userId: offer.collectorId,
    type: "PICKUP_STATUS_UPDATE",
    template: opts.assignedByAdmin ? { kind: "ADMIN_PICKUP_ASSIGNED", recipient: "COLLECTOR", orderCode } : { kind: "OFFER_ACCEPTED", orderCode },
    relatedPickupRequestId: offer.pickupRequestId,
  });
  if (opts.assignedByAdmin) {
    void createNotification({
      userId: result.pickup.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "ADMIN_PICKUP_ASSIGNED", recipient: "HOUSEHOLD", orderCode },
      relatedPickupRequestId: offer.pickupRequestId,
    });
  }
  for (const collectorId of result.rejectedCollectorIds) {
    void createNotification({
      userId: collectorId,
      type: "GENERIC",
      template: { kind: "OFFER_NOT_SELECTED", orderCode },
      relatedPickupRequestId: offer.pickupRequestId,
    });
  }
  return result;
}
