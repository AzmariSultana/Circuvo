"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_COLLECTOR_MATCH_DISTANCE_KM = void 0;
exports.distanceKm = distanceKm;
exports.isWithinRadiusKm = isWithinRadiusKm;
const EARTH_RADIUS_KM = 6371;
exports.MAX_COLLECTOR_MATCH_DISTANCE_KM = 20;
function toRadians(degrees) {
    return (degrees * Math.PI) / 180;
}
/** Haversine great-circle distance between two points, in kilometers. */
function distanceKm(a, b) {
    const dLat = toRadians(b.lat - a.lat);
    const dLng = toRadians(b.lng - a.lng);
    const lat1 = toRadians(a.lat);
    const lat2 = toRadians(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const centralAngle = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return EARTH_RADIUS_KM * centralAngle;
}
/** True if `point` falls within `radiusKm` of `center`. */
function isWithinRadiusKm(point, center, radiusKm) {
    if (radiusKm <= 0)
        return false;
    return distanceKm(point, center) <= radiusKm;
}
