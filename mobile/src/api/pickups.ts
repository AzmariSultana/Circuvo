import { request } from "./client";
import type { Paginated, PageParams, VehicleType } from "./types";

export type WasteCategory = "PLASTIC" | "PAPER" | "ORGANIC" | "GLASS" | "METAL" | "ELECTRONIC" | "MIXED" | "OTHER";

export type PickupStatus =
  | "PENDING"
  | "ASSIGNED"
  | "EN_ROUTE"
  | "ARRIVED"
  | "VERIFYING_WEIGHTS"
  | "COMPLETED"
  | "CANCELLED";

export type PickupStopReason =
  | "UNABLE_TO_COMPLETE"
  | "CUSTOMER_UNAVAILABLE"
  | "VEHICLE_PROBLEM"
  | "EMERGENCY"
  | "ROUTE_SCHEDULING_ISSUE"
  | "OTHER";

export interface PickupItem {
  id: string;
  category: WasteCategory;
  /** Material key: offer rates and weights are keyed by this ("METAL" or "METAL_COPPER"). */
  materialKey?: string;
  quantity?: number;
  quantityUnit?: string;
  exactWeightKg: number | null;
}

export interface PickupSummary {
  id: string;
  requesterId: string;
  assignedCollectorId: string | null;
  items: PickupItem[];
  pickupDate: string;
  status: PickupStatus;
  placeId: string;
  pickupFormattedAddress: string;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
  photoUrls: string[];
  wasteDescription: string | null;
  bidAmountsPerKg: Record<string, number> | null;
  hasSubmittedOffer: boolean;
  hasRating: boolean;
  estimatedMinKg: number | null;
  estimatedMaxKg: number | null;
  hasPayment?: boolean;
  /** Collector reported paying cash; waiting for the household to confirm. */
  cashAwaitingConfirmation?: boolean;
  createdAt: string;
  updatedAt: string;
  requester?: { fullName: string; phone: string | null; avatarUrl: string | null } | null;
  collector?: {
    fullName: string;
    avatarUrl: string | null;
    phone: string | null;
    email: string | null;
    vehicleType: VehicleType | null;
  } | null;
  /** Scale-reading photo per item key, taken by the collector at weighing. */
  scalePhotoUrls?: Record<string, string> | null;
  /** The 4-digit doorstep code, shown to the household only once the collector has arrived. */
  handoverCode?: string | null;
  /** Doorstep code confirmed (or not needed, for phone orders). */
  handoverVerified?: boolean;
  /** Placed by the call center for a caller: no doorstep code, phone the household instead. */
  placedByCallCenter?: boolean;
  stoppedAt?: string | null;
  latestStopReason?: { reason: PickupStopReason; customReason: string | null; createdAt: string } | null;
}

export interface PickupDetail extends PickupSummary {
  weightRecord: { estimatedMinKg: number; estimatedMaxKg: number; exactWeightKg: number | null; loggedAt: string | null } | null;
  rating?: { score: number; comment: string | null; createdAt: string } | null;
  pointsEarned?: number | null;
}

export interface PickupOffer {
  id: string;
  pickupRequestId: string;
  bidAmount: number;
  bidAmountsPerKg?: Record<string, number> | null;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  createdAt: string;
  collector: { id: string; fullName: string; vehicleType: VehicleType | null; avatarUrl: string | null };
}

export interface PickupTracking {
  pickupRequestId: string;
  status: PickupStatus;
  pickupLocation: { lat: number; lng: number };
  collectorLocation: { lat: number; lng: number; updatedAt: string } | null;
  collector: { id: string; fullName: string; phone: string | null; vehicleType: VehicleType | null; avatarUrl: string | null } | null;
}

export interface PickupReminder {
  hasPattern: boolean;
  averageIntervalDays: number | null;
  daysSinceLastPickup: number | null;
  isDue: boolean;
  message: string | null;
}

export interface CreatePickupInput {
  items: { category: WasteCategory; materialKey?: string; quantity?: number; quantityUnit?: string }[];
  cityCorporation?: "DNCC" | "DSCC";
  pickupDate: string;
  placeId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  photoUrls: string[];
  wasteDescription?: string;
  /** Links a Vision AI scan; its photos can be reused in photoUrls. */
  wasteAnalysisId?: string;
  /** Offer the pickup to these collectors first (1–5). */
  preferredCollectorIds?: string[];
}

const id = encodeURIComponent;

// Household
export const listPickups = (params?: PageParams) => request<Paginated<PickupSummary>>("/pickups", { query: { ...params } });
export const getPickup = (pickupId: string) => request<{ pickup: PickupDetail }>(`/pickups/${id(pickupId)}`);
export const getPickupOffers = (pickupId: string, params?: PageParams) =>
  request<Paginated<PickupOffer>>(`/pickups/${id(pickupId)}/offers`, { query: { ...params } });
export const getPickupTracking = (pickupId: string) => request<PickupTracking>(`/pickups/${id(pickupId)}/tracking`);
export const getPickupReminder = () => request<PickupReminder>("/pickups/reminders/summary");
export const createPickup = (input: CreatePickupInput) =>
  request<{ pickup: PickupDetail }>("/pickups", { method: "POST", body: input });
export const cancelPickup = (pickupId: string) =>
  request<{ pickup: PickupSummary }>(`/pickups/${id(pickupId)}/cancel`, { method: "POST" });
export const ratePickup = (pickupId: string, score: number, comment?: string) =>
  request<{ success: boolean }>(`/pickups/${id(pickupId)}/rate`, { method: "POST", body: { score, comment } });

// Collector
export const listOpenPickups = () => request<{ pickups: PickupSummary[] }>("/pickups/open");
export const listAssignedPickups = (params?: PageParams) =>
  request<Paginated<PickupSummary>>("/pickups/assigned", { query: { ...params } });
export const listCollectorHistory = (params?: PageParams) =>
  request<Paginated<PickupSummary>>("/pickups/collector-history", { query: { ...params } });
export const ignorePickup = (pickupId: string) =>
  request<{ success: boolean }>(`/pickups/${id(pickupId)}/ignore`, { method: "POST" });
/** Collector enters the household's 4-digit doorstep code before weighing (not needed for phone orders). */
export const verifyHandover = (pickupId: string, code: string) =>
  request<{ verified: boolean; handoverVerifiedAt: string }>(`/pickups/${id(pickupId)}/verify-handover`, { method: "POST", body: { code } });
export const stopPickup = (pickupId: string, reason: PickupStopReason, customReason?: string) =>
  request<{ pickup: PickupSummary }>(`/pickups/${id(pickupId)}/stop`, { method: "POST", body: { reason, customReason } });
