import { authFetch, readCsrfToken } from "./auth";
import type { OfferStatus } from "@/lib/offerStatus";
import type { VehicleType } from "@/lib/vehicleType";
import type { WasteCategory } from "@/lib/wasteCategories";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

function buildPaginationQuery(params?: { cursor?: string; limit?: number }): string {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return query ? `?${query}` : "";
}

export type PickupStatus = "PENDING"  | "ASSIGNED"
  | "EN_ROUTE"
  | "ARRIVED"
  | "VERIFYING_WEIGHTS"
  | "COMPLETED"
  | "CANCELLED";

export interface CollectorLocation {
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface TrackedCollector {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  vehicleType: VehicleType | null;
  vehicleNumber?: string | null;
  /** A Cloudinary public_id, not a full URL; resolve via `resolveAvatarUrl` before rendering. */
  avatarUrl: string | null;
  averageRating?: number | null;
  totalRatings?: number;
  completedPickups?: number;
}

export interface PickupTracking {
  pickupRequestId: string;
  status: PickupStatus;
  handoverVerified?: boolean;
  pickupLocation: { lat: number; lng: number } | null;
  collectorLocation: CollectorLocation | null;
  collector: TrackedCollector | null;
}

export function getPickupTracking(pickupRequestId: string): Promise<PickupTracking> {
  return authFetch<PickupTracking>(`/pickups/${encodeURIComponent(pickupRequestId)}/tracking`, {
    method: "GET",
  });
}

interface PickupRequestItem {
  id: string;
  category: WasteCategory;
  quantity?: number;
  quantityUnit?: string;
  exactWeightKg: number | null;
  /** Set by the collector when weighing: A clean/sorted, B normal, C dirty/mixed. */
  grade?: "A" | "B" | "C" | null;
  /** Material key ("METAL" or "METAL_COPPER"): offer rates, weights and photos are keyed by this. */
  materialKey?: string;
}

export interface PickupRequestSummary {
  id: string;
  requesterId: string;
  assignedCollectorId: string | null;
  items: PickupRequestItem[];
  pickupDate: string;
  status: PickupStatus;
  placeId: string | null;
  pickupFormattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
  handoverCode?: string | null;
  handoverVerified?: boolean;
  handoverVerifiedAt?: string | null;
  /** Placed by the call center for a caller: no doorstep code, phone the household instead. */
  placedByCallCenter?: boolean;
  scalePhotoUrls?: Record<string, string> | null;
  preferredCollectorIds: string[];
  isExclusiveToPreferred: boolean;
  photoUrls: string[];
  aiConditionReport?: {
    objectType: string | null;
    visualCondition: string | null;
    visibleDamage: string | null;
    aiSummary: string | null;
  } | null;
  wasteDescription: string | null;
  bidAmountsPerKg: Record<string, number> | null;
  /** Straight-line distance in km between collector's base area and pickup location, when available. */
  distanceKm?: number | null;
  /** Whether the requesting collector already has an offer on this pickup. Only meaningful on collector-facing endpoints like /pickups/open. */
  hasSubmittedOffer: boolean;
  hasRating: boolean;
  /** The household's own entered weight estimate for the whole pickup, not broken down per item. */
  estimatedMinKg: number | null;
  estimatedMaxKg: number | null;
  weightRejectionCount?: number;
  lastWeightRejectionReason?: string | null;
  lastWeightRejectedAt?: string | null;
  hasPayment?: boolean;
  /** Collector reported paying cash; waiting for the household to confirm. */
  cashAwaitingConfirmation?: boolean;
  createdAt: string;
  updatedAt: string;
  requester?: {
    fullName: string;
    phone: string | null;
    avatarUrl: string | null;
  } | null;
  collector?: {
    id?: string | null;
    fullName: string;
    avatarUrl: string | null;
    phone: string | null;
    email: string | null;
    vehicleType: VehicleType | null;
    vehicleNumber?: string | null;
    averageRating?: number | null;
    totalRatings?: number;
    canRequestAgain?: boolean;
  } | null;
  /** Set when the collector stopped this pickup instead of completing it; cleared once they resume. */
  stoppedAt?: string | null;
  /** The most recent time a collector stopped this pickup, whether or not it's still unresolved. */
  latestStopReason?: {
    reason: PickupStopReason;
    customReason: string | null;
    createdAt: string;
  } | null;
}

export interface WeightRangeFormatOptions {
  /** App locale ("bn" | "en"): picks Bangla digits and unit words. */
  locale?: string;
  intlLocale?: string;
  unitKg?: string;
  translateUnit?: (unit: string) => string;
}

export function formatEstimatedWeightRange(
  minKg: number | null,
  maxKg: number | null,
  items?: { quantity?: number | null; quantityUnit?: string | null; exactWeightKg?: number | null }[],
  opts?: WeightRangeFormatOptions,
): string | null {
  const bn = opts?.locale === "bn";
  const nf = new Intl.NumberFormat(opts?.intlLocale ?? (bn ? "bn-BD" : "en-US"), { maximumFractionDigits: 2 });
  const unitKg = opts?.unitKg ?? (bn ? "কেজি" : "kg");
  const BN_UNITS: Record<string, string> = { kg: "কেজি", bags: "বস্তা", boxes: "বাক্স", pieces: "টি" };
  const translateUnit = opts?.translateUnit ?? ((u: string) => (bn ? BN_UNITS[u] ?? u : u));
  const parts: string[] = [];
  let hasNonKg = false;
  const unitCounts: Record<string, number> = {};
  let totalCalculatedKg = 0;
  let hasCalculatedKg = false;

  if (items && items.length > 0) {
    for (const item of items) {
      if (typeof item.exactWeightKg === "number") {
        totalCalculatedKg += item.exactWeightKg;
        hasCalculatedKg = true;
      } else if (item.quantityUnit === "kg" && typeof item.quantity === "number") {
        totalCalculatedKg += item.quantity;
        hasCalculatedKg = true;
      } else if (typeof item.exactWeightKg !== "number" && item.quantityUnit && item.quantityUnit !== "kg") {
        hasNonKg = true;
        if (item.quantity) {
          unitCounts[item.quantityUnit] = (unitCounts[item.quantityUnit] || 0) + item.quantity;
        }
      }
    }
  }

  if (hasCalculatedKg) {
    parts.push(`${nf.format(totalCalculatedKg)} ${unitKg}`);
  } else if (!hasNonKg && minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
    parts.push(
      minKg === maxKg
        ? `${nf.format(minKg)} ${unitKg}`
        : `${nf.format(minKg)}-${nf.format(maxKg)} ${unitKg}`,
    );
  }

  if (hasNonKg) {
    for (const [unit, qty] of Object.entries(unitCounts)) {
      // English singular for exactly one ("1 bag"); Bangla uses the same word.
      const EN_ONE: Record<string, string> = { bags: "bag", boxes: "box", pieces: "piece" };
      const name = !bn && qty === 1 && !opts?.translateUnit ? (EN_ONE[unit] ?? unit) : translateUnit(unit);
      parts.push(`${nf.format(qty)} ${name}`);
    }
  }

  if (parts.length > 0) {
    return parts.join(", ");
  }

  if (!items && minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
    return minKg === maxKg
      ? `${nf.format(minKg)} ${unitKg}`
      : `${nf.format(minKg)}-${nf.format(maxKg)} ${unitKg}`;
  }

  return null;
}

export function listPickups(params?: { cursor?: string; limit?: number }): Promise<PaginatedResult<PickupRequestSummary>> {
  return authFetch(`/pickups${buildPaginationQuery(params)}`, { method: "GET" });
}

interface WeightRecordSnapshot {
  estimatedMinKg: number;
  estimatedMaxKg: number;
  exactWeightKg: number | null;
  scalePhotoUrls?: Record<string, string> | null;
  loggedAt: string | null;
  rejectionCount?: number;
  lastRejectionReason?: string | null;
  lastRejectedAt?: string | null;
}

export function verifyHandoverCode(
  pickupRequestId: string,
  code: string,
): Promise<{ verified: boolean; handoverVerifiedAt: string }> {
  return authFetch<{ verified: boolean; handoverVerifiedAt: string }>(
    `/pickups/${encodeURIComponent(pickupRequestId)}/verify-handover`,
    {
      method: "POST",
      body: JSON.stringify({ code }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export interface PickupRequestDetail extends PickupRequestSummary {
  weightRecord: WeightRecordSnapshot | null;
  rating?: { score: number; comment: string | null; createdAt: string } | null;
  pointsEarned?: number | null;
}

export function getPickupDetail(pickupRequestId: string): Promise<{ pickup: PickupRequestDetail }> {
  return authFetch<{ pickup: PickupRequestDetail }>(`/pickups/${encodeURIComponent(pickupRequestId)}`, {
    method: "GET",
  });
}

export function ratePickup(pickupRequestId: string, score: number, comment?: string): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/pickups/${encodeURIComponent(pickupRequestId)}/rate`, {
    method: "POST",
    body: JSON.stringify({ score, comment }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface CreatePickupRequestInput {
  items: { category: WasteCategory; materialKey?: string; quantity?: number; quantityUnit?: string; exactWeightKg?: number }[];
  /** DNCC / DSCC when the household chose one; the server otherwise uses the address or their saved one. */
  cityCorporation?: "DNCC" | "DSCC";
  pickupDate: string;
  placeId?: string;
  /** Typed address (house, road, area, landmark) + the GPS/map pin. */
  formattedAddress: string;
  latitude: number;
  longitude: number;
  serviceArea?: string;
  preferredCollectorIds?: string[];
  wasteAnalysisId?: string;
  photoUrls?: string[];
  wasteDescription?: string;
}

export interface MarketPrice {
  category: WasteCategory;
  pricePerKgMin: number;
  pricePerKgMax: number;
}

/** Today's per-kg prices set by admin (public, cached). */
export function getMarketPrices(): Promise<{ prices: MarketPrice[] }> {
  return authFetch<{ prices: MarketPrice[] }>("/landing/market-prices", { method: "GET" });
}

export function createPickupRequest(input: CreatePickupRequestInput): Promise<{ pickup: PickupRequestDetail }> {
  return authFetch<{ pickup: PickupRequestDetail }>("/pickups", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function cancelPickupRequest(pickupRequestId: string): Promise<{ pickup: PickupRequestSummary }> {
  return authFetch<{ pickup: PickupRequestSummary }>(`/pickups/${encodeURIComponent(pickupRequestId)}/cancel`, {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function reschedulePickupRequest(pickupRequestId: string, pickupDate: string): Promise<{ pickup: PickupRequestSummary }> {
  return authFetch<{ pickup: PickupRequestSummary }>(`/pickups/${encodeURIComponent(pickupRequestId)}/reschedule`, {
    method: "POST",
    body: JSON.stringify({ pickupDate }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export type PickupStopReason =
  | "UNABLE_TO_COMPLETE"
  | "CUSTOMER_UNAVAILABLE"
  | "VEHICLE_PROBLEM"
  | "EMERGENCY"
  | "ROUTE_SCHEDULING_ISSUE"
  | "OTHER";

/** Collector pauses a pickup they can't complete right now; it stays assigned to them, the household is notified with the reason, and the reason is logged for admin review. */
export function stopPickupRequest(
  pickupRequestId: string,
  data: { reason: PickupStopReason; customReason?: string },
): Promise<{ pickup: PickupRequestSummary }> {
  return authFetch<{ pickup: PickupRequestSummary }>(`/pickups/${encodeURIComponent(pickupRequestId)}/stop`, {
    method: "POST",
    body: JSON.stringify(data),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface CollectorRepeatPreview {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  vehicleType: VehicleType | null;
  vehicleNumber: string | null;
  averageRating: number | null;
  totalRatings: number;
  completedPickups: number;
  available: boolean;
}

export function getPreferredCollector(collectorId: string): Promise<{ collector: CollectorRepeatPreview }> {
  return authFetch<{ collector: CollectorRepeatPreview }>(
    `/pickups/preferred-collector/${encodeURIComponent(collectorId)}`,
    { method: "GET" },
  );
}

export interface ConfirmWeightsResponse {
  pickup: {
    id: string;
    status: PickupStatus;
    completedAt: string;
    hasPayment: boolean;
  };
  paymentMethod: "COD" | null;
  amount: number;
}

export function confirmPickupWeights(
  pickupRequestId: string,
  cashReceived: boolean,
): Promise<ConfirmWeightsResponse> {
  return authFetch<ConfirmWeightsResponse>(
    `/pickups/${encodeURIComponent(pickupRequestId)}/confirm-weights`,
    {
      method: "POST",
      body: JSON.stringify({ cashReceived }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export function openPickupToAll(pickupRequestId: string): Promise<{ pickup: PickupRequestSummary }> {
  return authFetch<{ pickup: PickupRequestSummary }>(
    `/pickups/${encodeURIComponent(pickupRequestId)}/open-to-all`,
    {
      method: "POST",
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export function listOpenPickups(): Promise<{ pickups: PickupRequestSummary[] }> {
  return authFetch<{ pickups: PickupRequestSummary[] }>("/pickups/open", { method: "GET" });
}

export function listAssignedPickups(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<PickupRequestSummary>> {
  return authFetch(`/pickups/assigned${buildPaginationQuery(params)}`, { method: "GET" });
}

export function listCollectorHistory(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<PickupRequestSummary>> {
  return authFetch(`/pickups/collector-history${buildPaginationQuery(params)}`, { method: "GET" });
}

export interface PickupOffer {
  id: string;
  pickupRequestId: string;
  bidAmount: number;
  bidAmountsPerKg?: Record<string, number> | null;
  /** Low-high BDT the household can expect, computed by the server from the rates. */
  estimatedTotal?: { min: number; max: number };
  message: string | null;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
  collector: {
    id: string;
    fullName: string;
    vehicleType: VehicleType | null;
    /** A Cloudinary public_id, not a full URL; resolve via `resolveAvatarUrl` before rendering. */
    avatarUrl: string | null;
    averageRating?: number | null;
    totalRatings?: number;
  };
}

export function getPickupOffers(
  pickupRequestId: string,
  params?: { cursor?: string; limit?: number },
): Promise<PaginatedResult<PickupOffer>> {
  return authFetch(
    `/pickups/${encodeURIComponent(pickupRequestId)}/offers${buildPaginationQuery(params)}`,
    { method: "GET" },
  );
}

export function ignorePickupRequest(pickupRequestId: string): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/pickups/${encodeURIComponent(pickupRequestId)}/ignore`, {
    method: "POST",
  });
}
