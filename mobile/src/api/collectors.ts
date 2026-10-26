import { request } from "./client";
import type { VehicleType } from "./types";

export interface CollectorListing {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  averageRating: number | null;
  totalRatings: number;
  vehicleType: VehicleType;
  serviceArea: string;
  distanceKm: number | null;
}

export interface CollectorFilters {
  vehicleType?: VehicleType;
  minRating?: number;
  sort?: "nearest" | "rating";
  /** Both required together; enables distance and "nearest" sorting. */
  lat?: number;
  lng?: number;
}

/** Verified collectors directory (public endpoint). */
export const listCollectors = (filters: CollectorFilters = {}) =>
  request<CollectorListing[]>("/collectors", { query: { ...filters } });
