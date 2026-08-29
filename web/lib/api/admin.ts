import { authFetch, readCsrfToken } from "./auth";
import type { AuthUser } from "./auth";
import type { VerificationStatus } from "./users";
import type { PaginatedResult } from "@/hooks/useCursorPagination";
import type { WasteCategoryCount, SustainabilityMetrics } from "./government";

function buildPaginationQuery(params?: { cursor?: string; limit?: number }): string {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return query ? `?${query}` : "";
}

export interface PublicCollectorProfile {
  vehicleType: string;
  vehicleNumber: string;
  licenseNumber: string;
  nidNumber: string;
  serviceArea: string;
  serviceAreaPlaceId: string | null;
  serviceAreaLatitude: number | null;
  serviceAreaLongitude: number | null;
  serviceAreaRadiusKm: number | null;
  verificationStatus: VerificationStatus;
  verificationRejectionReason: string | null;
  averageRating: number | null;
  totalRatings: number;
}

export interface CollectorProfileUpdateRequest {
  id: string;
  collectorId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedChanges: Record<string, any>;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CollectorWithUser extends PublicCollectorProfile {
  complaintCount: number;
  user: Pick<AuthUser, "id" | "email" | "phone" | "fullName" | "avatarUrl"> & {
    isBanned: boolean;
    bannedAt: string | null;
    createdAt: string;
    cityCorporation?: string | null;
  };
  pendingProfileUpdate: CollectorProfileUpdateRequest | null;
}

export function getCollectors(params?: {
  cursor?: string;
  limit?: number;
  search?: string;
  verificationStatus?: VerificationStatus;
  isBanned?: boolean;
}): Promise<PaginatedResult<CollectorWithUser>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.verificationStatus) qs.set("verificationStatus", params.verificationStatus);
  if (params?.isBanned !== undefined) qs.set("isBanned", String(params.isBanned));
  const query = qs.toString();
  return authFetch(`/admin/collectors${query ? `?${query}` : ""}`);
}

