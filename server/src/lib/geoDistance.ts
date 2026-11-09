const EARTH_RADIUS_KM = 6371;

export const MAX_COLLECTOR_MATCH_DISTANCE_KM = 20;

export interface LatLng {
  lat: number;
  lng: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Haversine great-circle distance between two points, in kilometers. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const centralAngle = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

  return EARTH_RADIUS_KM * centralAngle;
}

/** True if `point` falls within `radiusKm` of `center`. */
export function isWithinRadiusKm(point: LatLng, center: LatLng, radiusKm: number): boolean {
  if (radiusKm <= 0) return false;
  return distanceKm(point, center) <= radiusKm;
}

/**
 * Lat/lng box that contains the circle — lets Postgres use an index to cut
 * candidates down before the exact Haversine check in code.
 */
export function boundingBox(center: LatLng, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(Math.cos(toRadians(center.lat)), 0.01));
  return {
    latitude: { gte: center.lat - dLat, lte: center.lat + dLat },
    longitude: { gte: center.lng - dLng, lte: center.lng + dLng },
  };
}
