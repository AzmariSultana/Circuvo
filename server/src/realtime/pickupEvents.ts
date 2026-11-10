import { GreenPointsTransactionType, PickupStatus, PaymentStatus, PaymentMethod, WasteCategory } from "@prisma/client";
import type { PickupRequest, PickupTrackingEvent } from "@prisma/client";
import { calculateSmartPickupAmount } from "../lib/paymentCalculator";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { createNotification } from "../lib/notifications";
import { authorizePickupAccess } from "../lib/pickupAccess";
import { calculateGreenPointsForPickup, calculateMembershipLevel, getMembershipBadge } from "../lib/rewards";
import { getIO, pickupRoomName, type Server, type Socket } from "./socket";
import { PICKUP_STATUS_EVENT, PICKUP_OFFER_CREATED_EVENT, JOB_ASSIGNED_EVENT } from "./events";
export { PICKUP_STATUS_EVENT, PICKUP_OFFER_CREATED_EVENT, JOB_ASSIGNED_EVENT };
import { advanceRouteIfNeeded } from "../lib/routeService";
import { addToStock } from "../lib/collectorStock";
import {
  joinPickupRoomSchema,
  locationUpdateSchema,
  statusUpdateSchema,
  submitWeightsSchema,
  acceptWeightsSchema,
  rejectWeightsSchema,
} from "../routes/pickups.schemas";

const PICKUP_JOIN_EVENT = "pickup:join";
const PICKUP_LOCATION_UPDATE_EVENT = "pickup:location-update";
const PICKUP_STATUS_UPDATE_EVENT = "pickup:status-update";
const PICKUP_SUBMIT_WEIGHTS_EVENT = "pickup:submit-weights";
const PICKUP_ACCEPT_WEIGHTS_EVENT = "pickup:accept-weights";
const PICKUP_REJECT_WEIGHTS_EVENT = "pickup:reject-weights";

const PICKUP_JOINED_EVENT = "pickup:joined";
const PICKUP_LOCATION_EVENT = "pickup:location";
const PICKUP_ERROR_EVENT = "pickup:error";

const TERMINAL_STATUSES: readonly PickupStatus[] = [PickupStatus.COMPLETED, PickupStatus.CANCELLED];

function emitEvent(emitter: unknown, event: string, payload: unknown): void {
  (emitter as { emit: (event: string, payload: unknown) => void }).emit(event, payload);
}

function extractPickupRequestId(payload: unknown): string | undefined {
  if (payload && typeof payload === "object" && "pickupRequestId" in payload) {
    const value = (payload as { pickupRequestId?: unknown }).pickupRequestId;
    return typeof value === "string" ? value : undefined;
  }
  return undefined;
}

function emitPickupError(
  socket: Socket,
  sourceEvent: string,
  pickupRequestId: string | undefined,
  code: string,
  message: string,
): void {
  emitEvent(socket, PICKUP_ERROR_EVENT, {
    event: sourceEvent,
    pickupRequestId,
    error: { code, message },
  });
}

function safeHandler(
  socket: Socket,
  eventName: string,
  handler: (socket: Socket, payload: unknown) => Promise<void>,
): (payload: unknown) => void {
  return (payload: unknown) => {
    handler(socket, payload).catch((err: unknown) => {
      logger.error(
        { err, event: eventName, userId: socket.data.user.id },
        "Unhandled error in pickup tracking socket handler",
      );
      emitPickupError(
        socket,
        eventName,
        extractPickupRequestId(payload),
        "INTERNAL_ERROR",
        "Something went wrong. Please try again.",
      );
    });
  };
}

async function handleJoin(socket: Socket, payload: unknown): Promise<void> {
  const parsed = joinPickupRoomSchema.safeParse(payload);
  if (!parsed.success) {
    emitPickupError(
      socket,
      PICKUP_JOIN_EVENT,
      extractPickupRequestId(payload),
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid input",
    );
    return;
  }
  const { pickupRequestId } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok) {
    emitPickupError(
      socket,
      PICKUP_JOIN_EVENT,
      pickupRequestId,
      access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
      access.reason === "not_found"
        ? "Pickup not found."
        : "You are not authorized to track this pickup.",
    );
    return;
  }

  await socket.join(pickupRoomName(pickupRequestId));
  emitEvent(socket, PICKUP_JOINED_EVENT, { pickupRequestId, status: access.pickup.status });
}