export function banCollector(id: string, action: "BAN" | "UNBAN"): Promise<{ user: { id: string; isBanned: boolean; bannedAt: string | null } }> {
  return authFetch(`/admin/collectors/${id}/ban`, {
    method: "POST",
    body: JSON.stringify({ action }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface AdminOverview {
  activeRoutes: number;
  pendingPickups: number;
  completedPickupsToday: number;
  pendingCollectors: number;
  pendingWasteAnalysisReviews: number;
}

export function getOverview(): Promise<AdminOverview> {
  return authFetch<AdminOverview>("/admin/overview");
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface AdminOverviewTrends {
  pickupsCompleted: TrendPoint[];
  complaintsFiled: TrendPoint[];
}

export function getOverviewTrends(): Promise<AdminOverviewTrends> {
  return authFetch<AdminOverviewTrends>("/admin/overview-trends");
}

export interface MarketPriceRange {
  min: number;
  max: number;
}

export function getMarketPrices(): Promise<{ prices: Record<string, MarketPriceRange> }> {
  return authFetch<{ prices: Record<string, MarketPriceRange> }>("/admin/market-prices");
}

export function updateMarketPrice(
  category: string,
  pricePerKgMin: number,
  pricePerKgMax: number,
): Promise<{ price: { category: string; pricePerKgMin: number; pricePerKgMax: number } }> {
  return authFetch<{ price: { category: string; pricePerKgMin: number; pricePerKgMax: number } }>(
    `/admin/market-prices/${category}`,
    {
      method: "PATCH",
      body: JSON.stringify({ pricePerKgMin, pricePerKgMax }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export function verifyCollector(id: string, action: "APPROVE" | "REJECT", rejectionReason?: string): Promise<{ collector: CollectorWithUser }> {
  return authFetch<{ collector: CollectorWithUser }>(`/admin/collectors/${id}/verify`, {
    method: "PATCH",
    body: JSON.stringify({ action, rejectionReason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function reviewProfileUpdate(
  collectorId: string,
  requestId: string,
  action: "APPROVE" | "REJECT"
): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/admin/collectors/${collectorId}/profile-updates/${requestId}`, {
    method: "POST",
    body: JSON.stringify({ action }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

import type { Complaint } from "./complaints";

export function getAllComplaints(params?: {
  cursor?: string;
  limit?: number;
  status?: string;
  search?: string;
}): Promise<PaginatedResult<Complaint>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return authFetch(`/admin/complaints${query ? `?${query}` : ""}`);
}

export function updateComplaintStatus(
  id: string,
  status: string,
  resolutionNotes?: string,
): Promise<{ complaint: Complaint }> {
  return authFetch<{ complaint: Complaint }>(`/admin/complaints/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, resolutionNotes }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface WasteAnalysisReport {
  id: string;
  pickupRequestId: string | null;
  requesterId: string;
  photoUrls: string[];
  description: string | null;
  visualCondition: string | null;
  visibleDamage: string | null;
  objectType: string | null;
  suggestedCategory: string | null;
  confidence: number | null;
  aiSummary: string | null;
  estimatedValueBasis: string | null;
  estimatedScrapValue: number | null;
  estimatedValueMin: number | null;
  estimatedValueMax: number | null;
  isRecyclable: boolean | null;
  recyclabilityLevel: string | null;
  recyclabilityReason: string | null;
  preparationTip: string | null;
  environmentalImpactStatement: string | null;
  estimatedCo2BenefitKg: number | null;
  estimatedLandfillDiversionKg: number | null;
  needsAdminReview: boolean;
  reviewReason: string | null;
  reviewStatus: "PENDING" | "REVIEWED" | "DISMISSED";
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  requester: Pick<AuthUser, "id" | "fullName" | "email"> & { role: string };
  pickupRequest: { id: string; status: string; pickupDate: string; pickupFormattedAddress: string } | null;
  reviewedByAdmin: { id: string; fullName: string } | null;
}

export function getWasteAnalysisReports(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<WasteAnalysisReport>> {
  return authFetch(`/admin/waste-analysis-reports${buildPaginationQuery(params)}`);
}

export interface WasteAnalysisSummaryBucket {
  byCategory: Record<string, number>;
  byCondition: Record<string, number>;
  byRecyclabilityLevel: Record<string, number>;
}

export type WasteAnalysisSummary = WasteAnalysisSummaryBucket;

/** Counts within the auto-accepted population — MEDIUM/LOW are still auto-accepted, just borderline enough to spot-check. */
export interface WasteAnalysisConfidenceDistribution {
  high: number;
  medium: number;
  low: number;
}

/** Aggregate recovered value/impact across every auto-accepted report. */
export interface WasteAnalysisImpact {
  classifiedCount: number;
  averageConfidence: number | null;
  totalEstimatedScrapValue: number;
  totalEstimatedValueMin: number;
  totalEstimatedValueMax: number;
  totalCo2BenefitKg: number;
  totalLandfillDiversionKg: number;
}

/** Up to 20 highest-confidence classified examples per category — only ones with a photo. */
export type WasteAnalysisTopClassified = Record<string, WasteAnalysisReport[]>;

export interface WasteAnalysisSummaryResponse {
  summary: WasteAnalysisSummary;
  confidenceDistribution: WasteAnalysisConfidenceDistribution;
  impact: WasteAnalysisImpact;
  topClassified: WasteAnalysisTopClassified;
}

export function getWasteAnalysisSummary(): Promise<WasteAnalysisSummaryResponse> {
  return authFetch<WasteAnalysisSummaryResponse>("/admin/waste-analysis-summary");
}

/** Dismissing deletes the report outright (see server/src/routes/admin.ts) — `report` is only present when reviewed. */
export function updateWasteAnalysisReview(
  id: string,
  status: "REVIEWED" | "DISMISSED",
  reviewNotes?: string,
): Promise<{ deleted: boolean; report?: WasteAnalysisReport }> {
  return authFetch<{ deleted: boolean; report?: WasteAnalysisReport }>(`/admin/waste-analysis-reports/${id}/review`, {
    method: "PATCH",
    body: JSON.stringify({ status, reviewNotes }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function deleteWasteAnalysisReports(ids: string[]): Promise<{ deletedCount: number }> {
  return authFetch<{ deletedCount: number }>("/admin/waste-analysis-reports", {
    method: "DELETE",
    body: JSON.stringify({ ids }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

// Verified pickup weights and recycling impact — distinct from the AI
// classification reports above, which come from the Vision AI review queue.
export interface WasteReportSection {
  categories: WasteCategoryCount[];
  sustainability: SustainabilityMetrics;
}

export interface AdminWasteReport {
  total: WasteReportSection;
  byCityCorporation: { DNCC: WasteReportSection; DSCC: WasteReportSection };
}

export function getAdminWasteReport(): Promise<AdminWasteReport> {
  return authFetch<AdminWasteReport>("/admin/waste-report");
}

export interface GovernmentAccount {
  id: string;
  fullName: string;
  email: string;
  cityCorporation: "DNCC" | "DSCC";
  mustChangePassword: boolean;
  createdAt: string;
}

export function getGovernmentAccounts(): Promise<{ accounts: GovernmentAccount[] }> {
  return authFetch<{ accounts: GovernmentAccount[] }>("/admin/government-accounts");
}

export function createGovernmentAccount(input: {
  email: string;
  password: string;
  cityCorporation: "DNCC" | "DSCC";
}): Promise<{ account: GovernmentAccount }> {
  return authFetch<{ account: GovernmentAccount }>("/admin/government-accounts", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function deleteGovernmentAccount(id: string): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/admin/government-accounts/${id}`, {
    method: "DELETE",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function resetGovernmentAccountPassword(id: string, password: string): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/admin/government-accounts/${id}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ password }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

// A single policy shared by every government/city corporation account,
// controlling which collector fields they can see on the government
// collector directory and handover history.
export interface DataSharingSettings {
  showCollectorDetails: boolean;
  showWasteAnalysisReport: boolean;
  updatedAt: string;
}

export function getDataSharingSettings(): Promise<{ settings: DataSharingSettings }> {
  return authFetch<{ settings: DataSharingSettings }>("/admin/data-sharing-settings");
}

export function updateDataSharingSettings(
  input: Partial<Omit<DataSharingSettings, "updatedAt">>,
): Promise<{ settings: DataSharingSettings }> {
  return authFetch<{ settings: DataSharingSettings }>("/admin/data-sharing-settings", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}
