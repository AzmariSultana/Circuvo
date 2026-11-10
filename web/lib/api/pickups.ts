import { authFetch, readCsrfToken } from "./auth";
import type { OfferStatus } from "@/lib/offerStatus";
import type { VehicleType } from "@/lib/vehicleType";
import type { WasteCategory } from "@/components/WasteCategorySelector";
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
  email: string;
  phone: string | null;
  vehicleType: VehicleType | null;
  vehicleNumber?: string | null;
  /** A Cloudinary public_id, not a full URL — resolve via `resolveAvatarUrl` before rendering. */
  avatarUrl: string | null;
  averageRating?: number | null;
  totalRatings?: number;
  completedPickups?: number;
}

export interface PickupTracking {
  pickupRequestId: string;
  status: PickupStatus;
  pickupLocation: { lat: number; lng: number };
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
}

export interface PickupRequestSummary {
  id: string;
  requesterId: string;
  assignedCollectorId: string | null;
  items: PickupRequestItem[];
  pickupDate: string;
  status: PickupStatus;
  placeId: string;
  pickupFormattedAddress: string;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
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
  /** Whether the requesting collector already has an offer on this pickup. Only meaningful on collector-facing endpoints like /pickups/open. */
  hasSubmittedOffer: boolean;
  hasRating: boolean;
  /** The household's own entered weight estimate for the whole pickup — not broken down per item. */
  estimatedMinKg: number | null;
  estimatedMaxKg: number | null;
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
    fullName: string;
    avatarUrl: string | null;
    phone: string | null;
    email: string | null;
    vehicleType: VehicleType | null;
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

export function formatEstimatedWeightRange(
  minKg: number | null, 
  maxKg: number | null, 
  items?: { quantity?: number | null; quantityUnit?: string | null; exactWeightKg?: number | null }[]
): string | null {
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
    parts.push(`${totalCalculatedKg} kg`);
  } else if (!hasNonKg && minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
    parts.push(minKg === maxKg ? `${minKg} kg` : `${minKg}-${maxKg} kg`);
  }

  if (hasNonKg) {
    for (const [unit, qty] of Object.entries(unitCounts)) {
      parts.push(`${qty} ${unit}`);
    }
  }

  if (parts.length > 0) {
    return parts.join(", ");
  }
  
  if (!items && minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
     return minKg === maxKg ? `${minKg} kg` : `${minKg}-${maxKg} kg`;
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
  loggedAt: string | null;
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
  items: { category: WasteCategory; quantity?: number; quantityUnit?: string; exactWeightKg?: number }[];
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

/** Collector pauses a pickup they can't complete right now — it stays assigned to them, the household is notified with the reason, and the reason is logged for admin review. */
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

export function listOpenPickups(): Promise<{ pickups: PickupRequestSummary[] }> {
  return authFetch<{ pickups: PickupRequestSummary[] }>("/pickups/open", { method: "GET" });
}

// --- Smart Pickup Reminder ---

export interface PickupReminderSummary {
  hasPattern: boolean;
  averageIntervalDays: number | null;
  lastPickupDate: string | null;
  daysSinceLastPickup: number | null;
  isDue: boolean;
  message: string | null;
}

export function getPickupReminderSummary(): Promise<PickupReminderSummary> {
  return authFetch<PickupReminderSummary>("/pickups/reminders/summary", { method: "GET" });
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
  /** Low–high ৳ the household can expect, computed by the server from the rates. */
  estimatedTotal?: { min: number; max: number };
  message: string | null;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
  collector: {
    id: string;
    fullName: string;
    vehicleType: VehicleType | null;
    /** A Cloudinary public_id, not a full URL — resolve via `resolveAvatarUrl` before rendering. */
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
