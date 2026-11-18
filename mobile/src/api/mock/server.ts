import type { RequestOptions } from "../client";
import { ApiError } from "../errors";
import type { PickupDetail, PickupStatus, PickupSummary } from "../pickups";
import type { AuthUser } from "../types";
import type { UserProfile } from "../users";

import { distanceKm } from "@/lib/geo";

import * as db from "./fixtures";

/**
 * In-memory stand-in for the Express API, enabled with EXPO_PUBLIC_MOCK_API=1.
 * Covers exactly the endpoints the app calls, with the same envelopes and the
 * same status rules, so screens can be exercised without a database.
 * Sign in as household@demo.test or collector@demo.test with any password.
 */

type Handler = (ctx: { params: Record<string, string>; query: RequestOptions["query"]; body: unknown }) => unknown;

let sessionUserId: string | null = null;
const listeners = new Set<(event: string, payload: unknown) => void>();

/** Lets the mock socket relay server-side events (status changes) to the app. */
export function onMockEvent(listener: (event: string, payload: unknown) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function broadcast(event: string, payload: unknown) {
  listeners.forEach((listener) => listener(event, payload));
}

function currentUser(): AuthUser {
  const user = sessionUserId ? db.users[sessionUserId] : null;
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

function findPickup(id: string): PickupSummary {
  const pickup = db.pickups.find((p) => p.id === id);
  if (!pickup) throw new ApiError(404, "NOT_FOUND", "Pickup not found.");
  return pickup;
}

function page<T>(all: T[], query: RequestOptions["query"]) {
  const limit = Number(query?.limit ?? 20);
  const start = query?.cursor ? Number(query.cursor) : 0;
  const items = all.slice(start, start + limit);
  return { items, nextCursor: start + limit < all.length ? String(start + limit) : null };
}

function byDateDesc(a: { pickupDate: string }, b: { pickupDate: string }) {
  return b.pickupDate.localeCompare(a.pickupDate);
}

/** Applies a status change and fans it out the way realtime/pickupEvents.ts does. */
export function setPickupStatus(pickupId: string, status: PickupStatus) {
  const pickup = findPickup(pickupId);
  pickup.status = status;
  pickup.updatedAt = new Date().toISOString();
  broadcast("pickup:status", { pickupRequestId: pickupId, status, createdAt: pickup.updatedAt });
}

const routes: [string, string, Handler][] = [
  ["POST", "/auth/login", ({ body }) => {
    const { identifier } = body as { identifier: string };
    const user = Object.values(db.users).find((u) => u.email === identifier || u.phone === identifier);
    if (!user) throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
    sessionUserId = user.id;
    return { user };
  }],
  ["POST", "/auth/register", () => {
    throw new ApiError(400, "MOCK_MODE", "Sign-up is disabled in mock mode. Use household@demo.test or collector@demo.test.");
  }],
  ["GET", "/auth/me", () => ({ user: currentUser() })],
  ["POST", "/auth/refresh", () => {
    currentUser();
    return { success: true };
  }],
  ["POST", "/auth/logout", () => {
    sessionUserId = null;
    return { success: true };
  }],
  ["POST", "/auth/forgot-password", () => ({ success: true })],
  ["POST", "/auth/reset-password", () => ({ success: true })],

  ["GET", "/users/me", () => ({ user: db.profiles[currentUser().id] })],
  ["PATCH", "/users/me", ({ body }) => {
    const user = currentUser();
    const changes = body as Partial<UserProfile>;
    db.profiles[user.id] = { ...db.profiles[user.id], ...changes };
    const emailChanged = changes.email !== undefined && changes.email !== user.email;
    db.users[user.id] = {
      ...user,
      ...(changes.fullName !== undefined && { fullName: changes.fullName }),
      ...(changes.phone !== undefined && { phone: changes.phone }),
      ...(changes.formattedAddress != null && { formattedAddress: changes.formattedAddress }),
      ...(emailChanged && { email: changes.email!, isEmailVerified: false }),
    };
    return { user: db.profiles[user.id] };
  }],
  ["POST", "/users/me/avatar", ({ body }) => {
    const user = currentUser();
    const [avatarUrl] = uploadedUrls(body as FormData, "avatar");
    db.profiles[user.id] = { ...db.profiles[user.id], avatarUrl };
    db.users[user.id] = { ...user, avatarUrl };
    return { user: db.profiles[user.id] };
  }],

  ["GET", "/pickups", ({ query }) => {
    const user = currentUser();
    return page(db.pickups.filter((p) => p.requesterId === user.id).sort(byDateDesc), query);
  }],
  ["GET", "/pickups/reminders/summary", () => ({
    hasPattern: true,
    averageIntervalDays: 14,
    daysSinceLastPickup: 9,
    isDue: false,
    message: null,
  })],
  ["GET", "/pickups/open", () => {
    const user = currentUser();
    return {
      pickups: db.pickups
        .filter((p) => p.status === "PENDING" && p.requesterId !== user.id)
        .map((p) => ({ ...p, hasSubmittedOffer: db.offers.some((o) => o.pickupRequestId === p.id && o.collectorId === user.id) })),
    };
  }],
  ["GET", "/pickups/assigned", ({ query }) => {
    const user = currentUser();
    const active: PickupStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
    return page(db.pickups.filter((p) => p.assignedCollectorId === user.id && active.includes(p.status)), query);
  }],
  ["GET", "/pickups/collector-history", ({ query }) => {
    const user = currentUser();
    return page(db.pickups.filter((p) => p.assignedCollectorId === user.id && p.status === "COMPLETED").sort(byDateDesc), query);
  }],
  ["GET", "/pickups/:id", ({ params }) => {
    const pickup = findPickup(params.id);
    // Like the server, the detail omits the collector; clients read it from /tracking.
    const detail: PickupDetail = {
      ...pickup,
      collector: null,
      weightRecord: null,
      pointsEarned: pickup.status === "COMPLETED" ? 155 : null,
    };
    return { pickup: detail };
  }],
  ["GET", "/pickups/:id/offers", ({ params, query }) =>
    page(db.offers.filter((o) => o.pickupRequestId === params.id), query)],
  ["GET", "/pickups/:id/tracking", ({ params }) => {
    const pickup = findPickup(params.id);
    return {
      pickupRequestId: pickup.id,
      status: pickup.status,
      pickupLocation: { lat: pickup.latitude, lng: pickup.longitude },
      collectorLocation:
        pickup.status === "EN_ROUTE"
          ? { lat: (pickup.latitude ?? 0) + 0.012, lng: (pickup.longitude ?? 0) - 0.008, updatedAt: new Date().toISOString() }
          : null,
      collector: pickup.collector ? { id: pickup.assignedCollectorId, ...pickup.collector } : null,
    };
  }],
  ["POST", "/pickups", ({ body }) => {
    const user = currentUser();
    const input = body as {
      items: { category: PickupSummary["items"][number]["category"]; quantity?: number; quantityUnit?: string }[];
      pickupDate: string;
      placeId: string;
      formattedAddress: string;
      latitude: number;
      longitude: number;
      photoUrls: string[];
      wasteDescription?: string;
    };
    const now = new Date().toISOString();
    const created: PickupSummary = {
      id: `pk-${Date.now()}`,
      requesterId: user.id,
      assignedCollectorId: null,
      items: input.items.map((item, i) => ({ id: `item-new-${Date.now()}-${i}`, exactWeightKg: null, ...item })),
      pickupDate: input.pickupDate,
      status: "PENDING",
      placeId: input.placeId,
      pickupFormattedAddress: input.formattedAddress,
      latitude: input.latitude,
      longitude: input.longitude,
      serviceArea: null,
      photoUrls: input.photoUrls,
      wasteDescription: input.wasteDescription ?? null,
      bidAmountsPerKg: null,
      hasSubmittedOffer: false,
      hasRating: false,
      estimatedMinKg: null,
      estimatedMaxKg: null,
      createdAt: now,
      updatedAt: now,
      requester: { fullName: user.fullName, phone: user.phone, avatarUrl: null },
      collector: null,
    };
    db.pickups.unshift(created);
    return { pickup: { ...created, weightRecord: null } };
  }],
  ["POST", "/pickups/:id/cancel", ({ params }) => {
    const pickup = findPickup(params.id);
    if (pickup.status !== "PENDING") {
      throw new ApiError(409, "PICKUP_NOT_YET_CANCELLABLE", "A collector is already assigned to this pickup. You can cancel it once the scheduled date has passed.");
    }
    setPickupStatus(pickup.id, "CANCELLED");
    return { pickup };
  }],
  ["POST", "/pickups/:id/rate", ({ params }) => {
    findPickup(params.id).hasRating = true;
    return { success: true };
  }],
  ["POST", "/pickups/:id/ignore", ({ params }) => {
    const index = db.pickups.findIndex((p) => p.id === params.id);
    if (index >= 0) db.pickups.splice(index, 1);
    return { success: true };
  }],
  ["POST", "/pickups/:id/verify-handover", ({ params, body }) => {
    const pickup = findPickup(params.id);
    // Demo mode: any 4 digits work, since the demo household never receives a real code.
    if (!/^\d{4}$/.test(String((body as { code?: string })?.code ?? ""))) {
      throw new ApiError(400, "HANDOVER_CODE_INVALID", "Enter the 4-digit code the household sees.");
    }
    pickup.handoverVerified = true;
    return { verified: true, handoverVerifiedAt: new Date().toISOString() };
  }],
  ["POST", "/pickups/:id/stop", ({ params }) => {
    const pickup = findPickup(params.id);
    pickup.stoppedAt = new Date().toISOString();
    return { pickup };
  }],

  ["POST", "/offers", ({ body }) => {
    const user = currentUser();
    const input = body as { pickupRequestId: string; bidAmount: number; bidAmountsPerKg: Record<string, number>; message?: string };
    findPickup(input.pickupRequestId);
    const offer = {
      id: `of-${Date.now()}`,
      ...input,
      message: input.message ?? null,
      collectorId: user.id,
      status: "PENDING" as const,
      createdAt: new Date().toISOString(),
      collector: { id: user.id, fullName: user.fullName, vehicleType: "MOTORCYCLE_VAN" as const, avatarUrl: null },
    };
    db.offers.push(offer);
    broadcast("pickup:offer-created", offer);
    return { offer };
  }],
  ["POST", "/offers/:id/accept", ({ params }) => {
    const offer = db.offers.find((o) => o.id === params.id);
    if (!offer) throw new ApiError(404, "NOT_FOUND", "Offer not found.");
    const pickup = findPickup(offer.pickupRequestId);
    db.offers.forEach((o) => {
      if (o.pickupRequestId === pickup.id) o.status = o.id === offer.id ? "ACCEPTED" : "REJECTED";
    });
    pickup.assignedCollectorId = offer.collectorId;
    pickup.bidAmountsPerKg = offer.bidAmountsPerKg ?? null;
    const collectorUser = db.users[offer.collectorId];
    pickup.collector = {
      fullName: offer.collector.fullName,
      avatarUrl: null,
      phone: collectorUser?.phone ?? null,
      email: collectorUser?.email ?? null,
      vehicleType: offer.collector.vehicleType,
    };
    setPickupStatus(pickup.id, "ASSIGNED");
    return { offer, pickup: { id: pickup.id, status: "ASSIGNED" } };
  }],

  ["GET", "/rewards/balance", () => db.rewardsBalance],
  ["GET", "/rewards/history", ({ query }) => page(db.pointsHistory, query)],

  ["GET", "/notifications", ({ query }) => {
    const user = currentUser();
    return page(db.notifications.filter((n) => n.userId === user.id), query);
  }],
  ["PATCH", "/notifications/read-all", () => {
    const user = currentUser();
    db.notifications.forEach((n) => {
      if (n.userId === user.id) n.isRead = true;
    });
    return { success: true };
  }],
  ["PATCH", "/notifications/:id/read", ({ params }) => {
    const notification = db.notifications.find((n) => n.id === params.id);
    if (notification) notification.isRead = true;
    return notification;
  }],

  ["POST", "/waste-photos", ({ body }) => ({ urls: uploadedUrls(body as FormData) })],

  ["GET", "/waste-analysis", ({ query }) => {
    const user = currentUser();
    return page(db.wasteScans.filter((s) => s.requesterId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), query);
  }],
  ["POST", "/waste-analysis", ({ body }) => {
    const form = body as FormData;
    const description = form.get("description");
    const report = db.newScanReport(`scan-${Date.now()}`, uploadedUrls(form), typeof description === "string" ? description : null);
    db.wasteScans.push(report);
    return { report };
  }],
  ["GET", "/waste-analysis/:id", ({ params }) => ({ scan: findScan(params.id) })],
  ["POST", "/waste-analysis/:id/estimate", ({ params, body }) => {
    const report = findScan(params.id);
    report.userAnswers = (body as { userAnswers: Record<string, string> }).userAnswers;
    const powersOn = /^y/i.test(Object.values(report.userAnswers)[0] ?? "");
    report.estimatedValueMin = powersOn ? 1500 : 300;
    report.estimatedValueMax = powersOn ? 2500 : 600;
    report.estimatedValueBasis = powersOn ? "Working laptops resell for parts or refurbishment" : "Scrap value of board, casing and metals";
    return { report };
  }],

  ["GET", "/collectors", ({ query }) => {
    const lat = query?.lat != null ? Number(query.lat) : undefined;
    const lng = query?.lng != null ? Number(query.lng) : undefined;
    const listing = db.collectorsDirectory
      .filter((c) => !query?.vehicleType || c.vehicleType === query.vehicleType)
      .map(({ lat: cLat, lng: cLng, ...collector }) => ({
        ...collector,
        distanceKm: lat !== undefined && lng !== undefined ? Number(distanceKm({ lat, lng }, { lat: cLat, lng: cLng }).toFixed(1)) : null,
      }));
    return query?.sort === "nearest"
      ? listing.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
      : listing.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
  }],

  ["GET", "/referrals/dashboard", () => {
    currentUser();
    return db.referralDashboard;
  }],

  ["GET", "/payments/history", ({ query }) => {
    const user = currentUser();
    return page(db.payments.filter((p) => p.payerId === user.id || p.customerId === user.id), query);
  }],
  ["POST", "/payments/cod", ({ body }) => {
    const user = currentUser();
    const pickup = findPickup((body as { pickupId: string }).pickupId);
    const rates = pickup.bidAmountsPerKg ?? {};
    const amount = pickup.items.reduce((sum, item) => sum + (item.exactWeightKg ?? 0) * (rates[item.category] ?? 0), 0);
    const household = db.users[pickup.requesterId];
    const payment = {
      id: `pay-${Date.now()}`,
      pickupId: pickup.id,
      customerId: pickup.requesterId,
      payerId: user.id,
      amount,
      paymentMethod: "COD" as const,
      status: "COMPLETED" as const,
      transactionId: null,
      createdAt: new Date().toISOString(),
      customer: { fullName: household?.fullName ?? pickup.requester?.fullName ?? "Household", email: household?.email ?? "" },
      payer: { fullName: user.fullName, email: user.email },
    };
    db.payments.unshift(payment);
    pickup.hasPayment = true;
    return { message: "COD Payment Recorded", payment };
  }],
  ["POST", "/payments/initiate", () => {
    throw new ApiError(503, "MOCK_MODE", "Online checkout needs the real SSLCommerz sandbox. Record a cash payment in mock mode.");
  }],

  ["GET", "/complaints", () => {
    const user = currentUser();
    return { complaints: db.complaints.filter((c) => c.complainantId === user.id || c.againstUserId === user.id) };
  }],
  ["POST", "/complaints", ({ body }) => {
    const user = currentUser();
    const form = body as FormData;
    const pickup = findPickup(String(form.get("requestId")));
    const description = String(form.get("description") ?? "").trim();
    if (description.length < 10) throw new ApiError(400, "VALIDATION_ERROR", "Description must be at least 10 characters long");
    const againstUserId = form.get("againstUserId") ? String(form.get("againstUserId")) : null;
    const against = againstUserId ? (db.users[againstUserId] ?? db.collectorsDirectory.find((c) => c.id === againstUserId)) : null;
    const complaint = {
      id: `cp-${Date.now()}`,
      complainantId: user.id,
      againstUserId,
      description,
      status: "OPEN" as const,
      resolutionNotes: null,
      resolvedAt: null,
      photos: uploadedUrls(form),
      createdAt: new Date().toISOString(),
      complainant: { id: user.id, fullName: user.fullName },
      againstUser: against ? { id: againstUserId!, fullName: against.fullName } : null,
      pickupRequest: { id: pickup.id, status: pickup.status, pickupFormattedAddress: pickup.pickupFormattedAddress },
    };
    db.complaints.unshift(complaint);
    return { complaint };
  }],

  ["GET", "/messages/unread-senders", () => {
    const user = currentUser();
    return { senderIds: [...new Set(db.messages.filter((m) => m.receiverId === user.id && !m.isRead).map((m) => m.senderId))] };
  }],
  ["GET", "/messages/chat/:userId", ({ params }) => {
    const user = currentUser();
    return {
      messages: db.messages.filter(
        (m) => (m.senderId === user.id && m.receiverId === params.userId) || (m.senderId === params.userId && m.receiverId === user.id),
      ),
    };
  }],
  ["PATCH", "/messages/chat/:userId/read", ({ params }) => {
    const user = currentUser();
    db.messages.forEach((m) => {
      if (m.senderId === params.userId && m.receiverId === user.id) m.isRead = true;
    });
    return { success: true };
  }],

  ["GET", "/routes/active", () => ({ routePlan: db.activeRoute.current })],
  ["GET", "/routes/suggested", () => {
    const user = currentUser();
    const assigned = db.pickups.filter((p) => p.assignedCollectorId === user.id && ["ASSIGNED", "EN_ROUTE", "ARRIVED"].includes(p.status));
    const origin = { lat: 23.7465, lng: 90.376 };
    let previous = origin;
    const stops = assigned.map((pickup, index) => {
      const here = { lat: pickup.latitude ?? origin.lat, lng: pickup.longitude ?? origin.lng };
      const km = Math.max(0.4, distanceKm(previous, here));
      previous = here;
      return { sequence: index + 1, distanceFromPrevKm: Number(km.toFixed(1)), etaMinutes: Math.round(km * 4 + 3), pickup };
    });
    return {
      origin,
      stops,
      nearbyOpenPickups: db.pickups.filter((p) => p.status === "PENDING" && p.requesterId !== user.id),
      upcomingPickups: [],
    };
  }],
  ["POST", "/routes/start", ({ body }) => {
    const ids = (body as { pickupRequestIds: string[] }).pickupRequestIds;
    db.activeRoute.current = {
      id: `rt-${Date.now()}`,
      status: "ACTIVE",
      startedAt: new Date().toISOString(),
      stops: ids.map((id, index) => ({ sequence: index + 1, status: "QUEUED" as const, pickup: findPickup(id) })),
    };
    return { routePlanId: db.activeRoute.current.id, firstPickupRequestId: ids[0] ?? null };
  }],

  ["GET", "/handovers/stock", () => {
    const pending = db.handovers.find((h) => h.status === "PENDING");
    const total = db.stockLines.reduce((sum, line) => sum + line.weightKg, 0);
    return {
      stock: db.stockLines,
      summary: { totalCurrentStock: total, todayCollection: 3.2, thisWeekCollection: total, pendingHandoverWeight: pending?.totalWeightKg ?? 0 },
      hasPendingHandover: Boolean(pending),
    };
  }],
  ["GET", "/handovers", () => ({ handovers: db.handovers, handoversEnabled: true })],
  ["POST", "/handovers", () => {
    if (db.handovers.some((h) => h.status === "PENDING")) throw new ApiError(400, "BAD_REQUEST", "You already have a pending handover request.");
    if (db.stockLines.length === 0) throw new ApiError(400, "BAD_REQUEST", "You do not have any stock to hand over.");
    const handover = {
      id: `ho-${Date.now()}`,
      status: "PENDING" as const,
      totalWeightKg: Number(db.stockLines.reduce((sum, line) => sum + line.weightKg, 0).toFixed(1)),
      materials: [...db.stockLines],
      createdAt: new Date().toISOString(),
    };
    db.handovers.unshift(handover);
    db.stockLines.splice(0);
    return { handover };
  }],
];

/** The signed-in mock user's id, for the mock socket's sender identity. */
export function mockSessionUserId(): string | null {
  return sessionUserId;
}

function findScan(id: string) {
  const scan = db.wasteScans.find((s) => s.id === id);
  if (!scan) throw new ApiError(404, "NOT_FOUND", "Scan not found.");
  return scan;
}

/** Echo picked files back as object URLs, standing in for Cloudinary ids. */
function uploadedUrls(form: FormData, field = "photos"): string[] {
  return form
    .getAll(field)
    .map((file) => (typeof Blob !== "undefined" && file instanceof Blob ? URL.createObjectURL(file) : String((file as unknown as { uri: string }).uri)));
}

function match(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  if (patternParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(":")) params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    else if (patternParts[i] !== pathParts[i]) return null;
  }
  return params;
}

export async function mockRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const method = options.method ?? "GET";
  // A little latency so loading states are visible.
  await new Promise((resolve) => setTimeout(resolve, 250));
  for (const [routeMethod, pattern, handler] of routes) {
    if (routeMethod !== method) continue;
    const params = match(pattern, path);
    // Clone like a JSON round trip, so callers never hold references the mock later mutates.
    if (params) return structuredClone(handler({ params, query: options.query, body: options.body })) as T;
  }
  throw new ApiError(404, "NOT_FOUND", `Mock API has no handler for ${method} ${path}`);
}
