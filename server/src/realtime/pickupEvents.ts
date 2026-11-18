import { PickupStatus } from "@prisma/client";
import type { PickupRequest, PickupTrackingEvent } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { createNotification } from "../lib/notifications";
import { formatOrderNumber } from "../lib/orderCode";
import { formatZodError } from "../lib/validationError";
import type { ErrorParams } from "../lib/apiResponse";
import { authorizePickupAccess } from "../lib/pickupAccess";
import { completePickupWithWeights } from "../services/pickupCompletion.service";
import { getIO, pickupRoomName, type Server, type Socket } from "./socket";
import { PICKUP_STATUS_EVENT, PICKUP_OFFER_CREATED_EVENT, JOB_ASSIGNED_EVENT } from "./events";
export { PICKUP_STATUS_EVENT, PICKUP_OFFER_CREATED_EVENT, JOB_ASSIGNED_EVENT };
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { estimateTotalKg } from "../lib/weightEstimate";
import { env } from "../lib/env";
import { generateHandoverCode, validateScalePhotos } from "../lib/doorSafety";
import {
  canSubmitWeightsForRejectionCount,
  formatWeightDisputeComplaintDescription,
  MAX_WEIGHT_REJECTIONS,
  normalizeWeightRejectionReason,
  shouldEscalateWeightDispute,
} from "../lib/weightRejection";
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

type SocketAck = (response: Record<string, unknown>) => void;

function emitPickupError(
  socket: Socket,
  sourceEvent: string,
  pickupRequestId: string | undefined,
  code: string,
  message: string,
  ack?: SocketAck,
  params?: ErrorParams,
): void {
  const error = params && Object.keys(params).length > 0 ? { code, message, params } : { code, message };
  emitEvent(socket, PICKUP_ERROR_EVENT, {
    event: sourceEvent,
    pickupRequestId,
    error,
  });
  if (typeof ack === "function") {
    ack({ ok: false, error });
  }
}

function safeHandler(
  socket: Socket,
  eventName: string,
  handler: (socket: Socket, payload: unknown, ack?: SocketAck) => Promise<void>,
): (payload: unknown, ack?: SocketAck) => void {
  return (payload: unknown, ack?: SocketAck) => {
    handler(socket, payload, ack).catch((err: unknown) => {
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
        ack,
      );
    });
  };
}

async function handleJoin(socket: Socket, payload: unknown): Promise<void> {
  const parsed = joinPickupRoomSchema.safeParse(payload);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_JOIN_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      undefined,
      formatted.params,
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
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_LOCATION_UPDATE_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      undefined,
      formatted.params,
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
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      undefined,
      formatted.params,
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
      "INVALID_STATUS_TRANSITION",
      `This pickup is already ${access.pickup.status.toLowerCase()} and its status cannot be changed further.`,
      undefined,
      { status: access.pickup.status },
    );
    return;
  }

  // Enforce forward transitions only for standard status updates
  if (access.pickup.status === PickupStatus.VERIFYING_WEIGHTS) {
    emitPickupError(
      socket,
      PICKUP_STATUS_UPDATE_EVENT,
      pickupRequestId,
      "INVALID_STATUS_TRANSITION",
      "Cannot update status directly while verifying weights.",
      undefined,
      { status: access.pickup.status },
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
      "INVALID_STATUS_TRANSITION",
      "Cannot change status from ARRIVED using this method.",
      undefined,
      { status: access.pickup.status },
    );
    return;
  }

  // Any forward move out of ASSIGNED resolves a prior collector-initiated stop;
  // the household's Cancel/Report gate drops once the collector resumes.
  // Phone orders: the caller has no app to show a code, and already knows the collector from the call.
  const isPhoneOrder = !!access.pickup.placedByAdminId;
  const needsNewHandoverCode = status === PickupStatus.ARRIVED && !access.pickup.handoverCode && !isPhoneOrder;
  const autoVerifyArrival = status === PickupStatus.ARRIVED && isPhoneOrder && !access.pickup.handoverVerifiedAt;
  const generatedCode = needsNewHandoverCode ? generateHandoverCode() : null;

  const transitioned = await prisma.$transaction(async (tx) => {
    // Only move from the status we just checked: a concurrent cancel/stop wins cleanly.
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: access.pickup.status },
      data: {
        status,
        stoppedAt: null,
        ...(generatedCode
          ? {
              handoverCode: generatedCode,
              handoverVerifiedAt: null,
              handoverFailedAttempts: 0,
            }
          : {}),
        ...(autoVerifyArrival ? { handoverVerifiedAt: new Date() } : {}),
      },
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

  // Never include handoverCode in room broadcasts (collectors are in this room).
  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
    ...(updatedPickup.status === PickupStatus.ARRIVED && updatedPickup.handoverVerifiedAt ? { handoverVerified: true } : {}),
  });

  const orderCode = formatOrderNumber(pickupRequestId);
  if (updatedPickup.status === PickupStatus.ARRIVED && updatedPickup.handoverCode) {
    void createNotification({
      userId: updatedPickup.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: {
        kind: "PICKUP_STATUS_ARRIVED",
        orderCode,
        handoverCode: updatedPickup.handoverCode,
      },
      relatedPickupRequestId: pickupRequestId,
    });
  } else if (updatedPickup.status === PickupStatus.EN_ROUTE) {
    void createNotification({
      userId: updatedPickup.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "PICKUP_STATUS_EN_ROUTE", orderCode },
      relatedPickupRequestId: pickupRequestId,
    });
  }
}


