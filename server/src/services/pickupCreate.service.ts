import { OfferStatus, PickupStatus, VerificationStatus, WasteAnalysisReviewStatus } from "@prisma/client";
import { getMaterials, resolveItemMaterials } from "../lib/materials";
import { guessCityCorporation } from "../lib/cityCorporation";
import { getSellableCategories } from "../lib/catalog";
import { formatOrderNumber } from "../lib/orderCode";
import { createNotification } from "../lib/notifications";
import { prisma } from "../lib/prisma";
import { deriveGeneralArea } from "../lib/doorSafety";
import { estimateTotalKg } from "../lib/weightEstimate";
import { notifyNearbyCollectors } from "../lib/pickupNotifications";
import type { ErrorParams } from "../lib/apiResponse";
import type { CreatePickupRequestInput } from "../routes/pickups.schemas";

/** A household can't flood every collector's board with requests. */
export const MAX_OPEN_PICKUPS_PER_HOUSEHOLD = 10;

const fail = (status: number, code: string, message: string, params?: ErrorParams) => ({ ok: false as const, status, code, message, params });

/**
 * Creates a household's pickup request and alerts collectors. Shared by the household's own
 * sell flow and by call-center phone orders (opts.placedByAdminId), so both follow the same
 * rules: accepted materials, open-request limit, city corporation, estimates and alerts.
 */
export async function createPickupForHousehold(
  requesterId: string,
  input: CreatePickupRequestInput,
  opts: { placedByAdminId?: string } = {},
) {
  const { items, pickupDate, placeId, formattedAddress, latitude, longitude, serviceArea, cityCorporation: chosenCity, preferredCollectorIds, wasteAnalysisId, photoUrls, wasteDescription } = input;

  const openCount = await prisma.pickupRequest.count({
    where: { requesterId, status: { in: [PickupStatus.PENDING, PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS] } },
  });
  const sellable = await getSellableCategories();
  const blocked = items.find((i) => !sellable.has(i.category));
  if (blocked) {
    return fail(400, "CATEGORY_NOT_ACCEPTED", "This material is not accepted right now.", { category: blocked.category });
  }
  const resolved = resolveItemMaterials(items, await getMaterials());
  if (!resolved.ok) {
    return fail(400, "CATEGORY_NOT_ACCEPTED", "This material is not accepted right now.", { field: "materialKey", material: resolved.key });
  }

  if (openCount >= MAX_OPEN_PICKUPS_PER_HOUSEHOLD) {
    return fail(
      429,
      "TOO_MANY_OPEN_PICKUPS",
      `You can have up to ${MAX_OPEN_PICKUPS_PER_HOUSEHOLD} active pickups at a time.`,
      { max: MAX_OPEN_PICKUPS_PER_HOUSEHOLD },
    );
  }

  if (wasteAnalysisId) {
    const report = await prisma.wasteAnalysisReport.findUnique({ where: { id: wasteAnalysisId }, select: { requesterId: true } });
    if (!report || report.requesterId !== requesterId) {
      return fail(400, "WASTE_SCAN_NOT_FOUND", "That waste scan was not found.");
    }
  }

  if (preferredCollectorIds) {
    const approvedCount = await prisma.collectorProfile.count({
      where: {
        userId: { in: preferredCollectorIds },
        verificationStatus: VerificationStatus.APPROVED,
        isAvailable: true,
        user: { isBanned: false },
      },
    });
    if (approvedCount !== preferredCollectorIds.length) {
      return fail(400, "COLLECTOR_UNAVAILABLE", "One or more selected collectors are no longer available.");
    }
  }

  const resolvedAddress = { formattedAddress, latitude, longitude };
  const generalArea = deriveGeneralArea(resolvedAddress.formattedAddress, serviceArea);

  const { minKg, maxKg } = estimateTotalKg(items);
  // Household's choice, else what this address says, else their saved one (an unclear address).
  const requester = await prisma.user.findUnique({ where: { id: requesterId }, select: { cityCorporation: true } });
  const cityCorporation = chosenCity ?? guessCityCorporation(resolvedAddress.formattedAddress) ?? requester?.cityCorporation ?? null;
  // Remember it for their profile: an explicit choice always, a guess only when nothing is saved yet.
  if (cityCorporation && (chosenCity || !requester?.cityCorporation) && cityCorporation !== requester?.cityCorporation) {
    await prisma.user.update({ where: { id: requesterId }, data: { cityCorporation } });
  }

  const pickup = await prisma.pickupRequest.create({
    data: {
      requesterId,
      items: {
        create: items.map((item, i) => ({ category: item.category, materialKey: resolved.keys[i], quantity: item.quantity, quantityUnit: item.quantityUnit, exactWeightKg: item.exactWeightKg })),
      },
      pickupDate: new Date(pickupDate),
      placeId: placeId ?? `geo:${latitude.toFixed(6)},${longitude.toFixed(6)}`,
      pickupFormattedAddress: resolvedAddress.formattedAddress,
      latitude: resolvedAddress.latitude,
      longitude: resolvedAddress.longitude,
      serviceArea: generalArea,
      cityCorporation,
      preferredCollectors: preferredCollectorIds
        ? { connect: preferredCollectorIds.map((id) => ({ id })) }
        : undefined,
      isExclusiveToPreferred: !!preferredCollectorIds?.length,
      placedByAdminId: opts.placedByAdminId ?? null,
      wasteAnalysisId,
      photoUrls: photoUrls || [],
      wasteDescription,
      weightRecord: {
        create: {
          estimatedMinKg: minKg,
          estimatedMaxKg: maxKg,
        },
      },
    },
    include: { items: true, weightRecord: true, offers: { where: { status: OfferStatus.ACCEPTED } }, preferredCollectors: { select: { id: true } }, wasteAnalysisReport: { select: { photoUrls: true, objectType: true, visualCondition: true, visibleDamage: true, aiSummary: true, needsAdminReview: true, reviewStatus: true } } },
  });

  const isHeldForAdminReview =
    !!pickup.wasteAnalysisReport?.needsAdminReview &&
    pickup.wasteAnalysisReport.reviewStatus !== WasteAnalysisReviewStatus.REVIEWED;

  if (isHeldForAdminReview) {
    // AI flagged this one for admin approval; hold collector alerts until cleared.
  } else if (preferredCollectorIds) {
    const orderCode = formatOrderNumber(pickup.id);
    // Targeted request: only the household's chosen collectors are notified (general area only pre-accept).
    for (const collectorId of preferredCollectorIds) {
      void createNotification({
        userId: collectorId,
        type: "GENERIC",
        template: { kind: "DIRECT_PICKUP_REQUEST", orderCode, area: generalArea },
        relatedPickupRequestId: pickup.id,
      });
    }
  } else if (resolvedAddress.latitude !== null && resolvedAddress.longitude !== null) {
    // Open request: broadcast to every verified collector within range.
    void notifyNearbyCollectors(
      pickup.id,
      { lat: resolvedAddress.latitude, lng: resolvedAddress.longitude },
      resolvedAddress.formattedAddress,
      generalArea,
    );
  }

  return { ok: true as const, pickup };
}
