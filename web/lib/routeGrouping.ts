import type { SuggestedRouteStop } from "@/lib/api/routes";
import type { PickupRequestSummary } from "@/lib/api/pickups";

export interface GroupedRouteStop {
  /** Stable key for React lists — the first pickup's id. */
  key: string;
  /** Display sequence, renumbered after grouping (1-indexed). */
  sequence: number;
  distanceFromPrevKm: number;
  etaMinutes: number;
  pickups: PickupRequestSummary[];
}

export function isSameCalendarDay(a: string, b: string): boolean {
  const dateA = new Date(a);
  const dateB = new Date(b);
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

/** True when a grouped stop's pickups were all originally scheduled for the same date. */
export function groupHasSingleDate(group: GroupedRouteStop): boolean {
  return group.pickups.every((p) => isSameCalendarDay(p.pickupDate, group.pickups[0].pickupDate));
}

/**
 * Collapses consecutive stops for the same household into a single visual
 * stop — it's one physical visit, even though each pickup request keeps its
 * own offer, weight record and payment underneath, and even if the requests
 * were originally scheduled on different dates (e.g. one is a backlog pickup
 * carried over alongside today's). Only merges ADJACENT stops: the route
 * optimizer already places same-location stops next to each other (zero
 * distance between them), so folding anything further apart would
 * misrepresent the distance/eta chain.
 */
export function groupRouteStopsByHousehold(stops: SuggestedRouteStop[]): GroupedRouteStop[] {
  const groups: GroupedRouteStop[] = [];

  for (const stop of stops) {
    const prevGroup = groups[groups.length - 1];
    const prevPickup = prevGroup?.pickups[prevGroup.pickups.length - 1];
    if (
      prevGroup &&
      prevPickup &&
      prevPickup.requesterId === stop.pickup.requesterId
    ) {
      prevGroup.pickups.push(stop.pickup);
      continue;
    }
    groups.push({
      key: stop.pickup.id,
      sequence: groups.length + 1,
      distanceFromPrevKm: stop.distanceFromPrevKm,
      etaMinutes: stop.etaMinutes,
      pickups: [stop.pickup],
    });
  }

  return groups;
}

const SAME_LOCATION_METERS = 120;

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const EARTH_RADIUS_METERS = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RouteMapWaypoint {
  lat: number;
  lng: number;
  label: string;
}

/**
 * One pin per physical location, for the map only — separate from the list's
 * household+date grouping. Two stops for the same household within ~120m
 * (e.g. the household's saved address geocoding slightly differently between
 * two requests) collapse into one pin; proximity alone never merges pins
 * across different households, since two neighbors' homes can legitimately
 * sit that close together.
 */
export function buildRouteMapWaypoints(groups: GroupedRouteStop[]): RouteMapWaypoint[] {
  const waypoints: RouteMapWaypoint[] = [];
  const requesterIdByWaypoint: string[] = [];

  for (const group of groups) {
    const anchor = group.pickups[0];
    if (anchor.latitude == null || anchor.longitude == null) continue;

    const alreadyPinned = waypoints.some(
      (w, i) =>
        requesterIdByWaypoint[i] === anchor.requesterId &&
        haversineMeters(w.lat, w.lng, anchor.latitude!, anchor.longitude!) <= SAME_LOCATION_METERS,
    );
    if (alreadyPinned) continue;

    waypoints.push({ lat: anchor.latitude, lng: anchor.longitude, label: String(group.sequence) });
    requesterIdByWaypoint.push(anchor.requesterId);
  }

  return waypoints;
}
