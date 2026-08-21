import { PrismaClient, PickupStatus } from "@prisma/client";
import { distanceKm, MAX_COLLECTOR_MATCH_DISTANCE_KM } from "./src/lib/geoDistance";

const prisma = new PrismaClient();

async function main() {
  const collector = await prisma.user.findUnique({
    where: { email: "test-collector-01@wastewise-test.local" },
    include: { collectorProfile: true }
  });
  
  if (!collector || !collector.collectorProfile) {
    console.log("Collector not found");
    return;
  }
  
  const collectorProfile = collector.collectorProfile;
  console.log("Verification status:", collectorProfile.verificationStatus);
  console.log("Service area lat:", collectorProfile.serviceAreaLatitude);
  
  const pickups = await prisma.pickupRequest.findMany({
    where: {
      status: PickupStatus.PENDING,
      ignoredByCollectors: { none: { id: collector.id } },
      isBulk: false,
      OR: [
        { isExclusiveToPreferred: false },
        { preferredCollectorId: collector.id }
      ]
    },
    include: { items: true }
  });
  
  console.log("Found pickups:", pickups.length);
  
  const hasServiceArea =
      collectorProfile.serviceAreaLatitude !== null &&
      collectorProfile.serviceAreaLongitude !== null &&
      collectorProfile.serviceAreaRadiusKm !== null;

  const collectorCenter = hasServiceArea ? { lat: collectorProfile.serviceAreaLatitude as number, lng: collectorProfile.serviceAreaLongitude as number } : null;
  const maxRadius = hasServiceArea ? Math.min(collectorProfile.serviceAreaRadiusKm as number, MAX_COLLECTOR_MATCH_DISTANCE_KM) : Infinity;

  const pickupsWithDistance = pickups.map(pickup => {
    let dist = Infinity;
    if (hasServiceArea && pickup.latitude !== null && pickup.longitude !== null) {
      dist = distanceKm({ lat: pickup.latitude, lng: pickup.longitude }, collectorCenter!);
    }
    return { pickupId: pickup.id, dist, hasCoords: pickup.latitude !== null };
  });
  
  console.log("Pickups with distance:", pickupsWithDistance);

  const nearbyPickups = pickupsWithDistance.filter(p => {
    if (!hasServiceArea) return true;
    if (!p.hasCoords) return false;
    return p.dist <= maxRadius;
  });
  
  console.log("Nearby pickups:", nearbyPickups.length);
}
main();