async function handleLocationUpdate(socket: Socket, payload: unknown): Promise<void> {
  const parsed = locationUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    emitPickupError(
      socket,
      PICKUP_LOCATION_UPDATE_EVENT,
      extractPickupRequestId(payload),
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid input",
    );
    return;
  }
  const { pickupRequestId, lat, lng } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok) {
    emitPickupError(
      socket,
      PICKUP_LOCATION_UPDATE_EVENT,
      pickupRequestId,
      access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
      access.reason === "not_found"
        ? "Pickup not found."
        : "You are not authorized to update location for this pickup.",
    );
    return;
  }
  if (access.role !== "collector" && access.role !== "both") {
    emitPickupError(
      socket,
      PICKUP_LOCATION_UPDATE_EVENT,
      pickupRequestId,
      "FORBIDDEN",
      "Only the assigned collector can push location updates.",
    );
    return;
  }

  const updatedAt = new Date();
  const result = await prisma.collectorProfile.updateMany({
    where: { userId: socket.data.user.id },
    data: {
      lastKnownLatitude: lat,
      lastKnownLongitude: lng,
      lastLocationUpdatedAt: updatedAt,
    },
  });
  if (result.count === 0) {
    logger.warn(
      { userId: socket.data.user.id, pickupRequestId },
      "Location update from a collector with no CollectorProfile row",
    );
    emitPickupError(
      socket,
      PICKUP_LOCATION_UPDATE_EVENT,
      pickupRequestId,
      "COLLECTOR_PROFILE_NOT_FOUND",
      "Your collector profile could not be found.",
    );
    return;
  }

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_LOCATION_EVENT, {
    pickupRequestId,
    lat,
    lng,
    updatedAt,
  });
}

async function handleStatusUpdate(socket: Socket, payload: unknown): Promise<void> {
  const parsed = statusUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      extractPickupRequestId(payload),
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid input",
    );
    return;
  }
  const { pickupRequestId, status } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
      access.reason === "not_found"
        ? "Pickup not found."
        : "You are not authorized to update status for this pickup.",
    );
    return;
  }
  if (access.role !== "collector" && access.role !== "both") {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      "FORBIDDEN",
      "Only the assigned collector can update pickup status.",
    );
    return;
  }
  if (TERMINAL_STATUSES.includes(access.pickup.status)) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      "VALIDATION_ERROR",
      `This pickup is already ${access.pickup.status.toLowerCase()} and its status cannot be changed further.`,
    );
    return;
  }

  // Enforce forward transitions only for standard status updates
  if (access.pickup.status === PickupStatus.VERIFYING_WEIGHTS) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      "VALIDATION_ERROR",
      "Cannot update status directly while verifying weights.",
    );
    return;
  }
  if (
    access.pickup.status === PickupStatus.ARRIVED &&
    status !== PickupStatus.ARRIVED &&
    status !== PickupStatus.EN_ROUTE
  ) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      "VALIDATION_ERROR",
      "Cannot change status from ARRIVED using this method.",
    );
    return;
  }

  // Any forward move out of ASSIGNED resolves a prior collector-initiated stop —
  // the household's Cancel/Report gate should drop once the collector is back on it.
  const transitioned = await prisma.$transaction(async (tx) => {
    // Only move from the status we just checked — a concurrent cancel/stop wins cleanly.
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: access.pickup.status },
      data: { status, stoppedAt: null },
    });
    if (count === 0) return null;
    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status } });
    return [pickup, tracking] as [PickupRequest, PickupTrackingEvent];
  });
  if (!transitioned) {
    emitPickupError(socket, PICKUP_STATUS_UPDATE_EVENT, pickupRequestId, "CONFLICT", "This pickup changed just now. Refresh and try again.");
    return;
  }
  const [updatedPickup, trackingEvent] = transitioned;

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
  });

  void createNotification({
    userId: updatedPickup.requesterId,
    type: "PICKUP_STATUS_UPDATE",
    title: "Pickup Status Updated",
    message: `Your pickup is now ${status.replace("_", " ")}.`,
    relatedPickupRequestId: pickupRequestId,
    emailPreference: "emailNotificationsEnabled",
  });
}


