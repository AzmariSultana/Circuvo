import { authFetch, readCsrfToken } from "./auth";
import type {
  AnalyticsRange,
  DataSharingPermissions,
  HandoverSummaryCounts,
  MunicipalCategoryRow,
  MunicipalHotspotRow,
  MunicipalInsightItem,
  MunicipalTrendPoint,
  TrendDays,
} from "./admin";

export type {
  AnalyticsRange,
  DataSharingPermissions,
  HandoverSummaryCounts,
  MunicipalCategoryRow,
  MunicipalHotspotRow,
  MunicipalInsightItem,
  MunicipalTrendPoint,
  TrendDays,
};

export interface GovernmentSharingStatus {
  cityCorporation: "DNCC" | "DSCC" | null;
  permissions: DataSharingPermissions;
  updatedAt: string;
}

export function getGovernmentSharingStatus(): Promise<GovernmentSharingStatus> {
  return authFetch<GovernmentSharingStatus>("/government/sharing-status");
}

export interface MunicipalTransferRow {
  id: string;
  code: string;
  pathway: "COMMERCIAL_DEALER" | "GOVERNMENT_HANDOVER";
  collectorName: string | null;
  collectorArea: string | null;
  receivingFacility: string;
  processingStage: "SOLD_TO_RECYCLER" | "AGGREGATED_TRADED" | "GOVERNMENT_COLLECTION";
  primaryMaterial: string;
  materials: { material: string; weightKg: number }[];
  totalWeightKg: number;
  amountBdt: number | null;
  status: import("./launch").HandoverStatus;
  createdAt: string;
  reviewedAt: string | null;
}

export interface GovernmentOverview {
  meta: {
    city: "ALL" | "DNCC" | "DSCC";
    range: AnalyticsRange;
    periodStart: string | null;
    periodEnd: string;
    generatedAt: string;
  };
  permissions: DataSharingPermissions;
  participatingHouseholds: number;
  registeredCityHouseholds: number;
  totalPickupsRequested: number;
  completedPickups: number;
  cancelledPickups: number;
  inFlightPickups: number;
  pendingPickups: number;
  completionRatePercent: number;
  avgCompletionHours: number | null;
  avgPickupsPerHousehold: number;
  activeAreasCount?: number;
  authorizedFacilitiesCount?: number;
  approvedRecyclersCount?: number;
  approvedScrapDealersCount?: number;
  activeProgramsCount?: number;
  completedProgramsCount?: number;
  programTargetKg?: number;
  programCollectedKg?: number;
  totalWasteRecoveredKg?: number;
  avgWeightPerPickupKg?: number;
  landfillDivertedKg?: number;
  approvedCollectors?: number;
  avgCollectorRating?: number | null;
  collectorRatingCount?: number;
  collectorStockOnHandKg?: number;
  pendingHandoversCount?: number;
  pendingHandoversKg?: number;
  acceptedHandoversCount?: number;
  acceptedHandoversKg?: number;
  dealerTransfersPendingCount?: number;
  dealerTransfersPendingKg?: number;
  dealerTransfersAcceptedCount?: number;
  dealerTransfersAcceptedKg?: number;
  dealerTransfersValueBdt?: number;
  verifiedRecycledKg?: number;
  aggregatedTradedKg?: number;
  totalVerifiedTransfersCount?: number;
  totalVerifiedTransfersKg?: number;
  recentTransfers?: MunicipalTransferRow[];
  showCollectorDetails: boolean;
}

export function getGovernmentOverview(range: AnalyticsRange = "all"): Promise<GovernmentOverview> {
  const qs = new URLSearchParams();
  qs.set("range", range);
  return authFetch<GovernmentOverview>(`/government/overview?${qs.toString()}`);
}

export function getGovernmentTrends(trendDays: TrendDays = 30): Promise<{
  trendDays: TrendDays;
  trends: MunicipalTrendPoint[];
}> {
  return authFetch<{ trendDays: TrendDays; trends: MunicipalTrendPoint[] }>(
    `/government/trends?trendDays=${trendDays}`,
  );
}

export interface GovernmentCategoriesResponse {
  meta: {
    city: "ALL" | "DNCC" | "DSCC";
    range: AnalyticsRange;
    periodStart: string | null;
    periodEnd: string;
    generatedAt: string;
  };
  categories: MunicipalCategoryRow[];
  impact: {
    totalWasteRecoveredKg: number;
    landfillDivertedKg: number;
    avgWeightPerPickupKg: number;
    completedPickups: number;
    inFlightPickups: number;
    cancelledPickups: number;
    completionRatePercent: number;
  };
}

export function getGovernmentCategories(
  range: AnalyticsRange = "all",
): Promise<GovernmentCategoriesResponse> {
  return authFetch<GovernmentCategoriesResponse>(`/government/categories?range=${range}`);
}

export function getGovernmentHotspots(range: AnalyticsRange = "all", category?: string): Promise<{
  meta: GovernmentOverview["meta"];
  hotspots: MunicipalHotspotRow[];
}> {
  const cat = category && category !== "ALL" ? `&category=${encodeURIComponent(category)}` : "";
  return authFetch<{ meta: GovernmentOverview["meta"]; hotspots: MunicipalHotspotRow[] }>(
    `/government/hotspots?range=${range}${cat}`,
  );
}