async function handleSubmitWeights(socket: Socket, payload: unknown, ack?: SocketAck): Promise<void> {
  const parsed = submitWeightsSchema.safeParse(payload);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_SUBMIT_WEIGHTS_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      ack,
      formatted.params,
    );
    return;
  }
  const { pickupRequestId, weights, grades } = parsed.data;

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok || (access.role !== "collector" && access.role !== "both")) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the assigned collector can submit weights.", ack);
    return;
  }
  if (access.pickup.status !== PickupStatus.ARRIVED) {
    emitPickupError(
      socket,
      PICKUP_SUBMIT_WEIGHTS_EVENT,
      pickupRequestId,
      "INVALID_STATUS_TRANSITION",
      "Pickup must be in ARRIVED status to submit weights.",
      ack,
      { status: access.pickup.status },
    );
    return;
  }
  if (!access.pickup.handoverVerifiedAt) {
    emitPickupError(
      socket,
      PICKUP_SUBMIT_WEIGHTS_EVENT,
      pickupRequestId,
      "HANDOVER_CODE_REQUIRED",
      "Verify the household's 4-digit handover code before weighing.",
      ack,
    );
    return;
  }

  // Weights drive the payment and the household's Green Points, so only the
  // categories on this request are accepted, and every one must be weighed.
  const requestItems = await prisma.pickupRequestItem.findMany({ where: { pickupRequestId }, select: { materialKey: true } });
  const expected = new Set<string>(requestItems.map((i) => i.materialKey));
  const submitted = Object.keys(weights);
  if (submitted.some((c) => !expected.has(c)) || submitted.length !== expected.size) {
    emitPickupError(
      socket,
      PICKUP_SUBMIT_WEIGHTS_EVENT,
      pickupRequestId,
      "INVALID_WEIGHT_CATEGORIES",
      "Enter a weight for each requested waste category, and only those.",
      ack,
    );
    return;
  }

  const photoCheck = validateScalePhotos({
    expectedCategories: Array.from(expected),
    scalePhotos: parsed.data.scalePhotos,
    cloudinaryCloudName: env.CLOUDINARY_CLOUD_NAME,
  });
  if (!photoCheck.ok) {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, photoCheck.code, photoCheck.message, ack);
    return;
  }

  const totalExactKg = Math.round(Object.values(weights).reduce((sum, w) => sum + (w ?? 0), 0) * 1000) / 1000;
  const now = new Date();

  const moved = await prisma.$transaction(async (tx) => {
    const existingWeightRecord = await tx.weightRecord.findUnique({
      where: { pickupRequestId },
      select: { rejectionCount: true },
    });
    const rejectionCount = existingWeightRecord?.rejectionCount ?? 0;
    if (!canSubmitWeightsForRejectionCount(rejectionCount)) {
      return { kind: "max_attempts" as const };
    }

    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: PickupStatus.ARRIVED, handoverVerifiedAt: { not: null } },
      data: { status: PickupStatus.VERIFYING_WEIGHTS },
    });
    if (count === 0) return { kind: "conflict" as const };

    const pickup = await tx.pickupRequest.findUniqueOrThrow({ where: { id: pickupRequestId } });
    for (const [materialKey, exactWeightKg] of Object.entries(weights)) {
      await tx.pickupRequestItem.updateMany({
        where: { pickupRequestId, materialKey },
        data: { exactWeightKg, ...(grades?.[materialKey] ? { grade: grades[materialKey] } : {}) },
      });
    }
    await tx.weightRecord.upsert({
      where: { pickupRequestId },
      update: {
        exactWeightKg: totalExactKg,
        scalePhotoUrls: photoCheck.sanitized,
        loggedAt: now,
        loggedByCollectorId: socket.data.user.id,
      },
      create: {
        pickupRequestId,
        estimatedMinKg: totalExactKg,
        estimatedMaxKg: totalExactKg,
        exactWeightKg: totalExactKg,
        scalePhotoUrls: photoCheck.sanitized,
        loggedAt: now,
        loggedByCollectorId: socket.data.user.id,
      },
    });
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS } });
    return { kind: "ok" as const, pickup, tracking, rejectionCount };
  });

  if (moved.kind === "max_attempts") {
    emitPickupError(
      socket,
      PICKUP_SUBMIT_WEIGHTS_EVENT,
      pickupRequestId,
      "MAX_WEIGHT_ATTEMPTS",
      `Weight entry is paused after ${MAX_WEIGHT_REJECTIONS} disagreements. Please stop the pickup or wait for Circuvo support.`,
      ack,
      { max: MAX_WEIGHT_REJECTIONS },
    );
    return;
  }
  if (moved.kind === "conflict") {
    emitPickupError(socket, PICKUP_SUBMIT_WEIGHTS_EVENT, pickupRequestId, "CONFLICT", "Weights were already submitted.", ack);
    return;
  }

  const { pickup: updatedPickup, tracking: trackingEvent } = moved;

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
  });

  if (typeof ack === "function") {
    ack({ ok: true, status: updatedPickup.status });
  }

  const submitOrderCode = formatOrderNumber(pickupRequestId);
  void createNotification({
    userId: updatedPickup.requesterId,
    type: "PICKUP_STATUS_UPDATE",
    template: { kind: "WEIGHTS_SUBMITTED", orderCode: submitOrderCode },
    relatedPickupRequestId: pickupRequestId,
    // Re-weigh attempts happen face-to-face at the door; skip extra emails after the first attempt.
  });
}