async function handleSubmitWeights(socket: Socket, payload: unknown): Promise<void> {
  const parsed = submitWeightsSchema.safeParse(payload);
  if (!parsed.success) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, extractPickupRequestId(payload), "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
    return;
  }
  const { pickupRequestId, weights } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok || (access.role !== "collector" && access.role !== "both")) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the assigned collector can submit weights.");
    return;
  }
  if (access.pickup.status !== PickupStatus.ARRIVED) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in ARRIVED status to submit weights.");
    return;
  }

  // Weights drive the payment and the household's Green Points, so only the
  // categories on this request are accepted, and every one must be weighed.
  const requestItems = await prisma.pickupRequestItem.findMany({ where: { pickupRequestId }, select: { category: true } });
  const expected = new Set<string>(requestItems.map((i) => i.category));
  const submitted = Object.keys(weights);
  if (submitted.some((c) => !expected.has(c)) || submitted.length !== expected.size) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Enter a weight for each requested waste category, and only those.");
    return;
  }

  const moved = await prisma.$transaction(async (tx) => {
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: PickupStatus.ARRIVED },
      data: { status: PickupStatus.VERIFYING_WEIGHTS },
    });
    if (count === 0) return null;
    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    for (const [category, exactWeightKg] of Object.entries(weights)) {
      await tx.pickupRequestItem.updateMany({
        where: { pickupRequestId, category: category as WasteCategory },
        data: { exactWeightKg },
      });
    }
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS } });
    return [pickup, tracking] as const;
  });
  if (!moved) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "CONFLICT", "Weights were already submitted.");
    return;
  }
  const [updatedPickup, trackingEvent] = moved;

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
  });

  void createNotification({
    userId: updatedPickup.requesterId,
    type: "PICKUP_STATUS_UPDATE",
    title: "Weights Submitted",
    message: `The collector has submitted the exact weights for your pickup. Please verify them.`,
    relatedPickupRequestId: pickupRequestId,
    emailPreference: "emailNotificationsEnabled",
  });
}

async function handleAcceptWeights(socket: Socket, payload: unknown): Promise<void> {
  const parsed = acceptWeightsSchema.safeParse(payload);
  if (!parsed.success) return;
  const { pickupRequestId } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok || (access.role !== "requester" && access.role !== "both")) {
    emitPickupError(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the requester can accept weights.");
    return;
  }
  if (access.pickup.status !== PickupStatus.VERIFYING_WEIGHTS) {
    emitPickupError(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in VERIFYING_WEIGHTS status.");
    return;
  }

  const items = await prisma.pickupRequestItem.findMany({ where: { pickupRequestId } });
  const { amount, customerId } = await calculateSmartPickupAmount(pickupRequestId);

  // One transaction: complete (exactly once), record stock, open the payment.
  // A double-click or second tab hits count === 0 and changes nothing.
  const completed = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS },
      data: { status: PickupStatus.COMPLETED, completedAt: now },
    });
    if (count === 0) return null;
    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: PickupStatus.COMPLETED } });

    if (pickup.assignedCollectorId) {
      await addToStock(tx, pickup.assignedCollectorId, items.map((i) => ({ category: i.category, kg: i.exactWeightKg ?? 0 })));
      if (amount > 0) {
        await tx.payment.upsert({
          where: { pickupId: pickupRequestId },
          create: { pickupId: pickupRequestId, customerId, payerId: pickup.assignedCollectorId, amount, paymentMethod: PaymentMethod.NOT_SELECTED, status: PaymentStatus.PENDING },
          update: {},
        });
      }
    }
    return [pickup, tracking] as const;
  });
  if (!completed) {
    emitPickupError(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, pickupRequestId, "CONFLICT", "This pickup was already completed.");
    return;
  }
  const [updatedPickup, trackingEvent] = completed;

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
  });

  await advanceRouteIfNeeded(pickupRequestId);

  if (updatedPickup.assignedCollectorId) {
    void createNotification({
      userId: updatedPickup.assignedCollectorId,
      type: "PICKUP_STATUS_UPDATE",
      title: "Pickup Completed",
      message: `The household has verified the weights. Please proceed to payment.`,
      relatedPickupRequestId: pickupRequestId,
      emailPreference: "emailNotificationsEnabled",
    });
  }
}

