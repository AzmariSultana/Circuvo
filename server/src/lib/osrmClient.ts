import { cached } from "./cache";
import { logger } from "./logger";
import { distanceKm, type LatLng } from "./geoDistance";
import { env } from "./env";

export interface RoutingMatrix {
  distancesKm: number[][]; // [fromIndex][toIndex]
  durationsMin: number[][]; // [fromIndex][toIndex]
}

const AVERAGE_URBAN_SPEED_KM_PER_HOUR = 18;

function createHaversineFallbackMatrix(points: LatLng[]): RoutingMatrix {
  const size = points.length;
  const distancesKm: number[][] = Array(size).fill(0).map(() => Array(size).fill(0));
  const durationsMin: number[][] = Array(size).fill(0).map(() => Array(size).fill(0));

  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (i !== j) {
        const d = distanceKm(points[i], points[j]);
        distancesKm[i][j] = d;
        durationsMin[i][j] = (d / AVERAGE_URBAN_SPEED_KM_PER_HOUR) * 60;
      }
    }
  }

  return { distancesKm, durationsMin };
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

const DISTANCE_MATRIX_ENDPOINT = "https://maps.googleapis.com/maps/api/distancematrix/json";

// Google's Distance Matrix API caps requests at 25 origins or 25
// destinations per call (separate from any elements-per-request/QPS caps —
// verify against Google's current Distance Matrix API limits page before
// changing this, since both the limits and pricing drift between doc
// revisions). 10x10 keeps every chunk comfortably under that on both axes.
const MATRIX_CHUNK_SIZE = 10;

interface GoogleDistanceMatrixElement {
  status: string;
  distance?: { value: number };
  duration?: { value: number };
}

interface GoogleDistanceMatrixResponse {
  status: string;
  rows?: Array<{ elements: GoogleDistanceMatrixElement[] }>;
}

/**
 * Fetches one origins-chunk x destinations-chunk sub-matrix from Google's
 * Distance Matrix API and writes it into `distancesKm`/`durationsMin` at
 * the correct global offsets.
 */
async function fetchMatrixChunk(
  originChunk: LatLng[],
  destChunk: LatLng[],
  originOffset: number,
  destOffset: number,
  distancesKm: number[][],
  durationsMin: number[][],
): Promise<void> {
  const params = new URLSearchParams({
    origins: originChunk.map((p) => `${p.lat},${p.lng}`).join("|"),
    destinations: destChunk.map((p) => `${p.lat},${p.lng}`).join("|"),
    key: env.GOOGLE_MAPS_SERVER_API_KEY,
  });

  const response = await fetch(`${DISTANCE_MATRIX_ENDPOINT}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Google Distance Matrix API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as GoogleDistanceMatrixResponse;
  if (data.status !== "OK" || !data.rows) {
    throw new Error(`Google Distance Matrix API returned status: ${data.status}`);
  }

  data.rows.forEach((row, ri) => {
    row.elements.forEach((el, ci) => {
      const globalI = originOffset + ri;
      const globalJ = destOffset + ci;
      if (el.status === "OK" && el.distance && el.duration) {
        distancesKm[globalI][globalJ] = el.distance.value / 1000;
        durationsMin[globalI][globalJ] = el.duration.value / 60;
      } else {
        distancesKm[globalI][globalJ] = Infinity;
        durationsMin[globalI][globalJ] = Infinity;
      }
    });
  });
}

/** Google Distance Matrix bills per origin×destination element, so identical requests are reused. */
const MATRIX_CACHE_TTL_SECONDS = 15 * 60;

/**
 * Travel distances/times between the collector and every stop. Cached for
 * 15 minutes, keyed by the stop coordinates and the collector's position
 * rounded to ~100 m, so reopening or refreshing "My Route" doesn't pay
 * Google again for the same (N+1)² elements.
 */
export function getRoutingMatrix(origin: LatLng, candidates: LatLng[]): Promise<RoutingMatrix> {
  const r = (n: number, d: number) => n.toFixed(d);
  const key = `matrix:${r(origin.lat, 3)},${r(origin.lng, 3)}|${candidates.map((c) => `${r(c.lat, 5)},${r(c.lng, 5)}`).join(";")}`;
  return cached(key, MATRIX_CACHE_TTL_SECONDS, () => fetchRoutingMatrix(origin, candidates));
}

async function fetchRoutingMatrix(origin: LatLng, candidates: LatLng[]): Promise<RoutingMatrix> {
  const points = [origin, ...candidates];
  if (points.length < 2) {
    return { distancesKm: [[0]], durationsMin: [[0]] };
  }

  try {
    const distancesKm: number[][] = Array(points.length).fill(0).map(() => Array(points.length).fill(0));
    const durationsMin: number[][] = Array(points.length).fill(0).map(() => Array(points.length).fill(0));

    const originChunks = chunk(points, MATRIX_CHUNK_SIZE);
    const destChunks = chunk(points, MATRIX_CHUNK_SIZE);

    await Promise.all(
      originChunks.flatMap((originChunk, oi) =>
        destChunks.map((destChunk, di) =>
          fetchMatrixChunk(
            originChunk,
            destChunk,
            oi * MATRIX_CHUNK_SIZE,
            di * MATRIX_CHUNK_SIZE,
            distancesKm,
            durationsMin,
          ),
        ),
      ),
    );

    return { distancesKm, durationsMin };
  } catch (error) {
    logger.error(
      { err: error },
      "Failed to fetch routing matrix from Google Distance Matrix API, falling back to Haversine distance",
    );
    return createHaversineFallbackMatrix(points);
  }
}
