import { OfferStatus, PickupStatus, Prisma, Role, VerificationStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import type { ErrorParams } from "./apiResponse";
import { recordAdminAudit } from "./adminAudit";
import { invalidateAdminOverviewCache } from "./adminOverview";
import { boundingBox, distanceKm } from "./geoDistance";
import { itemKey, materialKeySchema } from "./materials";
import { buildPhoneLookupVariants, normalizeBdPhone } from "./pinAuth";
import { estimateOfferTotal } from "./weightEstimate";
import { createPickupRequestSchema } from "../routes/pickups.schemas";
import { acceptPendingOffer } from "../services/offerAccept.service";
import { createPickupForHousehold } from "../services/pickupCreate.service";
import { completePickupWithWeights, computeVerifiedPickupPayableAmount } from "../services/pickupCompletion.service";

// ---------------------------------------------------------------------------------------------
// Queue: orders that need a person to step in (a phone call), and why.
// ---------------------------------------------------------------------------------------------

export const NO_OFFER_AFTER_MINUTES = 30;
export const OFFER_UNCHOSEN_AFTER_MINUTES = 60;
export const LATE_AFTER_HOURS = 4;

export type CallCenterReason =
  | "PHONE_ORDER_CHOOSE_OFFER" // a caller's order has offers; the call center picks with them on the phone
  | "PHONE_ORDER_CONFIRM_WEIGHTS" // a caller's order is weighed; read the weights out and confirm for them
  | "NO_OFFERS" // nobody has offered after NO_OFFER_AFTER_MINUTES
  | "OFFERS_NOT_CHOSEN" // offers waiting OFFER_UNCHOSEN_AFTER_MINUTES with no choice from the household
  | "PICKUP_TIME_PASSED" // still open LATE_AFTER_HOURS after the chosen pickup time
  | "COLLECTOR_STOPPED" // the collector stopped the job part way
  | "COLLECTOR_LATE"; // assigned but not arrived LATE_AFTER_HOURS after the pickup time

const ACTIVE_STATUSES: PickupStatus[] = [
  PickupStatus.PENDING,
  PickupStatus.ASSIGNED,
  PickupStatus.EN_ROUTE,
  PickupStatus.ARRIVED,
  PickupStatus.VERIFYING_WEIGHTS,
];

/** Why an order needs the call center right now (empty = it doesn't). Pure, so it is unit tested. */
export function callCenterReasons(
  p: {
    status: PickupStatus;
    createdAt: Date;
    pickupDate: Date;
    stoppedAt: Date | null;
    placedByAdminId: string | null;
    pendingOfferCount: number;
    oldestPendingOfferAt: Date | null;
  },
  now: Date,
): CallCenterReason[] {
  const ago = (d: Date) => now.getTime() - d.getTime();
  const MIN = 60_000;
  const reasons: CallCenterReason[] = [];
  const phoneOrder = !!p.placedByAdminId;
  if (p.status === PickupStatus.PENDING) {
    if (phoneOrder && p.pendingOfferCount > 0) reasons.push("PHONE_ORDER_CHOOSE_OFFER");
    if (p.pendingOfferCount === 0 && ago(p.createdAt) >= NO_OFFER_AFTER_MINUTES * MIN) reasons.push("NO_OFFERS");
    if (!phoneOrder && p.oldestPendingOfferAt && ago(p.oldestPendingOfferAt) >= OFFER_UNCHOSEN_AFTER_MINUTES * MIN) reasons.push("OFFERS_NOT_CHOSEN");
    if (ago(p.pickupDate) >= LATE_AFTER_HOURS * 60 * MIN) reasons.push("PICKUP_TIME_PASSED");
  }
  if (p.stoppedAt && (p.status === PickupStatus.ASSIGNED || p.status === PickupStatus.EN_ROUTE || p.status === PickupStatus.ARRIVED)) {
    reasons.push("COLLECTOR_STOPPED");
  }
  if (!p.stoppedAt && (p.status === PickupStatus.ASSIGNED || p.status === PickupStatus.EN_ROUTE) && ago(p.pickupDate) >= LATE_AFTER_HOURS * 60 * MIN) {
    reasons.push("COLLECTOR_LATE");
  }
  if (phoneOrder && p.status === PickupStatus.VERIFYING_WEIGHTS) reasons.push("PHONE_ORDER_CONFIRM_WEIGHTS");
  return reasons;
}

/** Callers' own orders first, then the longest-waiting. */
const REASON_PRIORITY: CallCenterReason[] = [
  "PHONE_ORDER_CONFIRM_WEIGHTS",
  "PHONE_ORDER_CHOOSE_OFFER",
  "COLLECTOR_STOPPED",
  "COLLECTOR_LATE",
  "NO_OFFERS",
  "PICKUP_TIME_PASSED",
  "OFFERS_NOT_CHOSEN",
];

// shortcut: newest 300 candidate orders per load; page the queue when the call center regularly has more open at once.
const QUEUE_SCAN_LIMIT = 300;

export async function getCallCenterQueue(now = new Date()) {
  const noOfferCutoff = new Date(now.getTime() - NO_OFFER_AFTER_MINUTES * 60_000);
  const lateCutoff = new Date(now.getTime() - LATE_AFTER_HOURS * 3_600_000);
  const rows = await prisma.pickupRequest.findMany({
    where: {
      status: { in: ACTIVE_STATUSES },
      OR: [
        { status: PickupStatus.PENDING, createdAt: { lte: noOfferCutoff } },
        { status: PickupStatus.PENDING, pickupDate: { lte: lateCutoff } },
        { stoppedAt: { not: null } },
        { status: { in: [PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE] }, pickupDate: { lte: lateCutoff } },
        { placedByAdminId: { not: null }, status: { in: [PickupStatus.PENDING, PickupStatus.VERIFYING_WEIGHTS] } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: QUEUE_SCAN_LIMIT,
    select: {
      id: true,
      status: true,
      createdAt: true,
      pickupDate: true,
      stoppedAt: true,
      placedByAdminId: true,
      pickupFormattedAddress: true,
      serviceArea: true,
      cityCorporation: true,
      requester: { select: { id: true, fullName: true, phone: true } },
      assignedCollector: { select: { id: true, fullName: true, phone: true } },
      items: { select: { category: true, materialKey: true, quantity: true, quantityUnit: true, exactWeightKg: true } },
      offers: {
        where: { status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          bidAmount: true,
          bidAmountsPerKg: true,
          collector: { select: { id: true, fullName: true, phone: true } },
        },
      },
    },
  });

  const items = rows
    .map((p) => {
      const pending = p.offers.filter((o) => o.status === OfferStatus.PENDING);
      const accepted = p.offers.find((o) => o.status === OfferStatus.ACCEPTED);
      const reasons = callCenterReasons(
        {
          status: p.status,
          createdAt: p.createdAt,
          pickupDate: p.pickupDate,
          stoppedAt: p.stoppedAt,
          placedByAdminId: p.placedByAdminId,
          pendingOfferCount: pending.length,
          oldestPendingOfferAt: pending[0]?.createdAt ?? null,
        },
        now,
      );
      return {
        id: p.id,
        status: p.status,
        createdAt: p.createdAt,
        pickupDate: p.pickupDate,
        isPhoneOrder: !!p.placedByAdminId,
        address: p.pickupFormattedAddress,
        area: p.serviceArea,
        cityCorporation: p.cityCorporation,
        household: p.requester,
        collector: p.assignedCollector,
        items: p.items.map((i) => ({ ...i, key: itemKey(i) })),
        pendingOffers: pending.map((o) => ({
          id: o.id,
          createdAt: o.createdAt,
          estimatedTotal: o.bidAmount,
          ratesPerKg: (o.bidAmountsPerKg as Record<string, number> | null) ?? {},
          collector: o.collector,
        })),
        // Only meaningful once weighed: what the household is owed at the agreed rates.
        payableAmount:
          p.status === PickupStatus.VERIFYING_WEIGHTS && accepted
            ? computeVerifiedPickupPayableAmount(p.items, accepted.bidAmountsPerKg as Record<string, number> | null)
            : null,
        reasons,
      };
    })
    .filter((x) => x.reasons.length > 0);

  const rank = (x: { reasons: CallCenterReason[] }) => Math.min(...x.reasons.map((r) => REASON_PRIORITY.indexOf(r)));
  items.sort((a, b) => rank(a) - rank(b) || a.createdAt.getTime() - b.createdAt.getTime());
  return { items, rules: { noOfferAfterMinutes: NO_OFFER_AFTER_MINUTES, offerUnchosenAfterMinutes: OFFER_UNCHOSEN_AFTER_MINUTES, lateAfterHours: LATE_AFTER_HOURS } };
}

// ---------------------------------------------------------------------------------------------
// Collectors near an order, with phone numbers to call.
// ---------------------------------------------------------------------------------------------

const NEARBY_RADIUS_KM = 15;
const NEARBY_LIMIT = 25;

export async function getNearbyCollectorsForPickup(pickupId: string) {
  const pickup = await prisma.pickupRequest.findUnique({
    where: { id: pickupId },
    select: {
      latitude: true,
      longitude: true,
      cityCorporation: true,
      offers: { select: { collectorId: true, status: true, bidAmount: true, bidAmountsPerKg: true } },
    },
  });
  if (!pickup) return null;
  const center = pickup.latitude != null && pickup.longitude != null ? { lat: pickup.latitude, lng: pickup.longitude } : null;
  const box = center ? boundingBox(center, NEARBY_RADIUS_KM) : null;

  const profiles = await prisma.collectorProfile.findMany({
    where: {
      verificationStatus: VerificationStatus.APPROVED,
      user: { isBanned: false },
      ...(box
        ? {
            OR: [
              { serviceAreaLatitude: box.latitude, serviceAreaLongitude: box.longitude },
              { lastKnownLatitude: box.latitude, lastKnownLongitude: box.longitude },
            ],
          }
        : pickup.cityCorporation
          ? { user: { isBanned: false, cityCorporation: pickup.cityCorporation } }
          : {}),
    },
    take: 200,
    select: {
      userId: true,
      vehicleType: true,
      averageRating: true,
      totalRatings: true,
      isAvailable: true,
      serviceArea: true,
      serviceAreaLatitude: true,
      serviceAreaLongitude: true,
      serviceAreaRadiusKm: true,
      lastKnownLatitude: true,
      lastKnownLongitude: true,
      lastLocationUpdatedAt: true,
      user: { select: { fullName: true, phone: true, cityCorporation: true } },
    },
  });

  const ids = profiles.map((p) => p.userId);
  const activeJobs = ids.length
    ? await prisma.pickupRequest.groupBy({
        by: ["assignedCollectorId"],
        where: {
          assignedCollectorId: { in: ids },
          status: { in: [PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] },
        },
        _count: true,
      })
    : [];
  const jobsById = new Map(activeJobs.map((j) => [j.assignedCollectorId, j._count]));
  const offerById = new Map(pickup.offers.map((o) => [o.collectorId, o]));

  const collectors = profiles
    .map((p) => {
      // Live location if recent (last 2 hours), else the centre of their service area.
      const live =
        p.lastKnownLatitude != null && p.lastKnownLongitude != null && p.lastLocationUpdatedAt && Date.now() - p.lastLocationUpdatedAt.getTime() < 2 * 3_600_000
          ? { lat: p.lastKnownLatitude, lng: p.lastKnownLongitude }
          : null;
      const base = p.serviceAreaLatitude != null && p.serviceAreaLongitude != null ? { lat: p.serviceAreaLatitude, lng: p.serviceAreaLongitude } : null;
      const from = live ?? base;
      const km = center && from ? Math.round(distanceKm(center, from) * 10) / 10 : null;
      const offer = offerById.get(p.userId);
      return {
        id: p.userId,
        fullName: p.user.fullName,
        phone: p.user.phone,
        cityCorporation: p.user.cityCorporation,
        vehicleType: p.vehicleType,
        averageRating: p.averageRating,
        totalRatings: p.totalRatings,
        isAvailable: p.isAvailable,
        serviceArea: p.serviceArea,
        distanceKm: km,
        distanceFrom: live ? ("LIVE" as const) : base ? ("SERVICE_AREA" as const) : null,
        withinServiceArea: km != null && base != null && live == null ? km <= (p.serviceAreaRadiusKm ?? NEARBY_RADIUS_KM) : null,
        activeJobs: jobsById.get(p.userId) ?? 0,
        offer: offer
          ? { status: offer.status, estimatedTotal: offer.bidAmount, ratesPerKg: (offer.bidAmountsPerKg as Record<string, number> | null) ?? {} }
          : null,
      };
    })
    .sort((a, b) => Number(!!b.offer && b.offer.status === OfferStatus.PENDING) - Number(!!a.offer && a.offer.status === OfferStatus.PENDING) || (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
    .slice(0, NEARBY_LIMIT);

  return { collectors, radiusKm: NEARBY_RADIUS_KM };
}

// ---------------------------------------------------------------------------------------------
// Manual assignment at rates agreed on the phone.
// ---------------------------------------------------------------------------------------------

export const callCenterAssignSchema = z
  .object({
    collectorId: z.string().trim().min(1).max(64),
    /** Per-kg rate for every item, agreed with the collector (and the caller). Optional when the collector already offered. */
    ratesPerKg: z.record(materialKeySchema, z.number().finite().positive().max(5000)).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
export type CallCenterAssignInput = z.infer<typeof callCenterAssignSchema>;

type Fail = { ok: false; status: number; code: string; message: string; params?: ErrorParams };
const fail = (status: number, code: string, message: string, params?: ErrorParams): Fail => ({ ok: false, status, code, message, params });

export async function assignCollectorByAdmin(adminId: string, pickupId: string, input: CallCenterAssignInput) {
  const pickup = await prisma.pickupRequest.findUnique({
    where: { id: pickupId },
    select: {
      id: true,
      status: true,
      items: { select: { category: true, materialKey: true, quantity: true, quantityUnit: true, exactWeightKg: true } },
      offers: { where: { collectorId: input.collectorId }, select: { id: true, status: true, bidAmountsPerKg: true } },
    },
  });
  if (!pickup) return fail(404, "NOT_FOUND", "Pickup not found.");
  if (pickup.status !== PickupStatus.PENDING) {
    return fail(409, "PICKUP_NOT_OPEN", "Only open requests can be assigned. Unassign or reopen it first.", { status: pickup.status });
  }
  const collector = await prisma.user.findFirst({
    where: { id: input.collectorId, role: Role.COLLECTOR, isBanned: false, collectorProfile: { is: { verificationStatus: VerificationStatus.APPROVED } } },
    select: { id: true },
  });
  if (!collector) return fail(409, "COLLECTOR_UNAVAILABLE", "This collector is not verified or is banned.");

  const existing = pickup.offers[0];
  const rates = input.ratesPerKg ?? (existing?.status === OfferStatus.PENDING ? ((existing.bidAmountsPerKg as Record<string, number> | null) ?? undefined) : undefined);
  if (!rates) return fail(400, "MISSING_CATEGORY_RATE", "Enter the per-kg rate agreed for every item.");
  const keys = new Set(pickup.items.map((i) => i.materialKey));
  const missing = pickup.items.find((i) => !((rates[i.materialKey] ?? 0) > 0));
  if (missing) return fail(400, "MISSING_CATEGORY_RATE", `Enter a price per kg for ${missing.materialKey}.`, { category: missing.category });
  const extra = Object.keys(rates).find((k) => !keys.has(k));
  if (extra) return fail(400, "VALIDATION_INVALID_VALUE", `${extra} is not an item on this pickup.`, { field: "ratesPerKg" });

  const message = input.note?.trim() || "Arranged by the Circuvo call center";
  const data = { bidAmount: estimateOfferTotal(pickup.items, rates), bidAmountsPerKg: rates, message, status: OfferStatus.PENDING };
  // One offer per collector per pickup (unique), so reuse theirs if they already offered.
  const offer = existing
    ? await prisma.offer.update({ where: { id: existing.id }, data })
    : await prisma.offer.create({ data: { ...data, pickupRequestId: pickupId, collectorId: input.collectorId } });

  const accepted = await acceptPendingOffer(offer, { assignedByAdmin: true });
  if (!accepted) return fail(409, "PICKUP_NOT_OPEN", "This request was just taken by another collector. Refresh the queue.");

  await recordAdminAudit(prisma, {
    adminId,
    actorRole: "ADMIN",
    action: "PICKUP_ADMIN_ASSIGN",
    entityType: "PICKUP",
    entityId: pickupId,
    reason: input.note?.trim() || null,
    metadata: { collectorId: input.collectorId, offerId: offer.id, ratesPerKg: rates, usedCollectorOffer: !input.ratesPerKg },
  }).catch(() => undefined);
  void invalidateAdminOverviewCache();
  return { ok: true as const, pickupId, collectorId: input.collectorId };
}

// ---------------------------------------------------------------------------------------------
// Phone orders: a caller (often without the app) sells through the call center.
// ---------------------------------------------------------------------------------------------

const hasAppAccess = (u: { passwordHash: string | null; pinHash: string | null; email: string | null }) => !!(u.passwordHash || u.pinHash || u.email);

/** Who is calling: an existing household by phone number, if any. */
export async function lookupCaller(phone: string) {
  const variants = buildPhoneLookupVariants(phone);
  if (variants.length === 0) return fail(400, "VALIDATION_INVALID_VALUE", "Enter a valid Bangladeshi mobile number.", { field: "phone" });
  const user = await prisma.user.findFirst({
    where: { phone: { in: variants } },
    select: {
      id: true,
      role: true,
      fullName: true,
      phone: true,
      email: true,
      passwordHash: true,
      pinHash: true,
      isBanned: true,
      formattedAddress: true,
      latitude: true,
      longitude: true,
      placeId: true,
      cityCorporation: true,
    },
  });
  if (!user) return { ok: true as const, caller: null };
  if (user.role !== Role.USER) return fail(409, "PHONE_BELONGS_TO_OTHER_ROLE", "This number belongs to a collector, dealer or staff account, not a household.");
  const openPickups = await prisma.pickupRequest.count({ where: { requesterId: user.id, status: { in: ACTIVE_STATUSES } } });
  return {
    ok: true as const,
    caller: {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      isBanned: user.isBanned,
      hasAppAccess: hasAppAccess(user),
      formattedAddress: user.formattedAddress,
      latitude: user.latitude,
      longitude: user.longitude,
      placeId: user.placeId,
      cityCorporation: user.cityCorporation,
      openPickups,
    },
  };
}

export const phoneOrderSchema = z
  .object({
    phone: z.string().trim().min(6).max(30),
    fullName: z.string().trim().min(2).max(120),
    /** The caller agreed on the phone to share their details and have the order placed for them. */
    consent: z.literal(true),
    order: createPickupRequestSchema,
  })
  .strict();
export type PhoneOrderInput = z.infer<typeof phoneOrderSchema>;

export async function createPhoneOrder(adminId: string, input: PhoneOrderInput) {
  const phone = normalizeBdPhone(input.phone);
  if (!phone) return fail(400, "VALIDATION_INVALID_VALUE", "Enter a valid Bangladeshi mobile number.", { field: "phone" });
  // A call-center order never targets chosen collectors, a scan or uploaded photos.
  const { preferredCollectorIds: _p, wasteAnalysisId: _w, photoUrls: _ph, ...order } = input.order;

  const looked = await lookupCaller(phone);
  if (!looked.ok) return looked;
  let householdId = looked.caller?.id;
  let createdAccount = false;
  if (looked.caller?.isBanned) return fail(409, "ACCOUNT_BANNED", "This household's account is banned.");
  if (!householdId) {
    try {
      const created = await prisma.user.create({
        data: {
          phone,
          fullName: input.fullName,
          role: Role.USER,
          accountType: "HOUSEHOLD",
          preferredLocale: "bn",
          // No password, PIN or email: a phone-only household served by the call center.
          formattedAddress: order.formattedAddress,
          latitude: order.latitude,
          longitude: order.longitude,
          placeId: order.placeId ?? null,
        },
        select: { id: true },
      });
      householdId = created.id;
      createdAccount = true;
    } catch (err) {
      // Two agents took the same caller at once: use the account the other one created.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const again = await lookupCaller(phone);
        if (!again.ok || !again.caller) throw err;
        householdId = again.caller.id;
      } else {
        throw err;
      }
    }
  }

  const result = await createPickupForHousehold(householdId!, { ...order, photoUrls: [] }, { placedByAdminId: adminId });
  if (!result.ok) return result;

  await recordAdminAudit(prisma, {
    adminId,
    actorRole: "ADMIN",
    action: "PHONE_ORDER_CREATE",
    entityType: "PICKUP",
    entityId: result.pickup.id,
    metadata: { householdId: householdId!, createdAccount, consentGivenByPhone: true },
  }).catch(() => undefined);
  void invalidateAdminOverviewCache();
  return { ok: true as const, pickupId: result.pickup.id, householdId: householdId!, createdAccount };
}

export const confirmWeightsForCallerSchema = z
  .object({
    /** The caller confirmed on the phone that the weights are right and the cash was paid in full. */
    cashReceived: z.literal(true),
  })
  .strict();

export async function confirmWeightsForCaller(adminId: string, pickupId: string) {
  const pickup = await prisma.pickupRequest.findUnique({
    where: { id: pickupId },
    select: { requesterId: true, placedByAdminId: true, status: true },
  });
  if (!pickup) return fail(404, "NOT_FOUND", "Pickup not found.");
  // Households with the app confirm their own weights; the call center only does it for phone orders.
  if (!pickup.placedByAdminId) return fail(409, "NOT_A_PHONE_ORDER", "Only phone orders can be confirmed by the call center.");
  const result = await completePickupWithWeights({ pickupRequestId: pickupId, requesterId: pickup.requesterId, cashReceived: true });
  if (!result.ok) return result;
  await recordAdminAudit(prisma, {
    adminId,
    actorRole: "ADMIN",
    action: "PHONE_ORDER_WEIGHTS_CONFIRM",
    entityType: "PICKUP",
    entityId: pickupId,
    metadata: { amount: result.amount, cashReceived: true },
  }).catch(() => undefined);
  return { ok: true as const, amount: result.amount };
}
