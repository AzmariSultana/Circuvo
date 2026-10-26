import { request } from "./client";
import type { PickupSummary } from "./pickups";

/** Collector route planning (server/src/routes/routes.ts). */
export interface SuggestedStop {
  sequence: number;
  distanceFromPrevKm: number;
  etaMinutes: number;
  pickup: PickupSummary;
}

export interface SuggestedRoute {
  origin: { lat: number; lng: number };
  stops: SuggestedStop[];
  /** Open requests near the route the collector could bid on. */
  nearbyOpenPickups: PickupSummary[];
  /** Assigned pickups scheduled for later days. */
  upcomingPickups: PickupSummary[];
}

export interface ActiveRoute {
  id: string;
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
  startedAt: string;
  stops: { sequence: number; status: "QUEUED" | "VISITED" | "SKIPPED"; pickup: PickupSummary }[];
}

export const getSuggestedRoute = () => request<SuggestedRoute>("/routes/suggested");
export const getActiveRoute = () => request<{ routePlan: ActiveRoute | null }>("/routes/active");
export const startRoute = (pickupRequestIds: string[]) =>
  request<{ routePlanId: string; firstPickupRequestId: string | null }>("/routes/start", {
    method: "POST",
    body: { pickupRequestIds },
  });
