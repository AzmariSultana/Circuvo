export interface LatLng {
  lat: number;
  lng: number;
}

/** Dhaka city centre — default view before we know where the user is. */
export const DHAKA_CENTER: LatLng = { lat: 23.8103, lng: 90.4125 };

const EARTH_RADIUS_KM = 6371;
// Dhaka streets are far from straight lines; ~1.35× is a typical detour factor.
const ROAD_DETOUR_FACTOR = 1.35;
// Average rickshaw-van / small-vehicle speed in city traffic.
const CITY_SPEED_KMH = 15;

function straightLineKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Free road-distance estimate (no routing API): straight line × detour factor.
 * shortcut: estimate only; set NEXT_PUBLIC_OSRM_URL (self-hosted OSRM) for real road routes.
 */
export function estimateTrip(points: LatLng[]): { km: number; minutes: number } {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += straightLineKm(points[i - 1], points[i]) * ROAD_DETOUR_FACTOR;
  return { km, minutes: (km / CITY_SPEED_KMH) * 60 };
}

export interface GeoFormatOptions {
  /** App locale ("bn" | "en"): picks Bangla digits and unit words. */
  locale?: string;
  intlLocale?: string;
  unitKm?: string;
  unitMin?: string;
  unitHr?: string;
}

export function formatKm(km: number, opts?: GeoFormatOptions): string {
  const bn = opts?.locale === "bn";
  const intlLocale = opts?.intlLocale ?? (bn ? "bn-BD" : "en-US");
  const unitKm = opts?.unitKm ?? (bn ? "কিমি" : "km");
  const formatted = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(km);
  return `${formatted} ${unitKm}`;
}

export function formatMinutes(minutes: number, opts?: GeoFormatOptions): string {
  const bn = opts?.locale === "bn";
  const intlLocale = opts?.intlLocale ?? (bn ? "bn-BD" : "en-US");
  const unitMin = opts?.unitMin ?? (bn ? "মিনিট" : "min");
  const unitHr = opts?.unitHr ?? (bn ? "ঘণ্টা" : "hr");
  const nf = new Intl.NumberFormat(intlLocale);
  const m = Math.max(1, Math.round(minutes));
  return m < 60
    ? `${nf.format(m)} ${unitMin}`
    : `${nf.format(Math.floor(m / 60))} ${unitHr} ${nf.format(m % 60)} ${unitMin}`;
}

/** Asks the browser for the device position (free GPS, no API). */
export function getDeviceLocation(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("UNSUPPORTED"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? "DENIED" : "UNAVAILABLE")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}
