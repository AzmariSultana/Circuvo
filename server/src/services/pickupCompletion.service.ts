import { itemKey } from "../lib/materials";
import { PaymentMethod, PaymentStatus, PickupStatus } from "@prisma/client";
import type { PickupRequest, PickupTrackingEvent } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { authorizePickupAccess } from "../lib/pickupAccess";
import { addToStock } from "../lib/collectorStock";
import { processGreenPointsForPickup } from "../lib/paymentRewards";
import { advanceRouteIfNeeded } from "../lib/routeService";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { createNotification } from "../lib/notifications";
import { formatOrderNumber } from "../lib/orderCode";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT } from "../realtime/events";
import type { ErrorParams } from "../lib/apiResponse";

export interface CompletePickupWeightsInput {
  pickupRequestId: string;
  requesterId: string;
  cashReceived: boolean;
}

export type CompletePickupWeightsResult =
  | {
      ok: true;
      pickup: PickupRequest;
      trackingEvent: PickupTrackingEvent;
      amount: number;
      hasPayment: boolean;
      paymentMethod?: PaymentMethod;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      params?: ErrorParams;
    };

/** Computes total payable BDT (rounded to the paisa) from verified weights and accepted per-kg bid. */
export function computeVerifiedPickupPayableAmount(
  items: ReadonlyArray<{ category: string; materialKey?: string | null; exactWeightKg: number | null }>,
  bidAmountsPerKg: Record<string, number> | null | undefined,
): number {
  if (!bidAmountsPerKg) return 0;
  let total = 0;
  for (const item of items) {
    const kg = item.exactWeightKg ?? 0;
    const rate = bidAmountsPerKg[itemKey(item)] ?? 0;
    if (kg > 0 && rate > 0) {
      total += kg * rate;
    }
  }
  return Math.round(total * 100) / 100;
}

/**
 * Shared transactional weight-confirmation service used by both the REST endpoint
 * (`POST /api/v1/pickups/:id/confirm-weights`, supporting 1-tap door cash confirmation)
 * and the Socket.IO `pickup:accept-weights` handler.
 */
export async function completePickupWithWeights(
  input: CompletePickupWeightsInput,
): Promise<CompletePickupWeightsResult> {
  const { pickupRequestId, requesterId, cashReceived } = input;

  const access = await authorizePickupAccess(requesterId, pickupRequestId);
  if (!access.ok) {
    if (access.reason === "not_found") {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "Pickup not found." };
    }
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Only the requester can accept weights.",
    };
  }
  if (access.role !== "requester" && access.role !== "both") {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Only the requester can accept weights.",
    };
  }
  if (access.pickup.status !== PickupStatus.VERIFYING_WEIGHTS) {
    return {
      ok: false,
      status: 409,
      code: "INVALID_STATUS_TRANSITION",
      message: `Pickup must be in VERIFYING_WEIGHTS status (current: ${access.pickup.status}).`,
      params: { status: access.pickup.status },
    };
  }

  // Conditional UPDATE claims the transition exactly once so double-taps or
  // simultaneous REST + socket events never double-credit stock or payments.
  const txResult = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.pickupRequest.updateMany({
      where: {
        id: pickupRequestId,
        requesterId,
        status: PickupStatus.VERIFYING_WEIGHTS,
      },
      data: {
        status: PickupStatus.COMPLETED,
        completedAt: now,
      },
    });
    if (count === 0) return null;

    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    const trackingEvent = await tx.pickupTrackingEvent.create({
      data: { pickupRequestId, status: PickupStatus.COMPLETED },
    });

    const [items, acceptedOffer] = await Promise.all([
      tx.pickupRequestItem.findMany({
        where: { pickupRequestId },
        select: { category: true, materialKey: true, exactWeightKg: true },
      }),
      tx.offer.findFirst({
        where: { pickupRequestId, status: "ACCEPTED" },
        select: { bidAmountsPerKg: true },
      }),
    ]);

    const amount = computeVerifiedPickupPayableAmount(
      items,
      (acceptedOffer?.bidAmountsPerKg as Record<string, number> | null) ?? null,
    );

    if (pickup.assignedCollectorId) {
      await addToStock(
        tx,
        pickup.assignedCollectorId,
        items.map((item) => ({ material: itemKey(item), kg: item.exactWeightKg ?? 0 })),
      );

      if (amount > 0) {
        if (cashReceived) {
          await tx.payment.upsert({
            where: { pickupId: pickupRequestId },
            create: {
              pickupId: pickupRequestId,
              customerId: pickup.requesterId,
              payerId: pickup.assignedCollectorId,
              amount,
              paymentMethod: PaymentMethod.COD,
              status: PaymentStatus.COMPLETED,
            },
            update: {
              amount,
              paymentMethod: PaymentMethod.COD,
              status: PaymentStatus.COMPLETED,
              cashDisputedAt: null,
            },
          });
        } else {
          await tx.payment.upsert({
            where: { pickupId: pickupRequestId },
            create: {
              pickupId: pickupRequestId,
              customerId: pickup.requesterId,
              payerId: pickup.assignedCollectorId,
              amount,
              paymentMethod: PaymentMethod.NOT_SELECTED,
              status: PaymentStatus.PENDING,
            },
            update: {},
          });
        }
      }
    }

    return { pickup, trackingEvent, amount };
  });

  if (!txResult) {
    return {
      ok: false,
      status: 409,
      code: "CONFLICT",
      message: "This pickup was already completed.",
    };
  }

  const { pickup, trackingEvent, amount } = txResult;
  const paidOffline = Boolean(cashReceived && amount > 0 && pickup.assignedCollectorId);

  if (paidOffline) {
    await processGreenPointsForPickup(pickupRequestId);
  }
  void invalidateAdminOverviewCache();

  try {
    emitToRoom(pickupRequestId, PICKUP_STATUS_EVENT, {
      pickupRequestId,
      status: pickup.status,
      createdAt: trackingEvent.createdAt,
      hasPayment: paidOffline,
      ...(paidOffline ? { paymentMethod: PaymentMethod.COD } : {}),
    });
  } catch (err) {
    logger.debug({ err, pickupRequestId }, "Skipped real-time broadcast for pickup completion");
  }

  await advanceRouteIfNeeded(pickupRequestId);

  if (pickup.assignedCollectorId) {
    const orderCode = formatOrderNumber(pickupRequestId);
    void createNotification({
      userId: pickup.assignedCollectorId,
      type: "PICKUP_STATUS_UPDATE",
      template: {
        kind: "PICKUP_COMPLETED_CONFIRMED",
        orderCode,
        amount,
        cashConfirmed: paidOffline,
      },
      relatedPickupRequestId: pickupRequestId,
    });
  }

  return {
    ok: true,
    pickup,
    trackingEvent,
    amount,
    hasPayment: paidOffline,
    ...(paidOffline ? { paymentMethod: PaymentMethod.COD } : {}),
  };
}
