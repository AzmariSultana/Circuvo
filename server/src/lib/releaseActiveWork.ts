import { OfferStatus, PickupStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { createNotification } from "./notifications";
import { removePickupFromActiveRoute } from "./routeService";

/**
 * When an account leaves (deleted or banned), nobody should keep waiting on
 * it: a household's open requests are cancelled; a collector's jobs go back
 * on the open board and their bids are withdrawn. Both sides are notified.
 */
export async function releaseActiveWork(
  uid: string,
  reasonKey: "CLOSED" | "SUSPENDED",
): Promise<void> {
  const activeStatuses = [
    PickupStatus.PENDING,
    PickupStatus.ASSIGNED,
    PickupStatus.EN_ROUTE,
    PickupStatus.ARRIVED,
    PickupStatus.VERIFYING_WEIGHTS,
  ];

  // Close out live work first so nobody travels to an account that is gone.
  const [ownOpenPickups, collectorJobs] = await Promise.all([
    prisma.pickupRequest.findMany({
      where: { requesterId: uid, status: { in: activeStatuses } },
      select: { id: true, assignedCollectorId: true },
    }),
    prisma.pickupRequest.findMany({
      where: { assignedCollectorId: uid, status: { in: activeStatuses } },
      select: { id: true, requesterId: true },
    }),
  ]);
  await prisma.$transaction([
    // Household side: their open requests are cancelled, pending bids rejected.
    prisma.pickupRequest.updateMany({
      where: { id: { in: ownOpenPickups.map((p) => p.id) } },
      data: { status: PickupStatus.CANCELLED },
    }),
    prisma.offer.updateMany({
      where: { pickupRequestId: { in: ownOpenPickups.map((p) => p.id) }, status: OfferStatus.PENDING },
      data: { status: OfferStatus.REJECTED },
    }),
    // Collector side: their jobs go back on the open board, their bids are withdrawn.
    prisma.pickupRequest.updateMany({
      where: { id: { in: collectorJobs.map((p) => p.id) } },
      data: {
        status: PickupStatus.PENDING,
        assignedCollectorId: null,
        stoppedAt: null,
        handoverCode: null,
        handoverVerifiedAt: null,
        handoverFailedAttempts: 0,
      },
    }),
    prisma.offer.updateMany({
      where: {
        collectorId: uid,
        status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] },
        pickupRequest: { status: { in: activeStatuses } },
      },
      data: { status: OfferStatus.REJECTED },
    }),
  ]);
  for (const p of ownOpenPickups) {
    if (p.assignedCollectorId) {
      void removePickupFromActiveRoute(p.id);
      void createNotification({
        userId: p.assignedCollectorId,
        type: "PICKUP_STATUS_UPDATE",
        template: { kind: "RELEASE_WORK_CANCELLED", reasonKey },
        relatedPickupRequestId: p.id,
      });
    }
  }
  for (const p of collectorJobs) {
    void removePickupFromActiveRoute(p.id);
    void createNotification({
      userId: p.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "RELEASE_WORK_COLLECTOR_UNAVAILABLE" },
      relatedPickupRequestId: p.id,
      emailPreference: "emailNotificationsEnabled",
    });
  }
}