async function handleAcceptWeights(socket: Socket, payload: unknown, ack?: SocketAck): Promise<void> {
  const parsed = acceptWeightsSchema.safeParse(payload);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_ACCEPT_WEIGHTS_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      ack,
      formatted.params,
    );
    return;
  }

  const result = await completePickupWithWeights({
    pickupRequestId: parsed.data.pickupRequestId,
    requesterId: socket.data.user.id,
    cashReceived: false,
  });

  if (!result.ok) {
    emitPickupError(
      socket,
      PICKUP_ACCEPT_WEIGHTS_EVENT,
      parsed.data.pickupRequestId,
      result.code,
      result.message,
      ack,
      result.params,
    );
    return;
  }

  if (typeof ack === "function") {
    ack({ ok: true, status: result.pickup.status });
  }
}

async function handleRejectWeights(socket: Socket, payload: unknown, ack?: SocketAck): Promise<void> {
  const parsed = rejectWeightsSchema.safeParse(payload);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    emitPickupError(
      socket,
      PICKUP_REJECT_WEIGHTS_EVENT,
      extractPickupRequestId(payload),
      formatted.code,
      formatted.message,
      ack,
      formatted.params,
    );
    return;
  }
  const { pickupRequestId } = parsed.data;
  const normalizedReason = normalizeWeightRejectionReason(parsed.data.reason);

  const access = await authorizePickupAccess(socket.data.user.id, pickupRequestId);
  if (!access.ok || (access.role !== "requester" && access.role !== "both")) {
    emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "FORBIDDEN", "Only the requester can reject weights.", ack);
    return;
  }
  if (access.pickup.status !== PickupStatus.VERIFYING_WEIGHTS) {
    emitPickupError(
      socket,
      PICKUP_REJECT_WEIGHTS_EVENT,
      pickupRequestId,
      "INVALID_STATUS_TRANSITION",
      "Pickup must be in VERIFYING_WEIGHTS status.",
      ack,
      { status: access.pickup.status },
    );
    return;
  }

  // Postgres holds the row lock on PickupRequest from the conditional UPDATE until commit,
  // serializing concurrent rejections so rejectionCount and complaint creation stay atomic.
  const rejected = await prisma.$transaction(async (tx) => {
    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupRequestId, status: PickupStatus.VERIFYING_WEIGHTS },
      data: { status: PickupStatus.ARRIVED },
    });
    if (count === 0) return null;

    const now = new Date();
    const pickup = await tx.pickupRequest.findUniqueOrThrow({
      where: { id: pickupRequestId },
      include: { items: { select: { category: true, materialKey: true, exactWeightKg: true, quantity: true, quantityUnit: true } } },
    });
    const tracking = await tx.pickupTrackingEvent.create({ data: { pickupRequestId, status: PickupStatus.ARRIVED } });

    const { minKg, maxKg } = estimateTotalKg(pickup.items);
    const weightRecord = await tx.weightRecord.upsert({
      where: { pickupRequestId },
      update: {
        rejectionCount: { increment: 1 },
        lastRejectionReason: normalizedReason,
        lastRejectedAt: now,
      },
      create: {
        pickupRequestId,
        estimatedMinKg: minKg,
        estimatedMaxKg: maxKg,
        rejectionCount: 1,
        lastRejectionReason: normalizedReason,
        lastRejectedAt: now,
      },
    });

    let escalatedNow = false;
    if (pickup.assignedCollectorId && shouldEscalateWeightDispute(weightRecord.rejectionCount)) {
      const existingOpenComplaint = await tx.complaint.findFirst({
        where: {
          pickupRequestId,
          complainantId: pickup.requesterId,
          status: { in: ["OPEN", "IN_REVIEW"] },
        },
        select: { id: true },
      });
      if (!existingOpenComplaint) {
        await tx.complaint.create({
          data: {
            complainantId: pickup.requesterId,
            againstUserId: pickup.assignedCollectorId,
            pickupRequestId,
            description: formatWeightDisputeComplaintDescription({
              rejectionCount: weightRecord.rejectionCount,
              reason: normalizedReason,
              weights: pickup.items.map((item) => ({
                category: item.category,
                exactWeightKg: item.exactWeightKg,
              })),
            }),
            status: "OPEN",
          },
        });
        escalatedNow = true;
      }
    }

    return { pickup, tracking, weightRecord, escalatedNow };
  });

  if (!rejected) {
    emitPickupError(socket, PICKUP_REJECT_WEIGHTS_EVENT, pickupRequestId, "CONFLICT", "Weights were already reviewed.", ack);
    return;
  }

  const { pickup: updatedPickup, tracking: trackingEvent, weightRecord, escalatedNow } = rejected;
  const escalated = shouldEscalateWeightDispute(weightRecord.rejectionCount);

  emitEvent(getIO().to(pickupRoomName(pickupRequestId)), PICKUP_STATUS_EVENT, {
    pickupRequestId,
    status: updatedPickup.status,
    createdAt: trackingEvent.createdAt,
    weightRejectionCount: weightRecord.rejectionCount,
    lastWeightRejectionReason: weightRecord.lastRejectionReason,
    weightDisputeEscalated: escalated,
  });

  if (typeof ack === "function") {
    ack({
      ok: true,
      status: updatedPickup.status,
      weightRejectionCount: weightRecord.rejectionCount,
      lastWeightRejectionReason: weightRecord.lastRejectionReason,
      escalated: escalatedNow,
      weightDisputeEscalated: escalated,
    });
  }

  const rejectOrderCode = formatOrderNumber(pickupRequestId);
  if (updatedPickup.assignedCollectorId) {
    void createNotification({
      userId: updatedPickup.assignedCollectorId,
      type: "PICKUP_STATUS_UPDATE",
      template: {
        kind: "WEIGHT_DISPUTE_COLLECTOR",
        orderCode: rejectOrderCode,
        count: weightRecord.rejectionCount,
        reason: normalizedReason,
        escalated,
      },
      relatedPickupRequestId: pickupRequestId,
      // Email only on the first rejection; subsequent rejections show live and in-app without email bursts.
    });
  }

  if (escalatedNow) {
    void invalidateAdminOverviewCache();
    void createNotification({
      userId: updatedPickup.requesterId,
      type: "GENERIC",
      template: { kind: "WEIGHT_REVIEW_OPENED", orderCode: rejectOrderCode },
      relatedPickupRequestId: pickupRequestId,
    });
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
