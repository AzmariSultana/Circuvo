import { OfferStatus, PickupStatus, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { invalidateAccountApproval } from "./accountApproval";
import { invalidateAdminOverviewCache } from "./adminOverview";
import { createNotification } from "./notifications";
import { distanceKm } from "./geoDistance";

/** Identity and vehicle details an admin checked: changing one sends the collector back to review. */
export const SENSITIVE_COLLECTOR_FIELDS = ["vehicleType", "vehicleNumber", "licenseNumber", "nidNumber", "verificationDocumentUrl"] as const;
export type SensitiveCollectorField = (typeof SENSITIVE_COLLECTOR_FIELDS)[number];
export type SensitiveCollectorChanges = Partial<Record<SensitiveCollectorField, string>>;

const WORKING = [PickupStatus.ASSIGNED, PickupStatus.EN_ROUTE, PickupStatus.ARRIVED, PickupStatus.VERIFYING_WEIGHTS];

/** Pickups a collector is in the middle of: sensitive details can't change until they're done. */
export function countActiveCollectorJobs(collectorId: string): Promise<number> {
  return prisma.pickupRequest.count({ where: { assignedCollectorId: collectorId, status: { in: WORKING } } });
}

/** Only the sensitive fields whose value actually differs from what was approved. */
export function changedSensitiveFields(
  current: Partial<Record<SensitiveCollectorField, string | null>>,
  next: Partial<Record<SensitiveCollectorField, string | null | undefined>>,
): SensitiveCollectorChanges {
  const out: SensitiveCollectorChanges = {};
  for (const field of SENSITIVE_COLLECTOR_FIELDS) {
    const value = next[field];
    if (typeof value === "string" && value !== (current[field] ?? "")) out[field] = value;
  }
  return out;
}

/** A work radius up to this saves at once; a larger one needs approval. */
export const FREE_RADIUS_KM = 15;
/** Re-pinning the same base (GPS jitter) isn't a move. */
const SAME_PLACE_KM = 0.5;

export interface WorkAreaInput {
  cityCorporation?: "DNCC" | "DSCC" | null;
  serviceArea?: string;
  serviceAreaPlaceId?: string | null;
  serviceAreaLatitude?: number | null;
  serviceAreaLongitude?: number | null;
  serviceAreaRadiusKm?: number | null;
}

/**
 * Where an approved collector works decides which jobs they get and which city's figures their
 * weights count in, so moving the base, changing city or widening the range past FREE_RADIUS_KM
 * needs approval (they keep working in the current area meanwhile). Narrowing the range, a small
 * range, or renaming the area label saves at once.
 */
export function splitWorkAreaChange(
  current: {
    cityCorporation: string | null;
    serviceAreaLatitude: number | null;
    serviceAreaLongitude: number | null;
    serviceAreaRadiusKm: number | null;
  },
  next: WorkAreaInput,
): { direct: WorkAreaInput; review: WorkAreaInput } {
  const direct: WorkAreaInput = {};
  const review: WorkAreaInput = {};

  if (next.cityCorporation !== undefined && next.cityCorporation !== current.cityCorporation) {
    // Setting a city for the first time is part of finishing the profile, not a move.
    if (current.cityCorporation) review.cityCorporation = next.cityCorporation;
    else direct.cityCorporation = next.cityCorporation;
  }

  const lat = next.serviceAreaLatitude;
  const lng = next.serviceAreaLongitude;
  const moved =
    typeof lat === "number" &&
    typeof lng === "number" &&
    current.serviceAreaLatitude != null &&
    current.serviceAreaLongitude != null &&
    distanceKm({ lat, lng }, { lat: current.serviceAreaLatitude, lng: current.serviceAreaLongitude }) > SAME_PLACE_KM;
  const place = {
    ...(next.serviceArea !== undefined && { serviceArea: next.serviceArea }),
    ...(next.serviceAreaPlaceId !== undefined && { serviceAreaPlaceId: next.serviceAreaPlaceId }),
    ...(lat !== undefined && { serviceAreaLatitude: lat }),
    ...(lng !== undefined && { serviceAreaLongitude: lng }),
  };
  Object.assign(moved ? review : direct, place);

  const radius = next.serviceAreaRadiusKm;
  if (radius !== undefined && radius !== current.serviceAreaRadiusKm) {
    const widening = radius != null && radius > FREE_RADIUS_KM && radius > (current.serviceAreaRadiusKm ?? 0);
    (widening ? review : direct).serviceAreaRadiusKm = radius;
  }
  return { direct, review };
}

/**
 * An approved collector changed sensitive details: the changes wait in a review request (the
 * approved values stay until an admin accepts them), the account is locked (PENDING) and their
 * open offers are withdrawn. Rejecting the request restores APPROVED with the old values.
 */
export async function sendCollectorChangesForReview(
  collectorId: string,
  changes: SensitiveCollectorChanges & WorkAreaInput,
  { pause }: { pause: boolean } = { pause: true },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const pending = await tx.collectorProfileUpdateRequest.findFirst({
      where: { collectorId, status: "PENDING" },
      select: { id: true, requestedChanges: true },
    });
    if (pending) {
      // Newer values win; anything still waiting from the earlier request stays in review.
      const merged = { ...((pending.requestedChanges ?? {}) as Record<string, unknown>), ...changes };
      await tx.collectorProfileUpdateRequest.update({
        where: { id: pending.id },
        data: { requestedChanges: merged as Prisma.InputJsonValue },
      });
    } else {
      await tx.collectorProfileUpdateRequest.create({
        data: { collectorId, status: "PENDING", requestedChanges: changes as Prisma.InputJsonValue },
      });
    }
    // Work-area changes alone don't pause the account: it keeps working in the approved area.
    if (pause) {
      await tx.collectorProfile.update({ where: { userId: collectorId }, data: { verificationStatus: "PENDING" } });
      await tx.offer.updateMany({
        where: { collectorId, status: OfferStatus.PENDING, pickupRequest: { status: PickupStatus.PENDING } },
        data: { status: OfferStatus.REJECTED },
      });
    } else {
      // Bump updatedAt so the admin review list (sorted by it) surfaces this collector.
      await tx.collectorProfile.update({ where: { userId: collectorId }, data: { updatedAt: new Date() } });
    }
  });
  if (pause) await invalidateAccountApproval(collectorId);
  void invalidateAdminOverviewCache();
  void createNotification({
    userId: collectorId,
    type: "VERIFICATION_UPDATE",
    template: pause ? { kind: "ACCOUNT_CHANGES_IN_REVIEW", role: "COLLECTOR" } : { kind: "WORK_AREA_CHANGE_IN_REVIEW" },
  });
}