async function handleRejectWeights(socket: Socket, payload: unknown): Promise<void> {
  const parsed = rejectWeightsSchema.safeParse(payload);
  if (!parsed.success) return;
  const { pickupRequestId, reason } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok || (access.role !== "requester" && access.role !== "both")) {
    emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the requester can reject weights.");
    return;
  }
  if (access.pickup.status !== PickupStatus.VERIFYING_WEIGHTS) {
    emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "VALIDATION_ERROR", "Pickup must be in VERIFYING_WEIGHTS status.");
    return;
  }

  const rejected = await prisma.$transaction(async (tx) => {
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS },
      data: { status: PickupStatus.ARRIVED },
    });
    if (count === 0) return null;
    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: PickupStatus.ARRIVED } });
    return [pickup, tracking] as const;
  });
  if (!rejected) return;
  const [updatedPickup, trackingEvent] = rejected;

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
  });

  if (updatedPickup.assignedCollectorId) {
    void createNotification({
      userId: updatedPickup.assignedCollectorId,
      type: "PICKUP_STATUS_UPDATE",
      title: "Weights Rejected",
      message: reason
        ? `The household says the weights are wrong: "${reason}". Please weigh again in front of them.`
        : "The household has rejected the submitted weights. Please weigh again in front of them.",
      relatedPickupRequestId: pickupRequestId,
      emailPreference: "emailNotificationsEnabled",
    });

    // A disagreement must not loop forever: from the second rejection on, open
    // a complaint so admin can step in (once per pickup).
    const submissions = await prisma.pickupTrackingEvent.count({ where: { pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS } });
    if (submissions >= 2) {
      const already = await prisma.complaint.findFirst({ where: { pickupRequestId, complainantId: updatedPickup.requesterId, status: { in: ["OPEN", "IN_REVIEW"] } }, select: { id: true } });
      if (!already) {
        await prisma.complaint.create({
          data: {
            complainantId: updatedPickup.requesterId,
            againstUserId: updatedPickup.assignedCollectorId,
            pickupRequestId,
            description: `Weight dispute: the household rejected the weights ${submissions} times.${reason ? ` Latest reason: ${reason}` : ""}`,
            status: "OPEN",
          },
        });
        void createNotification({
          userId: updatedPickup.requesterId,
          type: "GENERIC",
          title: "We'll help with the weights",
          message: "We've told Circuvo support about the weight disagreement. They will contact you and the collector.",
          relatedPickupRequestId: pickupRequestId,
        });
      }
    }
  }
}

export function registerPickupTrackingHandlers(io: Server): void {
  io.on("connection", (socket) => {
    socket.on(PICKUP_JOIN_EVENT, safeHandler(socket, PICKUP_JOIN_EVENT, handleJoin));
    socket.on(
      PICKUP_LOCATION_UPDATE_EVENT,
      safeHandler(socket, PICKUP_LOCATION_UPDATE_EVENT, handleLocationUpdate),
    );
    socket.on(
      PICKUP_STATUS_UPDATE_EVENT,
      safeHandler(socket, PICKUP_STATUS_UPDATE_EVENT, handleStatusUpdate),
    );
    socket.on(PICKUP_SUBMIT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, handleSubmitWeights));
    socket.on(PICKUP_ACCEPT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_ACCEPT_WEIGHTS_EVENT, handleAcceptWeights));
    socket.on(PICKUP_REJECT_WEIGHTS_EVENT, safeHandler(socket, PICKUP_REJECT_WEIGHTS_EVENT, handleRejectWeights));
  });
}
