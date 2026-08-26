import { PickupStatus, RoutePlanStatus, RouteStopStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { emitToRoom } from "../realtime/emitToRoom";
import { PICKUP_STATUS_EVENT } from "../realtime/events";
import { type RouteStopCandidate } from "./routeOptimization";
import { optimizeRouteAsync } from "./routeOptimizationAsync";
import { getRoutingMatrix } from "./osrmClient";
import { distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM, type LatLng } from "./geoDistance";
import { getVehicleCapacityKg, getPickupEstimatedMaxWeight } from "./vehicleCapacity";
import { startOfTomorrowInDhaka } from "./dhakaTime";

const ROUTE_CANDIDATE_LIMIT = 30;
const NEARBY_OPEN_PICKUP_LIMIT = 5;

async function resolveCollectorOrigin(collectorId: string): Promise<LatLng | null> {
  const profile = await prisma.collectorProfile.findUnique({ where: { userId: collectorId } });
  if (!profile) return null;
  if (profile.lastKnownLatitude !== null && profile.lastKnownLongitude !== null) {
    return { lat: profile.lastKnownLatitude, lng: profile.lastKnownLongitude };
  }
  if (profile.serviceAreaLatitude !== null && profile.serviceAreaLongitude !== null) {
    return { lat: profile.serviceAreaLatitude, lng: profile.serviceAreaLongitude };
  }
  return null;
}

async function getNearbyOpenPickupIds(
  collectorId: string,
  origin: LatLng,
  excludePickupIds: string[],
): Promise<string[]> {
  const collectorProfile = await prisma.collectorProfile.findUnique({ where: { userId: collectorId } });
  if (!collectorProfile || collectorProfile.verificationStatus !== "APPROVED") return [];

  const openPickups = await prisma.pickupRequest.findMany({
    where: {
      status: PickupStatus.PENDING,
      id: { notIn: excludePickupIds },
      latitude: { not: null },
      longitude: { not: null },
      OR: [{ isExclusiveToPreferred: { not: true } }, { preferredCollectorId: collectorId }],
    },
    select: { id: true, latitude: true, longitude: true },
    take: 100,
  });

  const radiusKm =
    collectorProfile.serviceAreaRadiusKm !== null
      ? Math.min(collectorProfile.serviceAreaRadiusKm, MAX_COLLECTOR_MATCH_DISTANCE_KM)
      : MAX_COLLECTOR_MATCH_DISTANCE_KM;

  return openPickups
    .map((p) => ({ id: p.id, distance: distanceKm(origin, { lat: p.latitude as number, lng: p.longitude as number }) }))
    .filter((p) => p.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, NEARBY_OPEN_PICKUP_LIMIT)
    .map((p) => p.id);
}

/** Re-broadcasts live queue position/ETA (not a new Notification row) to every not-yet-visited stop on a route. */
async function broadcastQueuePositions(routePlanId: string): Promise<void> {
  const queuedStops = await prisma.routeStop.findMany({
    where: { routePlanId, status: RouteStopStatus.QUEUED },
    orderBy: { sequence: "asc" },
    include: { pickupRequest: { select: { status: true, updatedAt: true } } },
  });

  const stopsRemaining = queuedStops.length;
  queuedStops.forEach((stop, index) => {
    try {
      emitToRoom(stop.pickupRequestId, PICKUP_STATUS_EVENT, {
        pickupRequestId: stop.pickupRequestId,
        status: stop.pickupRequest.status,
        createdAt: stop.pickupRequest.updatedAt,
        routePlanId,
        queuePosition: index + 1,
        stopsRemaining,
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId: stop.pickupRequestId }, "Skipped real-time broadcast for route queue update");
    }
  });
}

export interface SuggestedStop {
  pickupRequestId: string;
  sequence: number;
  distanceFromPrevKm: number;
  etaMinutes: number;
}

export type SuggestedRouteResult =
  | { ok: true; origin: LatLng; stops: SuggestedStop[]; nearbyOpenPickupIds: string[]; upcomingPickupIds: string[] }
  | { ok: false; reason: "no_origin" };

/** Stateless — computed fresh every call, nothing persisted. */
export async function getSuggestedRoute(collectorId: string): Promise<SuggestedRouteResult> {
  const origin = await resolveCollectorOrigin(collectorId);
  if (!origin) return { ok: false, reason: "no_origin" };

  const alreadyRouted = await prisma.routeStop.findMany({
    where: { routePlan: { collectorId, status: RoutePlanStatus.ACTIVE } },
    select: { pickupRequestId: true },
  });
  const excludeIds = alreadyRouted.map((s) => s.pickupRequestId);
  const tomorrowInDhaka = startOfTomorrowInDhaka();

  const assignedPickups = await prisma.pickupRequest.findMany({
    where: {
      assignedCollectorId: collectorId,
      status: PickupStatus.ASSIGNED,
      id: { notIn: excludeIds },
      latitude: { not: null },
      longitude: { not: null },
      // A pickup scheduled for a future day isn't due yet — don't let it into
      // today's route just because the collector already holds the job.
      pickupDate: { lt: tomorrowInDhaka },
    },
    take: ROUTE_CANDIDATE_LIMIT,
  });

  // Held out of today's route (not due yet), but still worth surfacing to the
  // collector so an assigned job never just disappears from their view.
  const upcomingPickups = await prisma.pickupRequest.findMany({
    where: {
      assignedCollectorId: collectorId,
      status: PickupStatus.ASSIGNED,
      id: { notIn: excludeIds },
      pickupDate: { gte: tomorrowInDhaka },
    },
    orderBy: { pickupDate: "asc" },
    take: ROUTE_CANDIDATE_LIMIT,
  });

  const candidates: RouteStopCandidate[] = assignedPickups.map((p) => ({
    pickupRequestId: p.id,
    lat: p.latitude as number,
    lng: p.longitude as number,
    pickupDate: p.pickupDate,
  }));

  const matrix = await getRoutingMatrix(origin, candidates.map(c => ({ lat: c.lat, lng: c.lng })));
  const stops: SuggestedStop[] = await optimizeRouteAsync(candidates, matrix);

  const nearbyOpenPickupIds = await getNearbyOpenPickupIds(
    collectorId,
    origin,
    [...excludeIds, ...stops.map((s) => s.pickupRequestId)],
  );

  return { ok: true, origin, stops, nearbyOpenPickupIds, upcomingPickupIds: upcomingPickups.map((p) => p.id) };
}

export type StartRouteResult =
  | { ok: true; routePlanId: string; firstPickupRequestId: string | null }
  | { ok: false; reason: "no_origin" | "already_active" | "no_valid_stops" | "capacity_exceeded" };

/** Re-validates and re-optimizes server-side — never trusts client-submitted order. */
export async function startRoute(collectorId: string, pickupRequestIds: string[]): Promise<StartRouteResult> {
  const profile = await prisma.collectorProfile.findUnique({
    where: { userId: collectorId },
  });
  if (!profile) return { ok: false, reason: "no_origin" };

  let origin: LatLng | null = null;
  if (profile.lastKnownLatitude !== null && profile.lastKnownLongitude !== null) {
    origin = { lat: profile.lastKnownLatitude, lng: profile.lastKnownLongitude };
  } else if (profile.serviceAreaLatitude !== null && profile.serviceAreaLongitude !== null) {
    origin = { lat: profile.serviceAreaLatitude, lng: profile.serviceAreaLongitude };
  }
  if (!origin) return { ok: false, reason: "no_origin" };

  const existingActive = await prisma.routePlan.findFirst({
    where: { collectorId, status: RoutePlanStatus.ACTIVE },
    select: { id: true },
  });
  if (existingActive) return { ok: false, reason: "already_active" };

  const pickups = await prisma.pickupRequest.findMany({
    where: {
      id: { in: pickupRequestIds },
      assignedCollectorId: collectorId,
      status: PickupStatus.ASSIGNED,
      latitude: { not: null },
      longitude: { not: null },
      // Re-validated server-side: a future-dated pickup can't be smuggled into
      // today's route even if the client submits its id directly.
      pickupDate: { lt: startOfTomorrowInDhaka() },
    },
    include: { items: true },
  });
  if (pickups.length === 0) return { ok: false, reason: "no_valid_stops" };

  const maxCapacity = getVehicleCapacityKg(profile.vehicleType);
  const totalEstimatedWeight = pickups.reduce((acc, p) => acc + getPickupEstimatedMaxWeight(p.items), 0);
  if (totalEstimatedWeight > maxCapacity) {
    return { ok: false, reason: "capacity_exceeded" };
  }

  const candidates: RouteStopCandidate[] = pickups.map((p) => ({
    pickupRequestId: p.id,
    lat: p.latitude as number,
    lng: p.longitude as number,
    pickupDate: p.pickupDate,
  }));
  const matrix = await getRoutingMatrix(origin, candidates.map((c) => ({ lat: c.lat, lng: c.lng })));
  const ordered = await optimizeRouteAsync(candidates, matrix);
  const requesterById = new Map(pickups.map((p) => [p.id, p.requesterId]));

  const { routePlanId, firstPickupRequestId } = await prisma.$transaction(async (tx) => {
    const routePlan = await tx.routePlan.create({
      data: {
        collectorId,
        status: RoutePlanStatus.ACTIVE,
        originLatitude: origin.lat,
        originLongitude: origin.lng,
        stops: { create: ordered.map((s) => ({ pickupRequestId: s.pickupRequestId, sequence: s.sequence })) },
      },
    });

    const first = ordered[0];
    let firstPickupRequestId: string | null = null;
    if (first) {
      const claimed = await tx.pickupRequest.updateMany({
        where: { id: first.pickupRequestId, status: PickupStatus.ASSIGNED },
        data: { status: PickupStatus.EN_ROUTE, stoppedAt: null },
      });
      if (claimed.count > 0) {
        await tx.pickupTrackingEvent.create({
          data: { pickupRequestId: first.pickupRequestId, status: PickupStatus.EN_ROUTE },
        });
        firstPickupRequestId = first.pickupRequestId;
      }
    }

    return { routePlanId: routePlan.id, firstPickupRequestId };
  });

  const stopsRemaining = ordered.length;
  ordered.forEach((stop, index) => {
    const requesterId = requesterById.get(stop.pickupRequestId);
    if (!requesterId) return;
    if (stop.pickupRequestId === firstPickupRequestId) {
      void createNotification({
        userId: requesterId,
        type: "PICKUP_STATUS_UPDATE",
        title: "Collector On The Way",
        message: "Your collector has started their route and is on the way to you.",
        relatedPickupRequestId: stop.pickupRequestId,
        emailPreference: "emailNotificationsEnabled",
      });
    } else {
      void createNotification({
        userId: requesterId,
        type: "ROUTE_UPDATE",
        title: "You're On Your Collector's Route",
        message: `Your collector started their route today. You're stop ${index + 1} of ${stopsRemaining}.`,
        relatedPickupRequestId: stop.pickupRequestId,
        emailPreference: "emailNotificationsEnabled",
      });
    }
  });

  await broadcastQueuePositions(routePlanId);

  return { ok: true, routePlanId, firstPickupRequestId };
}

/** Promotes the next QUEUED stop to EN_ROUTE, or completes the plan if none remain. */
async function promoteNextQueuedStopOrComplete(routePlanId: string): Promise<void> {
  const nextStop = await prisma.routeStop.findFirst({
    where: { routePlanId, status: RouteStopStatus.QUEUED },
    orderBy: { sequence: "asc" },
  });

  if (!nextStop) {
    await prisma.routePlan.update({
      where: { id: routePlanId },
      data: { status: RoutePlanStatus.COMPLETED, completedAt: new Date() },
    });
    return;
  }

  const claimed = await prisma.pickupRequest.updateMany({
    where: { id: nextStop.pickupRequestId, status: PickupStatus.ASSIGNED },
    data: { status: PickupStatus.EN_ROUTE, stoppedAt: null },
  });

  if (claimed.count > 0) {
    const updatedPickup = await prisma.pickupRequest.findUniqueOrThrow({
      where: { id: nextStop.pickupRequestId },
    });
    await prisma.pickupTrackingEvent.create({
      data: { pickupRequestId: nextStop.pickupRequestId, status: PickupStatus.EN_ROUTE },
    });

    try {
      emitToRoom(nextStop.pickupRequestId, PICKUP_STATUS_EVENT, {
        pickupRequestId: nextStop.pickupRequestId,
        status: PickupStatus.EN_ROUTE,
        createdAt: updatedPickup.updatedAt,
        routePlanId,
      });
    } catch (err) {
      logger.debug({ err, pickupRequestId: nextStop.pickupRequestId }, "Skipped real-time broadcast for route advance");
    }

    void createNotification({
      userId: updatedPickup.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      title: "Collector On The Way",
      message: "Your collector has started their route and is on the way to you.",
      relatedPickupRequestId: nextStop.pickupRequestId,
      emailPreference: "emailNotificationsEnabled",
    });
  }
}

/**
 * Idempotent — no-ops unless `pickupRequestId` is the current stop on an active route.
 * Called both when a route stop's pickup completes naturally and after a skip.
 */
export async function advanceRouteIfNeeded(pickupRequestId: string): Promise<void> {
  const stop = await prisma.routeStop.findFirst({
    where: {
      pickupRequestId,
      status: RouteStopStatus.QUEUED,
      routePlan: { status: RoutePlanStatus.ACTIVE },
    },
  });
  if (!stop) return;

  await prisma.routeStop.update({
    where: { id: stop.id },
    data: { status: RouteStopStatus.VISITED, visitedAt: new Date() },
  });

  await promoteNextQueuedStopOrComplete(stop.routePlanId);

  await broadcastQueuePositions(stop.routePlanId);
}

/**
 * Idempotent — no-ops unless `pickupRequestId` is a QUEUED stop on an active route.
 * Called whenever a pickup leaves the route without completing it — a household
 * cancelling a mid-route/expired pickup, or a collector stopping one they can't
 * finish — so the route drops that stop rather than get stuck waiting on it forever.
 */
export async function removePickupFromActiveRoute(pickupRequestId: string): Promise<void> {
  const stop = await prisma.routeStop.findFirst({
    where: {
      pickupRequestId,
      status: RouteStopStatus.QUEUED,
      routePlan: { status: RoutePlanStatus.ACTIVE },
    },
  });
  if (!stop) return;

  await prisma.routeStop.update({
    where: { id: stop.id },
    data: { status: RouteStopStatus.SKIPPED, skippedAt: new Date() },
  });

  await promoteNextQueuedStopOrComplete(stop.routePlanId);

  await broadcastQueuePositions(stop.routePlanId);
}

/** Fire-and-forget from the offer-accept flow — failure here never affects the core assignment. */
export async function attachPickupToActiveRouteIfAny(collectorId: string, pickupRequestId: string): Promise<void> {
  const routePlan = await prisma.routePlan.findFirst({
    where: { collectorId, status: RoutePlanStatus.ACTIVE },
  });
  if (!routePlan) return;

  const pickup = await prisma.pickupRequest.findUnique({ where: { id: pickupRequestId } });
  if (!pickup || pickup.latitude === null || pickup.longitude === null) return;

  const queuedStops = await prisma.routeStop.findMany({
    where: { routePlanId: routePlan.id, status: RouteStopStatus.QUEUED },
    include: { pickupRequest: true },
    orderBy: { sequence: "asc" },
  });

  const currentStop = queuedStops.find((s) => s.pickupRequest.status === PickupStatus.EN_ROUTE);
  const origin: LatLng =
    currentStop && currentStop.pickupRequest.latitude !== null && currentStop.pickupRequest.longitude !== null
      ? { lat: currentStop.pickupRequest.latitude, lng: currentStop.pickupRequest.longitude }
      : { lat: routePlan.originLatitude, lng: routePlan.originLongitude };

  const remainingToReorder = queuedStops.filter((s) => s.id !== currentStop?.id);
  const candidates: RouteStopCandidate[] = [
    ...remainingToReorder.map((s) => ({
      pickupRequestId: s.pickupRequestId,
      lat: s.pickupRequest.latitude as number,
      lng: s.pickupRequest.longitude as number,
      pickupDate: s.pickupRequest.pickupDate,
    })),
    {
      pickupRequestId: pickup.id,
      lat: pickup.latitude,
      lng: pickup.longitude,
      pickupDate: pickup.pickupDate,
    },
  ];

  const matrix = await getRoutingMatrix(origin, candidates.map(c => ({ lat: c.lat, lng: c.lng })));
  const reordered = await optimizeRouteAsync(candidates, matrix);
  const sequenceOffset = currentStop ? currentStop.sequence : 0;

  await prisma.$transaction(
    reordered.map((s, index) =>
      prisma.routeStop.upsert({
        where: { routePlanId_pickupRequestId: { routePlanId: routePlan.id, pickupRequestId: s.pickupRequestId } },
        update: { sequence: sequenceOffset + index + 1 },
        create: { routePlanId: routePlan.id, pickupRequestId: s.pickupRequestId, sequence: sequenceOffset + index + 1 },
      }),
    ),
  );

  void createNotification({
    userId: pickup.requesterId,
    type: "ROUTE_UPDATE",
    title: "Added To Collector's Route",
    message: "You've been added to your collector's route today.",
    relatedPickupRequestId: pickup.id,
    emailPreference: "emailNotificationsEnabled",
  });

  await broadcastQueuePositions(routePlan.id);
}

export type SkipStopResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "not_skippable" };

