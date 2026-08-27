import { authFetch } from "./auth";

export interface GovernmentOverview {
  totalHouseholds: number;
  totalCollectors: number;
  activePickups: number;
  completedPickups: number;
  totalPendingPickups: number;
  totalCancelledPickups: number;
  totalPickups: number;
  pickupCompletionRate: number;
  totalWasteCollected: number;
  averagePickupsPerHousehold: number;
  averageCollectorRating: number;
  recentPickupRequests: number;
  newUsersLast7Days: number;
  activeHouseholds: number;
  totalGreenPointsIssued: number;
  averageCompletionHours: number;
}

export function getGovernmentOverview(): Promise<GovernmentOverview> {
  return authFetch<GovernmentOverview>("/government/overview");
}

export interface WasteTrend {
  date: string;
  count: number;
  weight: number;
}

export function getGovernmentTrends(): Promise<{ trends: WasteTrend[] }> {
  return authFetch<{ trends: WasteTrend[] }>("/government/trends");
}

export interface WasteCategoryCount {
  category: string;
  count: number;
  totalWeight: number;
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

export interface SustainabilityMetrics {
  totalRecyclableMaterialsRecoveredKg: number;
  verifiedRecyclingActivities: number;
  totalGreenPointsAwarded: number;
}

export function getGovernmentSustainability(): Promise<SustainabilityMetrics> {
  return authFetch<SustainabilityMetrics>("/government/sustainability");
}

export interface GovernmentReports {
  monthly: {
    completedPickups: number;
    totalWasteCollectedKg: number;
    activeHouseholds: number;
  };
}

export function getGovernmentReports(): Promise<GovernmentReports> {
  return authFetch<GovernmentReports>("/government/reports");
}

export function getGovernmentInsights(): Promise<{ insights: string[] }> {
  return authFetch<{ insights: string[] }>("/government/insights");
}

export interface GovernmentCollectorData {
  id: string;
  name: string;
  email: string;
  phone: string;
  assignedArea: string;
  totalCompletedPickups: number;
  totalWasteCollected: number;
  currentStock: number;
  pendingHandovers: number;
  acceptedHandovers: number;
  status: string;
}

export function getGovernmentCollectors(): Promise<{ collectors: GovernmentCollectorData[] }> {
  return authFetch<{ collectors: GovernmentCollectorData[] }>("/government/collectors");
}
