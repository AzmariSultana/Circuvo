import { VerificationStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { createNotification } from "./notifications";
import { boundingBox, isWithinRadiusKm, MAX_COLLECTOR_MATCH_DISTANCE_KM, type LatLng } from "./geoDistance";
import { formatOrderNumber } from "./orderCode";
import { deriveGeneralArea } from "./doorSafety";

/**
 * Notifies every APPROVED collector whose service radius covers the given
 * pickup location. Shares only the general neighborhood/city label (never the
 * exact street address) before a collector is assigned (T9).
 */
export async function notifyNearbyCollectors(
  pickupId: string,
  pickupLocation: LatLng,
  formattedAddress: string,
  serviceArea?: string | null,
): Promise<void> {
  const orderCode = formatOrderNumber(pickupId);
  const area = deriveGeneralArea(formattedAddress, serviceArea);
  const candidateCollectors = await prisma.collectorProfile.findMany({
    where: {
      verificationStatus: VerificationStatus.APPROVED,
      isAvailable: true,
      // Only collectors based within the max match distance can possibly cover it.
      ...(({ latitude, longitude }) => ({ serviceAreaLatitude: latitude, serviceAreaLongitude: longitude }))(
        boundingBox(pickupLocation, MAX_COLLECTOR_MATCH_DISTANCE_KM),
      ),
      serviceAreaRadiusKm: { not: null },
      user: { isBanned: false },
    },
    select: { userId: true, serviceAreaLatitude: true, serviceAreaLongitude: true, serviceAreaRadiusKm: true },
  });

  for (const collector of candidateCollectors) {
    const isInRange = isWithinRadiusKm(
      pickupLocation,
      { lat: collector.serviceAreaLatitude as number, lng: collector.serviceAreaLongitude as number },
      Math.min(collector.serviceAreaRadiusKm as number, MAX_COLLECTOR_MATCH_DISTANCE_KM),
    );
    if (!isInRange) continue;

    void createNotification({
      userId: collector.userId,
      type: "GENERIC",
      template: { kind: "NEARBY_PICKUP_REQUEST", orderCode, area },
      relatedPickupRequestId: pickupId,
    });
  }
}