export function getGovernmentInsights(range: AnalyticsRange = "all"): Promise<{
  insightItems: MunicipalInsightItem[];
}> {
  return authFetch<{ insightItems: MunicipalInsightItem[] }>(
    `/government/insights?range=${range}`,
  );
}

export interface GovernmentReportResponse {
  meta: GovernmentOverview["meta"];
  permissions: DataSharingPermissions;
  participation?: {
    participatingHouseholds: number;
    registeredCityHouseholds: number;
    avgPickupsPerHousehold: number;
  };
  operations?: {
    totalPickupsRequested: number;
    completedPickups: number;
    cancelledPickups: number;
    inFlightPickups: number;
    completionRatePercent: number;
    avgCompletionHours: number | null;
  };
  thisMonth?: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg?: number;
    acceptedHandoversKg?: number;
  };
  allTime?: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg?: number;
    acceptedHandoversKg?: number;
  };
  recovery?: {
    totalWasteRecoveredKg: number;
    avgWeightPerPickupKg: number;
    landfillDivertedKg: number;
  };
  categories?: MunicipalCategoryRow[];
  collectors?: {
    approvedCollectors: number;
    avgCollectorRating: number | null;
    collectorRatingCount: number;
    collectorStockOnHandKg: number;
  };
  handovers?: {
    pendingHandoversCount: number;
    pendingHandoversKg: number;
    acceptedHandoversCount: number;
    acceptedHandoversKg: number;
    rejectedHandoversCount: number;
  };
  hotspots?: MunicipalHotspotRow[];
}

export function getGovernmentReports(
  range: AnalyticsRange = "month",
): Promise<GovernmentReportResponse> {
  return authFetch<GovernmentReportResponse>(`/government/reports?range=${range}`);
}

export interface GovernmentCollectorData {
  id: string;
  name: string | null;
  phone: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  licenseNumber: string | null;
  cityCorporation: string | null;
  assignedArea: string | null;
  serviceAreaRadiusKm: number | null;
  totalCompletedPickups: number;
  currentStock: number;
  pendingHandovers: number | null;
  acceptedHandovers: number | null;
  status: "ACTIVE" | "BANNED";
}

export function getGovernmentCollectors(params?: {
  cursor?: string;
  limit?: number;
  search?: string;
}): Promise<{
  collectors: GovernmentCollectorData[];
  nextCursor: string | null;
  handoversShared: boolean;
}> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return authFetch<{
    collectors: GovernmentCollectorData[];
    nextCursor: string | null;
    handoversShared: boolean;
  }>(`/government/collectors${query ? `?${query}` : ""}`);
}

export interface GovernmentHandoverItem {
  id: string;
  status: import("./launch").HandoverStatus;
  totalWeightKg: number;
  materials: { material: string; weightKg: number }[];
  rejectionReason?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  collector: {
    id: string;
    fullName: string | null;
    cityCorporation: string | null;
    collectorProfile: {
      serviceArea: string | null;
    } | null;
  };
}

export function getGovernmentHandovers(params?: {
  cursor?: string;
  limit?: number;
  status?: "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";
}): Promise<{
  handovers: GovernmentHandoverItem[];
  nextCursor: string | null;
  handoversEnabled: boolean;
  collectorDetailsShared: boolean;
  summary?: HandoverSummaryCounts;
}> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  const query = qs.toString();
  return authFetch<{
    handovers: GovernmentHandoverItem[];
    nextCursor: string | null;
    handoversEnabled: boolean;
    collectorDetailsShared: boolean;
    summary?: HandoverSummaryCounts;
  }>(`/handovers${query ? `?${query}` : ""}`);
}

export function acceptGovernmentHandover(id: string): Promise<unknown> {
  return authFetch<unknown>(`/handovers/${id}/accept`, {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function rejectGovernmentHandover(id: string, reason: string): Promise<unknown> {
  return authFetch<unknown>(`/handovers/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface GovernmentProgramItem {
  id: string;
  title: string;
  description: string | null;
  agency: string;
  cityCorporation: "DNCC" | "DSCC" | null;
  targetArea: string;
  targetWeightKg: number;
  collectedWeightKg: number;
  status: "PLANNED" | "ONGOING" | "COMPLETED" | string;
  startDate: string;
  endDate: string;
  createdAt: string;
}

export function getGovernmentPrograms(): Promise<{ programs: GovernmentProgramItem[] }> {
  return authFetch<{ programs: GovernmentProgramItem[] }>("/government/programs");
}

export function createGovernmentProgram(input: {
  title: string;
  description?: string;
  agency: string;
  targetArea: string;
  targetWeightKg: number;
  status?: "PLANNED" | "ONGOING" | "COMPLETED";
  startDate?: string;
  endDate?: string;
  categories?: string[];
  partnerIds?: string[];
}): Promise<{ program: GovernmentProgramItem }> {
  return authFetch<{ program: GovernmentProgramItem }>("/government/programs", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface AuthorizedFacilityItem {
  id: string;
  name: string;
  type: string;
  tradeLicenseNumber: string;
  serviceArea: string;
  address: string;
  cityCorporation: "DNCC" | "DSCC" | null;
  acceptedCategories: string[];
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
}

export function getGovernmentFacilities(): Promise<{ facilities: AuthorizedFacilityItem[] }> {
  return authFetch<{ facilities: AuthorizedFacilityItem[] }>("/government/facilities");
}
