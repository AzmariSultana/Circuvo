import { authFetch } from "./auth";

export interface GovernmentOverview {
  totalHouseholds: number;
  totalCollectors: number;
  activePickups: number;
  completedPickups: number;
  totalPickups: number;
  recyclingRate: number;
  totalWasteCollected: number;
  averageHouseholdRating: number;
  averageCollectorRating: number;
}

export function getGovernmentOverview(): Promise<GovernmentOverview> {
  return authFetch<GovernmentOverview>("/government/overview");
}

export interface WasteTrend {
  date: string;
  count: number;
}

export function getGovernmentTrends(): Promise<{ trends: WasteTrend[] }> {
  return authFetch<{ trends: WasteTrend[] }>("/government/trends");
}

export interface WasteCategoryCount {
  category: string;
  count: number;
}

export function getGovernmentCategories(): Promise<{ categories: WasteCategoryCount[] }> {
  return authFetch<{ categories: WasteCategoryCount[] }>("/government/categories");
}

export interface WasteHotspot {
  area: string;
  count: number;
}

export function getGovernmentHotspots(): Promise<{ hotspots: WasteHotspot[] }> {
  return authFetch<{ hotspots: WasteHotspot[] }>("/government/hotspots");
}
