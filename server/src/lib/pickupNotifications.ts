import { VerificationStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { createNotification } from "./notifications";
import { boundingBox, isWithinRadiusKm, MAX_COLLECTOR_MATCH_DISTANCE_KM, type LatLng } from "./geoDistance";

/**
 * Notifies every APPROVED collector whose service radius covers the given
 * pickup location — the platform-wide broadcast used both when a household
 * posts an open (non-targeted) request and when a targeted request falls
 * back to broadcast after every preferred collector has declined.
 */
export async function notifyNearbyCollectors(
  pickupId: string,
  pickupLocation: LatLng,
  formattedAddress: string,
): Promise<void> {
  const candidateCollectors = await prisma.collectorProfile.findMany({
    where: {
      verificationStatus: VerificationStatus.APPROVED,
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
      title: "New Pickup Request Near You",
      message: `A household requested a pickup at ${formattedAddress}, within your service area.`,
      relatedPickupRequestId: pickupId,
    });
  }
}
