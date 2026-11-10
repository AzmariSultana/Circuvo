import { cached } from "./cache";
import { logger } from "./logger";
import { distanceKm, type LatLng } from "./geoDistance";
import { env } from "./env";

export interface RoutingMatrix {
  distancesKm: number[][]; // [fromIndex][toIndex]
  durationsMin: number[][]; // [fromIndex][toIndex]
}

// Dhaka streets are far from straight lines; ~1.35× is a typical detour factor.
const ROAD_DETOUR_FACTOR = 1.35;
// Average rickshaw-van / small-vehicle speed in city traffic.
const CITY_SPEED_KMH = 15;

/** Free estimate: straight-line distance × detour factor, at city speed. */
function estimatedMatrix(points: LatLng[]): RoutingMatrix {
  const distancesKm = points.map((a, i) => points.map((b, j) => (i === j ? 0 : distanceKm(a, b) * ROAD_DETOUR_FACTOR)));
  const durationsMin = distancesKm.map((row) => row.map((km) => (km / CITY_SPEED_KMH) * 60));
  return { distancesKm, durationsMin };
}

interface OsrmTableResponse {
  code: string;
  distances?: (number | null)[][];
  durations?: (number | null)[][];
}

/** Real road distances from a self-hosted OSRM `table` service (free, open source). */
async function osrmMatrix(points: LatLng[]): Promise<RoutingMatrix> {
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const res = await fetch(`${env.OSRM_URL.replace(/\/$/, "")}/table/v1/driving/${coords}?annotations=distance,duration`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`OSRM table error: ${res.status}`);
  const data = (await res.json()) as OsrmTableResponse;
  if (data.code !== "Ok" || !data.distances || !data.durations) throw new Error(`OSRM table returned ${data.code}`);
  return {
    distancesKm: data.distances.map((row) => row.map((m) => (m == null ? Infinity : m / 1000))),
    durationsMin: data.durations.map((row) => row.map((s) => (s == null ? Infinity : s / 60))),
  };
}

const MATRIX_CACHE_TTL_SECONDS = 15 * 60;

/**
 * Travel distances/times between the collector and every stop, at zero API
 * cost: a self-hosted OSRM when OSRM_URL is set, otherwise (or if OSRM is
 * down) a straight-line estimate. OSRM results are cached for 15 minutes,
 * keyed by the stops and the collector's position rounded to ~100 m.
 */
export function getRoutingMatrix(origin: LatLng, candidates: LatLng[]): Promise<RoutingMatrix> {
  const points = [origin, ...candidates];
  if (points.length < 2) return Promise.resolve({ distancesKm: [[0]], durationsMin: [[0]] });
  if (!env.OSRM_URL) return Promise.resolve(estimatedMatrix(points));

  const r = (n: number, d: number) => n.toFixed(d);
  const key = `matrix:${r(origin.lat, 3)},${r(origin.lng, 3)}|${candidates.map((c) => `${r(c.lat, 5)},${r(c.lng, 5)}`).join(";")}`;
  return cached(key, MATRIX_CACHE_TTL_SECONDS, async () => {
    try {
      return await osrmMatrix(points);
    } catch (err) {
      logger.warn({ err }, "OSRM unavailable — using straight-line route estimate");
      return estimatedMatrix(points);
    }
  });
}