/** Only valid on a QUEUED, not-yet-in-flight stop — the underlying pickup stays ASSIGNED. */
export async function skipStop(
  collectorId: string,
  routePlanId: string,
  pickupRequestId: string,
): Promise<SkipStopResult> {
  const routePlan = await prisma.routePlan.findUnique({ where: { id: routePlanId } });
  if (!routePlan || routePlan.collectorId !== collectorId || routePlan.status !== RoutePlanStatus.ACTIVE) {
    return { ok: false, reason: "not_found" };
  }

  const stop = await prisma.routeStop.findUnique({
    where: { routePlanId_pickupRequestId: { routePlanId, pickupRequestId } },
    include: { pickupRequest: { select: { status: true } } },
  });
  if (!stop) return { ok: false, reason: "not_found" };
  if (stop.status !== RouteStopStatus.QUEUED || stop.pickupRequest.status === PickupStatus.EN_ROUTE) {
    return { ok: false, reason: "not_skippable" };
  }

  await prisma.routeStop.update({
    where: { id: stop.id },
    data: { status: RouteStopStatus.SKIPPED, skippedAt: new Date() },
  });

  const remainingQueued = await prisma.routeStop.count({
    where: { routePlanId, status: RouteStopStatus.QUEUED },
  });
  if (remainingQueued === 0) {
    await prisma.routePlan.update({
      where: { id: routePlanId },
      data: { status: RoutePlanStatus.COMPLETED, completedAt: new Date() },
    });
  }

  await broadcastQueuePositions(routePlanId);
  return { ok: true };
}

export async function getActiveRoute(collectorId: string) {
  return prisma.routePlan.findFirst({
    where: { collectorId, status: RoutePlanStatus.ACTIVE },
    include: { stops: { orderBy: { sequence: "asc" } } },
  });
}