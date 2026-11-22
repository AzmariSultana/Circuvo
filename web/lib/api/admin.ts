import { AuthApiError, authFetch, readCsrfToken, refreshSession, type AuthUser } from "./auth";
import { publicEnv } from "../env";
import { currentPortal } from "../portal";
import type { VerificationStatus } from "./users";
import type { CreatePickupRequestInput } from "./pickups";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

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
  verificationDocumentUrl: string | null;
  verificationRejectionReason: string | null;
  verificationReviewedAt: string | null;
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
  completedPickups: number;
  currentStockKg: number;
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

export function banCollector(
  id: string,
  action: "BAN" | "UNBAN",
  reason?: string,
): Promise<{ user: { id: string; isBanned: boolean; bannedAt: string | null } }> {
  return authFetch(`/admin/collectors/${id}/ban`, {
    method: "POST",
    body: JSON.stringify({ action, reason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export type OverviewRange = "today" | "7d" | "30d";
/** NONE = no city corporation recorded yet; ALL always equals DNCC + DSCC + NONE. */
export type OverviewCity = "ALL" | "DNCC" | "DSCC" | "NONE";

export interface PeriodDelta {
  value: number;
  previous: number;
  delta: number;
  deltaPercent: number | null;
}

export interface NullablePeriodDelta {
  value: number | null;
  previous: number | null;
  delta: number | null;
  deltaPercent: number | null;
}

export interface OverviewCategoryRow {
  category: string;
  kg: number;
  previousKg: number;
  percent: number;
}

export interface AdminOverview {
  meta: {
    range: OverviewRange;
    city: OverviewCity;
    periodStart: string;
    periodEnd: string;
    previousPeriodStart: string;
    previousPeriodEnd: string;
    generatedAt: string;
  };
  people: {
    households: {
      total: number;
      newInPeriod: PeriodDelta;
      scopedToCity: boolean;
    };
    collectorsApproved: {
      total: number;
      newInPeriod: PeriodDelta;
    };
    collectorsWaitingApproval: number;
    dealersApproved?: {
      total: number;
      newInPeriod: PeriodDelta;
      recyclersCount: number;
      scrapDealersCount: number;
    };
    dealersWaitingApproval?: number;
    governmentAccounts?: {
      total: number;
    };
  };
  pickups: {
    requested: PeriodDelta;
    completed: PeriodDelta;
    cancelled: PeriodDelta;
    completionRatePercent: PeriodDelta;
    waitingNoOffer24h: {
      count: number;
      scopedToCity: boolean;
    };
    pastDateIncomplete: number;
  };
  scrap: {
    totalKg: PeriodDelta;
    byCategory: OverviewCategoryRow[];
  };
  money: {
    paidBdt: PeriodDelta;
    paidCount: PeriodDelta;
    avgBdtPerPickup: PeriodDelta;
    onlineVsCash: {
      onlineBdt: number;
      cashBdt: number;
      onlineCount: number;
      cashCount: number;
      onlinePercent: number;
      cashPercent: number;
    };
    pendingPayments: {
      count: number;
      amountBdt: number;
    };
    cashDisputes: {
      openCount: number;
      inPeriod: PeriodDelta;
    };
  };
  quality: {
    averageRating: NullablePeriodDelta & {
      countInPeriod: number;
      overall: number | null;
      overallCount: number;
    };
    openComplaints: number;
    complaintsFiledInPeriod: PeriodDelta;
    averageCompletionHours: NullablePeriodDelta;
  };
  platformCost: {
    aiScansInPeriod: PeriodDelta;
    aiScansToday: number;
    aiScansThisMonth: number;
    photoUploadsInPeriod: PeriodDelta;
    photoUploadsThisMonth: number;
    scopedToCity: boolean;
  };
  needsAttention: {
    waitingNoOffer24h: number;
    pastDateIncomplete: number;
    pendingCollectors: number;
    pendingDealers?: number;
    openComplaints: number;
    cashDisputes: number;
    pendingWasteReviews: number;
    supportOpen: number;
    supportUnread: number;
  };
  operations: {
    inFlightPickups: {
      total: number;
      pending: number;
      assigned: number;
      enRoute: number;
      arrived: number;
      verifyingWeights: number;
      stoppedCount: number;
    };
    collectorStock: {
      totalKg: number;
      collectorsWithStock: number;
    };
    handovers: {
      pendingCount: number;
      pendingKg: number;
      acceptedKgInPeriod: PeriodDelta;
    };
    dealerTransactions?: {
      pendingCount: number;
      pendingKg: number;
      acceptedCountInPeriod: PeriodDelta;
      acceptedKgInPeriod: PeriodDelta;
      acceptedValueBdtInPeriod: PeriodDelta;
      verifiedRecycledKg: number;
      aggregatedTradedKg: number;
    };
    governmentPrograms?: {
      activeCount: number;
      completedCount: number;
      totalTargetKg: number;
      totalCollectedKg: number;
    };
  };
  trends?: {
    date: string;
    completedCount: number;
    weightKg: number;
  }[];
}

export function getOverview(params?: {
  range?: OverviewRange;
  city?: OverviewCity;
}): Promise<AdminOverview> {
  const qs = new URLSearchParams();
  if (params?.range) qs.set("range", params.range);
  if (params?.city) qs.set("city", params.city);
  const query = qs.toString();
  return authFetch<AdminOverview>(`/admin/overview${query ? `?${query}` : ""}`);
}

export interface MarketPriceRange {
  min: number;
  max: number;
  effectiveFrom?: string;
  updatedAt?: string;
  updatedBy?: string | null;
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
  action: "APPROVE" | "REJECT",
  rejectionReason?: string,
): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>(`/admin/collectors/${collectorId}/profile-updates/${requestId}`, {
    method: "POST",
    body: JSON.stringify({ action, rejectionReason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

import type { Complaint, ComplaintStatus } from "./complaints";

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
  pickupRequestId?: string | null;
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
  requester: Pick<AuthUser, "id" | "fullName" | "email"> & { phone?: string | null; role: string };
  pickupRequest: { id: string; status: string; pickupDate: string; pickupFormattedAddress: string | null } | null;
  reviewedByAdmin: { id: string; fullName: string } | null;
}

/** Dismissing deletes the report outright; `report` is returned only when marked reviewed. */
export function updateWasteAnalysisReview(
  id: string,
  status: "REVIEWED" | "DISMISSED",
  reviewNotes?: string,
): Promise<{ deleted: boolean; id?: string; report?: WasteAnalysisReport }> {
  return authFetch<{ deleted: boolean; id?: string; report?: WasteAnalysisReport }>(
    `/admin/waste-analysis-reports/${encodeURIComponent(id)}/review`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, reviewNotes }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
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

export interface DataSharingPermissions {
  showOverviewSummary: boolean;
  showWasteAnalysisReport: boolean;
  showHotspotsAndTrends: boolean;
  showCollectorDetails: boolean;
  showHandovers: boolean;
  showReportsExport: boolean;
}

export interface DataSharingSettings extends DataSharingPermissions {
  updatedAt: string;
}

export function getDataSharingSettings(): Promise<{ settings: DataSharingSettings }> {
  return authFetch<{ settings: DataSharingSettings }>("/admin/data-sharing-settings");
}

export function updateDataSharingSettings(
  input: Partial<DataSharingPermissions>,
): Promise<{ settings: DataSharingSettings }> {
  return authFetch<{ settings: DataSharingSettings }>("/admin/data-sharing-settings", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export type AnalyticsRange = "7d" | "30d" | "month" | "all";
export type TrendDays = 7 | 30 | 90;

export interface MunicipalAnalyticsSummary {
  participatingHouseholds: number;
  registeredCityHouseholds: number;
  registeredHouseholdsScopedToCity: boolean;
  totalPickupsRequested: number;
  completedPickups: number;
  cancelledPickups: number;
  inFlightPickups: number;
  pendingPickups: number;
  completionRatePercent: number;
  avgCompletionHours: number | null;
  avgPickupsPerHousehold: number;
  totalWasteRecoveredKg: number;
  avgWeightPerPickupKg: number;
  landfillDivertedKg: number;
  approvedCollectors: number;
  avgCollectorRating: number | null;
  collectorRatingCount: number;
  collectorStockOnHandKg: number;
  pendingHandoversCount: number;
  pendingHandoversKg: number;
  acceptedHandoversCount: number;
  acceptedHandoversKg: number;
  rejectedHandoversCount: number;
}

export interface MunicipalCategoryRow {
  category: string;
  itemCount: number;
  totalWeightKg: number;
  sharePercent: number;
}

export interface MunicipalHotspotRow {
  area: string;
  totalRequests: number;
  completedRequests: number;
  cancelledRequests: number;
  inFlightRequests: number;
  recoveredKg: number | null;
  completionRatePercent: number;
}

export interface MunicipalTrendPoint {
  date: string;
  completedCount: number;
  requestedCount: number;
  weightKg: number | null;
}

export type MunicipalInsightCode =
  | "PICKUPS_INCREASED"
  | "PICKUPS_DECREASED"
  | "WEIGHT_INCREASED"
  | "WEIGHT_DECREASED"
  | "TOP_CATEGORY"
  | "TOP_HOTSPOT"
  | "HANDOVER_BACKLOG"
  | "DATA_ONGOING";

export interface MunicipalInsightItem {
  code: MunicipalInsightCode;
  percent?: number;
  category?: string;
  area?: string;
  count?: number;
  weightKg?: number;
}

export interface AdminMunicipalAnalyticsResponse {
  meta: {
    city: OverviewCity;
    range: AnalyticsRange;
    periodStart: string | null;
    periodEnd: string;
    generatedAt: string;
  };
  summary: MunicipalAnalyticsSummary;
  comparison: {
    completedPickupsCurrent: number;
    completedPickupsPrevious: number;
    completedPickupsDeltaPercent: number | null;
    wasteKgCurrent: number;
    wasteKgPrevious: number;
    wasteKgDeltaPercent: number | null;
  };
  thisMonth: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg: number;
    acceptedHandoversKg: number;
  };
  allTime: {
    completedPickups: number;
    participatingHouseholds: number;
    totalWasteRecoveredKg: number;
    acceptedHandoversKg: number;
  };
  categories: MunicipalCategoryRow[];
  hotspots: MunicipalHotspotRow[];
  insights: MunicipalInsightItem[];
  trendDays: TrendDays;
  trends: MunicipalTrendPoint[];
}

export function getAdminMunicipalAnalytics(params?: {
  city?: OverviewCity;
  range?: AnalyticsRange;
  trendDays?: TrendDays;
}): Promise<AdminMunicipalAnalyticsResponse> {
  const qs = new URLSearchParams();
  if (params?.city) qs.set("city", params.city);
  if (params?.range) qs.set("range", params.range);
  if (params?.trendDays) qs.set("trendDays", String(params.trendDays));
  const query = qs.toString();
  return authFetch<AdminMunicipalAnalyticsResponse>(`/admin/analytics${query ? `?${query}` : ""}`);
}

export interface HandoverSummaryCounts {
  pendingCount: number;
  pendingKg: number;
  acceptedCount: number;
  acceptedKg: number;
  rejectedCount: number;
}

export interface AdminHandoverItem {
  id: string;
  collectorId: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  totalWeightKg: number;
  materials: { material: string; weightKg: number }[];
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  collector: {
    id: string;
    fullName: string | null;
    phone: string | null;
    email: string | null;
    cityCorporation: string | null;
    collectorProfile: {
      serviceArea: string | null;
      vehicleType: string | null;
      vehicleNumber: string | null;
    } | null;
  };
}

export function getAdminHandovers(params?: {
  cursor?: string;
  limit?: number;
  city?: OverviewCity;
  status?: "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";
  search?: string;
}): Promise<{
  handovers: AdminHandoverItem[];
  nextCursor: string | null;
  summary: HandoverSummaryCounts;
}> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.city) qs.set("city", params.city);
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return authFetch<{
    handovers: AdminHandoverItem[];
    nextCursor: string | null;
    summary: HandoverSummaryCounts;
  }>(`/admin/handovers${query ? `?${query}` : ""}`);
}

export function acceptAdminHandover(id: string): Promise<{ handover: AdminHandoverItem }> {
  return authFetch<{ handover: AdminHandoverItem }>(`/admin/handovers/${id}/accept`, {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function rejectAdminHandover(id: string, reason: string): Promise<{ handover: AdminHandoverItem }> {
  return authFetch<{ handover: AdminHandoverItem }>(`/admin/handovers/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface AdminAuditLogEntry {
  /** Role of whoever acted (ADMIN, GOVERNMENT, DEALER, COLLECTOR). */
  actorRole?: string | null;
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  admin: {
    id: string;
    fullName: string;
    email: string;
  };
}

export type AdminPickupAttentionPreset = "waitingNoOffer24h" | "pastDateIncomplete";
export type AdminPickupAction = "CANCEL" | "REOPEN" | "UNASSIGN";

export interface AdminPickupListItem {
  id: string;
  status: string;
  pickupDate: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  stoppedAt: string | null;
  /** Placed by the call center for a caller. */
  isPhoneOrder: boolean;
  serviceArea: string | null;
  pickupFormattedAddress: string | null;
  requester: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
    cityCorporation: string | null;
    isBanned: boolean;
  };
  assignedCollector: {
    id: string;
    fullName: string;
    phone: string | null;
    cityCorporation: string | null;
    isBanned: boolean;
    vehicleType: string | null;
    verificationStatus: VerificationStatus | null;
  } | null;
  items: {
    id: string;
    category: string;
    quantity: number | null;
    quantityUnit: string | null;
    exactWeightKg: number | null;
  }[];
  weightRecord: {
    estimatedMinKg: number;
    estimatedMaxKg: number;
    exactWeightKg: number | null;
    rejectionCount: number;
    lastRejectedAt: string | null;
  } | null;
  activeOfferCount: number;
  complaintCount: number;
  stopEventCount: number;
  payment: {
    id: string;
    amount: number;
    paymentMethod: string;
    status: string;
    cashDisputedAt: string | null;
    cashRejectionCount: number;
  } | null;
  attentionFlags: {
    waitingNoOffer24h: boolean;
    pastDateIncomplete: boolean;
    cashDisputed: boolean;
    weightDisputed: boolean;
    stoppedByCollector: boolean;
  };
}

export interface AdminPickupDetail {
  id: string;
  status: string;
  pickupDate: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  stoppedAt: string | null;
  /** Set for call-center phone orders: who took the call. */
  placedByAdminId: string | null;
  placedBy: { id: string; fullName: string } | null;
  pointsAwardedAt: string | null;
  serviceArea: string | null;
  pickupFormattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  wasteDescription: string | null;
  photoUrls: string[];
  requester: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    avatarUrl: string | null;
    formattedAddress: string | null;
    cityCorporation: string | null;
    isBanned: boolean;
    createdAt: string;
  };
  assignedCollector: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    cityCorporation: string | null;
    isBanned: boolean;
    collectorProfile: {
      vehicleType: string;
      vehicleNumber: string;
      serviceArea: string;
      verificationStatus: VerificationStatus;
      averageRating: number | null;
      totalRatings: number;
    } | null;
  } | null;
  items: {
    id: string;
    category: string;
    quantity: number | null;
    quantityUnit: string | null;
    exactWeightKg: number | null;
  }[];
  weightRecord: {
    id: string;
    estimatedMinKg: number;
    estimatedMaxKg: number;
    exactWeightKg: number | null;
    loggedAt: string | null;
    rejectionCount: number;
    lastRejectionReason: string | null;
    lastRejectedAt: string | null;
  } | null;
  offers: {
    id: string;
    bidAmount: number;
    bidAmountsPerKg: Record<string, number> | null;
    message: string | null;
    status: string;
    createdAt: string;
    updatedAt: string;
    collector: {
      id: string;
      fullName: string;
      phone: string | null;
      avatarUrl: string | null;
      collectorProfile: {
        vehicleType: string;
        averageRating: number | null;
        totalRatings: number;
      } | null;
    };
  }[];
  trackingEvents: {
    id: string;
    status: string;
    createdAt: string;
  }[];
  stopEvents: {
    id: string;
    reason: string;
    customReason: string | null;
    createdAt: string;
    collector: {
      id: string;
      fullName: string;
    };
  }[];
  payment: {
    id: string;
    amount: number;
    paymentMethod: string;
    status: string;
    transactionId: string | null;
    cashDisputedAt: string | null;
    cashRejectionCount: number;
    createdAt: string;
    updatedAt: string;
  } | null;
  complaints: {
    id: string;
    description: string;
    status: string;
    resolutionNotes: string | null;
    resolvedAt: string | null;
    targetReply: string | null;
    targetRepliedAt: string | null;
    createdAt: string;
    complainant: { id: string; fullName: string; role: string };
    againstUser: { id: string; fullName: string; role: string } | null;
  }[];
  rating: {
    id: string;
    score: number;
    comment: string | null;
    createdAt: string;
  } | null;
  wasteAnalysisReport: {
    id: string;
    objectType: string | null;
    suggestedCategory: string | null;
    confidence: number | null;
    aiSummary: string | null;
    needsAdminReview: boolean;
    reviewStatus: string;
  } | null;
  auditLogs: AdminAuditLogEntry[];
}

export function getAdminPickups(params?: {
  cursor?: string;
  limit?: number;
  search?: string;
  status?: string;
  city?: OverviewCity;
  attention?: AdminPickupAttentionPreset;
  dateFrom?: string;
  dateTo?: string;
}): Promise<PaginatedResult<AdminPickupListItem>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.status) qs.set("status", params.status);
  if (params?.city && params.city !== "ALL") qs.set("city", params.city);
  if (params?.attention) qs.set("attention", params.attention);
  if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
  if (params?.dateTo) qs.set("dateTo", params.dateTo);
  const query = qs.toString();
  return authFetch<PaginatedResult<AdminPickupListItem>>(`/admin/pickups${query ? `?${query}` : ""}`);
}

export function getAdminPickupDetail(id: string): Promise<{ pickup: AdminPickupDetail }> {
  return authFetch<{ pickup: AdminPickupDetail }>(`/admin/pickups/${encodeURIComponent(id)}`);
}

export function performAdminPickupAction(
  id: string,
  action: AdminPickupAction,
  reason?: string,
): Promise<{ pickup: AdminPickupDetail | null; auditLog: AdminAuditLogEntry }> {
  return authFetch<{ pickup: AdminPickupDetail | null; auditLog: AdminAuditLogEntry }>(
    `/admin/pickups/${encodeURIComponent(id)}/action`,
    {
      method: "POST",
      body: JSON.stringify({ action, reason }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export interface AdminHouseholdItem {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  formattedAddress: string | null;
  cityCorporation: string | null;
  isBanned: boolean;
  bannedAt: string | null;
  isEmailVerified: boolean;
  greenPointsBalance: number;
  totalGreenPoints: number;
  membershipLevel: string;
  /** False for phone-only households the call center serves. */
  hasAppAccess: boolean;
  createdAt: string;
  totalPickups: number;
  completedPickups: number;
  totalEarnedBdt: number;
  complaintsFiledCount: number;
  complaintsAgainstCount: number;
}

export interface AdminPersonDetail {
  person: {
    id: string;
    role: string;
    email: string | null;
    phone: string | null;
    fullName: string;
    avatarUrl: string | null;
    formattedAddress: string | null;
    cityCorporation: string | null;
    /** Last time they opened the app (newest session). */
    lastActiveAt?: string | null;
    isBanned: boolean;
    bannedAt: string | null;
    isEmailVerified: boolean;
    greenPointsBalance: number;
    totalGreenPoints: number;
    membershipLevel: string;
    /** False for phone-only households the call center serves. */
    hasAppAccess?: boolean;
    createdAt: string;
    collectorProfile: {
      vehicleType: string;
      vehicleNumber: string;
      licenseNumber: string;
      nidNumber: string;
      serviceArea: string;
      serviceAreaRadiusKm: number | null;
      verificationStatus: VerificationStatus;
      verificationDocumentUrl: string | null;
      verificationRejectionReason: string | null;
      verificationReviewedAt: string | null;
      averageRating: number | null;
      totalRatings: number;
    } | null;
    pendingProfileUpdate: CollectorProfileUpdateRequest | null;
  };
  stats: {
    totalPickups: number;
    completedPickups: number;
    cancelledPickups: number;
    totalPaidOrEarnedBdt: number;
    totalWeightKg: number;
    pointsBalance: number;
    lifetimePoints: number;
    complaintsFiledCount: number;
    complaintsAgainstCount: number;
    stoppedPickupsCount: number;
    currentStockKg: number;
  };
  collectorStocks: {
    material: string;
    weightKg: number;
    updatedAt: string;
  }[];
  handovers: {
    id: string;
    status: "PENDING" | "ACCEPTED" | "REJECTED";
    totalWeightKg: number;
    materials: Record<string, number>;
    rejectionReason: string | null;
    reviewedAt: string | null;
    createdAt: string;
  }[];
  recentPickups: {
    id: string;
    status: string;
    pickupDate: string;
    createdAt: string;
    completedAt: string | null;
    serviceArea: string | null;
    pickupFormattedAddress: string | null;
    items: {
      category: string;
      quantity: number | null;
      quantityUnit: string | null;
      exactWeightKg: number | null;
    }[];
    counterpartName: string | null;
    payment: {
      amount: number;
      status: string;
      paymentMethod: string;
      cashDisputedAt: string | null;
    } | null;
  }[];
  recentPayments: {
    id: string;
    pickupId: string | null;
    amount: number;
    paymentMethod: string;
    status: string;
    cashDisputedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  recentPointsTransactions: {
    id: string;
    pickupRequestId: string | null;
    points: number;
    type: string;
    category: string;
    description: string;
    createdAt: string;
  }[];
  complaints: {
    id: string;
    pickupRequestId: string | null;
    description: string;
    status: string;
    resolutionNotes: string | null;
    targetReply: string | null;
    targetRepliedAt: string | null;
    createdAt: string;
    resolvedAt: string | null;
    roleInComplaint: "FILED" | "AGAINST";
    complainant: { id: string; fullName: string };
    againstUser: { id: string; fullName: string } | null;
  }[];
  auditLogs: AdminAuditLogEntry[];
}

export function getAdminHouseholds(params?: {
  cursor?: string;
  limit?: number;
  search?: string;
  isBanned?: boolean;
  city?: "DNCC" | "DSCC" | "NONE";
}): Promise<PaginatedResult<AdminHouseholdItem>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.isBanned !== undefined) qs.set("isBanned", String(params.isBanned));
  if (params?.city) qs.set("city", params.city);
  const query = qs.toString();
  return authFetch<PaginatedResult<AdminHouseholdItem>>(`/admin/households${query ? `?${query}` : ""}`);
}

export function getAdminHouseholdDetail(id: string): Promise<AdminPersonDetail> {
  return authFetch<AdminPersonDetail>(`/admin/households/${encodeURIComponent(id)}`);
}

/** Correct which city corporation a household or collector is in (recorded in the audit log). */
export function setAdminPersonCity(
  kind: "households" | "collectors",
  id: string,
  cityCorporation: "DNCC" | "DSCC" | null,
): Promise<{ user: { id: string; cityCorporation: string | null } }> {
  return authFetch(`/admin/${kind}/${encodeURIComponent(id)}/city`, {
    method: "PATCH",
    body: JSON.stringify({ cityCorporation }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function getAdminCollectorDetail(id: string): Promise<AdminPersonDetail> {
  return authFetch<AdminPersonDetail>(`/admin/collectors/${encodeURIComponent(id)}`);
}

export function banHousehold(
  id: string,
  action: "BAN" | "UNBAN",
  reason?: string,
): Promise<{ user: { id: string; isBanned: boolean; bannedAt: string | null } }> {
  return authFetch<{ user: { id: string; isBanned: boolean; bannedAt: string | null } }>(
    `/admin/households/${encodeURIComponent(id)}/ban`,
    {
      method: "POST",
      body: JSON.stringify({ action, reason }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export type AdminPaymentMethodFilter = "ONLINE" | "COD" | "NOT_SELECTED";
export type AdminPaymentStatusFilter = "COMPLETED" | "PENDING" | "FAILED" | "CANCELLED";
export type AdminCashDisputeAction = "MARK_PAID" | "REOPEN";

export interface AdminPaymentItem {
  id: string;
  pickupId: string | null;
  customerId: string;
  payerId: string;
  amount: number;
  paymentMethod: string;
  status: string;
  transactionId: string | null;
  cashDisputedAt: string | null;
  cashRejectionCount: number;
  createdAt: string;
  updatedAt: string;
  customer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  };
  payer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  };
  pickup: {
    id: string;
    status: string;
    serviceArea: string | null;
    completedAt: string | null;
  } | null;
}

export interface AdminPaymentsSummary {
  totalCount: number;
  completedCount: number;
  completedBdt: number;
  pendingCount: number;
  pendingBdt: number;
  openDisputesCount: number;
}

export interface AdminPaymentsResponse {
  items: AdminPaymentItem[];
  nextCursor: string | null;
  summary: AdminPaymentsSummary | null;
}

export interface AdminPaymentsQueryParams {
  cursor?: string;
  limit?: number;
  search?: string;
  status?: AdminPaymentStatusFilter;
  paymentMethod?: AdminPaymentMethodFilter;
  disputed?: "true" | "false";
  dateFrom?: string;
  dateTo?: string;
}

function buildPaymentsSearchParams(params?: AdminPaymentsQueryParams, includeCursor = true): string {
  const qs = new URLSearchParams();
  if (includeCursor && params?.cursor) qs.set("cursor", params.cursor);
  if (includeCursor && params?.limit) qs.set("limit", String(params.limit));
  if (params?.search) qs.set("search", params.search);
  if (params?.status) qs.set("status", params.status);
  if (params?.paymentMethod) qs.set("paymentMethod", params.paymentMethod);
  if (params?.disputed) qs.set("disputed", params.disputed);
  if (params?.dateFrom) qs.set("dateFrom", params.dateFrom);
  if (params?.dateTo) qs.set("dateTo", params.dateTo);
  const query = qs.toString();
  return query ? `?${query}` : "";
}

export function getAdminPayments(params?: AdminPaymentsQueryParams): Promise<AdminPaymentsResponse> {
  return authFetch<AdminPaymentsResponse>(`/admin/payments${buildPaymentsSearchParams(params, true)}`);
}

export function resolveCashDispute(
  id: string,
  action: AdminCashDisputeAction,
  reason?: string,
): Promise<{ payment: AdminPaymentItem; auditLog: AdminAuditLogEntry }> {
  return authFetch<{ payment: AdminPaymentItem; auditLog: AdminAuditLogEntry }>(
    `/admin/payments/${encodeURIComponent(id)}/resolve-dispute`,
    {
      method: "POST",
      body: JSON.stringify({ action, reason }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export async function downloadAdminPaymentsCsv(
  params?: Omit<AdminPaymentsQueryParams, "cursor" | "limit">,
  isRetryAfterRefresh = false,
): Promise<void> {
  const portal = currentPortal();
  const query = buildPaymentsSearchParams(params, false);
  const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/admin/payments/export${query}`, {
    method: "GET",
    credentials: "include",
    headers: {
      "x-circuvo-portal": portal,
    },
  });

  if (!res.ok) {
    if (res.status === 401 && !isRetryAfterRefresh) {
      const refreshed = await refreshSession(portal);
      if (refreshed) {
        return downloadAdminPaymentsCsv(params, true);
      }
    }
    let body: { error?: { code: string; message: string } } | undefined;
    try {
      body = (await res.json()) as { error?: { code: string; message: string } };
    } catch {
    }
    throw new AuthApiError(
      res.status,
      body?.error ?? { code: "EXPORT_FAILED", message: "Failed to export CSV." },
    );
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? "circuvo-payments.csv";

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type InboxQueueKey =
  | "complaints"
  | "cashDisputes"
  | "wasteReviews"
  | "verifications"
  | "profileUpdates";

export type InboxQueueTab = "ALL" | InboxQueueKey | "support";
export type InboxSlaStatus = "OK" | "WARN" | "BREACH";

export interface AdminInboxCounts {
  complaints: number;
  cashDisputes: number;
  wasteReviews: number;
  verifications: number;
  profileUpdates: number;
  support: number;
  supportUnread: number;
  total: number;
}

interface InboxBaseItem {
  id: string;
  sortAt: string;
  ageMinutes: number;
  ageHours: number;
  slaStatus: InboxSlaStatus;
}

export interface AdminInboxComplaintItem extends InboxBaseItem {
  queue: "complaints";
  data: {
    id: string;
    pickupRequestId: string | null;
    description: string;
    status: ComplaintStatus;
    resolutionNotes: string | null;
    resolvedAt?: string | null;
    resolvedByAdmin?: { id: string; fullName: string } | null;
    targetReply: string | null;
    targetRepliedAt: string | null;
    photos: string[];
    createdAt: string;
    complainant: { id: string; fullName: string; email: string | null; phone: string | null; role: string };
    againstUser: { id: string; fullName: string; email: string | null; phone: string | null; role: string } | null;
    pickupRequest: {
      id: string;
      status: string;
      stopEvents: {
        id: string;
        reason: string;
        customReason: string | null;
        createdAt: string;
        collector: { id: string; fullName: string };
      }[];
    } | null;
  };
}

export interface AdminInboxCashDisputeItem extends InboxBaseItem {
  queue: "cashDisputes";
  data: {
    id: string;
    pickupId: string | null;
    amount: number;
    paymentMethod: string;
    status: string;
    cashDisputedAt: string | null;
    cashRejectionCount: number;
    createdAt: string;
    customer: { id: string; fullName: string; email: string | null; phone: string | null };
    payer: { id: string; fullName: string; email: string | null; phone: string | null };
    pickup: {
      id: string;
      status: string;
      completedAt: string | null;
      serviceArea: string | null;
    } | null;
  };
}

export interface AdminInboxWasteReviewItem extends InboxBaseItem {
  queue: "wasteReviews";
  data: {
    id: string;
    photoUrls: string[];
    description: string | null;
    visualCondition: string | null;
    objectType: string | null;
    suggestedCategory: string | null;
    confidence: number | null;
    aiSummary: string | null;
    reviewReason: string | null;
    reviewStatus: "PENDING" | "REVIEWED" | "DISMISSED";
    reviewNotes: string | null;
    createdAt: string;
    requester: { id: string; fullName: string; email: string | null; phone: string | null; role: string };
    pickupRequest: {
      id: string;
      status: string;
      pickupDate: string;
      pickupFormattedAddress: string | null;
    } | null;
  };
}

export interface AdminInboxVerificationItem extends InboxBaseItem {
  queue: "verifications";
  data: {
    id: string;
    userId: string;
    vehicleType: string;
    vehicleNumber: string;
    licenseNumber: string;
    nidNumber: string;
    serviceArea: string;
    serviceAreaRadiusKm: number | null;
    verificationStatus: VerificationStatus;
    verificationDocumentUrl: string | null;
    verificationRejectionReason: string | null;
    createdAt: string;
    user: {
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
      avatarUrl: string | null;
      cityCorporation: string | null;
      isBanned: boolean;
      createdAt: string;
    };
  };
}

export interface AdminInboxProfileUpdateItem extends InboxBaseItem {
  queue: "profileUpdates";
  data: {
    id: string;
    collectorId: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    requestedChanges: Record<string, unknown>;
    createdAt: string;
    collector: {
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
      avatarUrl: string | null;
      cityCorporation: string | null;
      collectorProfile: {
        vehicleType: string;
        vehicleNumber: string;
        licenseNumber: string;
        nidNumber: string;
        serviceArea: string;
        serviceAreaRadiusKm: number | null;
      } | null;
    };
  };
}

export type AdminInboxItem =
  | AdminInboxComplaintItem
  | AdminInboxCashDisputeItem
  | AdminInboxWasteReviewItem
  | AdminInboxVerificationItem
  | AdminInboxProfileUpdateItem;

export interface AdminInboxResponse {
  counts: AdminInboxCounts | null;
  items: AdminInboxItem[];
  nextCursor: string | null;
}

export function getAdminInboxCounts(): Promise<{ counts: AdminInboxCounts }> {
  return authFetch<{ counts: AdminInboxCounts }>("/admin/inbox/counts");
}

export function getAdminInbox(params?: {
  queue?: InboxQueueTab;
  limit?: number;
  cursor?: string;
  includeCounts?: boolean;
}): Promise<AdminInboxResponse> {
  const qs = new URLSearchParams();
  if (params?.queue) qs.set("queue", params.queue);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.includeCounts === false) qs.set("includeCounts", "false");
  const query = qs.toString();
  return authFetch<AdminInboxResponse>(`/admin/inbox${query ? `?${query}` : ""}`);
}

export interface AdminDealerRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isBanned: boolean;
  cityCorporation: string | null;
  createdAt: string;
  dealerProfile: {
    id: string;
    businessName: string;
    businessType: string;
    tradeLicenseNumber: string;
    serviceArea: string;
    formattedAddress: string | null;
    acceptedCategories: string[];
    buyingRates: Record<string, number> | null;
    verificationStatus: VerificationStatus;
    verificationReviewedAt: string | null;
    verificationRejectionReason: string | null;
  } | null;
  _count: {
    dealerTransactionsAsDealer: number;
  };
  stats?: {
    acceptedKg: number;
    acceptedBdt: number;
    acceptedCount: number;
    pendingCount: number;
  };
}

export function getAdminDealers(): Promise<{ dealers: AdminDealerRow[] }> {
  return authFetch<{ dealers: AdminDealerRow[] }>("/admin/dealers");
}

export function verifyAdminDealer(
  userId: string,
  action: "APPROVE" | "REJECT",
  rejectionReason?: string,
): Promise<{ dealerProfile: AdminDealerRow["dealerProfile"] }> {
  return authFetch<{ dealerProfile: AdminDealerRow["dealerProfile"] }>(
    `/admin/dealers/${userId}/verify`,
    {
      method: "POST",
      body: JSON.stringify({ action, rejectionReason }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export function getAdminGlobalAuditLogs(limit = 50): Promise<{ logs: AdminAuditLogEntry[] }> {
  return authFetch<{ logs: AdminAuditLogEntry[] }>(`/admin/audit-logs?limit=${limit}`);
}


export function banDealer(
  id: string,
  action: "BAN" | "UNBAN",
  reason?: string,
): Promise<{ user: { id: string; isBanned: boolean; bannedAt: string | null } }> {
  return authFetch(`/admin/dealers/${id}/ban`, {
    method: "POST",
    body: JSON.stringify({ action, reason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface AdminDealerDetail {
  dealer: Omit<AdminDealerRow, "stats" | "_count"> & {
    avatarUrl: string | null;
    bannedAt: string | null;
    isEmailVerified: boolean;
    dealerProfile: (NonNullable<AdminDealerRow["dealerProfile"]> & {
      verificationRejectionReason: string | null;
      verificationReviewedAt: string | null;
      acceptedCategories: string[];
      buyingRates: Record<string, number> | null;
    }) | null;
  };
  /** By transaction status (PENDING, ACCEPTED, REJECTED…): count, kg and taka. */
  totals: Record<string, { count: number; kg: number; bdt: number }>;
  recentTransactions: {
    id: string;
    status: string;
    totalWeightKg: number;
    totalAmountBdt: number;
    initiatedBy: string;
    createdAt: string;
    completedAt: string | null;
    collector: { id: string; fullName: string };
  }[];
  inventory: { material: string; weightKg: number; storageLocation: string | null }[];
  auditLogs: { id: string; action: string; reason: string | null; createdAt: string; admin?: { fullName: string } | null }[];
}

export function getAdminDealerDetail(id: string): Promise<AdminDealerDetail> {
  return authFetch<AdminDealerDetail>(`/admin/dealers/${id}`);
}

// --- Call center -------------------------------------------------------------------------------

export type CallCenterReason =
  | "PHONE_ORDER_CHOOSE_OFFER"
  | "PHONE_ORDER_CONFIRM_WEIGHTS"
  | "NO_OFFERS"
  | "OFFERS_NOT_CHOSEN"
  | "PICKUP_TIME_PASSED"
  | "COLLECTOR_STOPPED"
  | "COLLECTOR_LATE";

export interface CallCenterContact {
  id: string;
  fullName: string;
  phone: string | null;
}

export interface CallCenterItem {
  id: string;
  status: string;
  createdAt: string;
  pickupDate: string;
  isPhoneOrder: boolean;
  address: string;
  area: string | null;
  cityCorporation: "DNCC" | "DSCC" | null;
  household: CallCenterContact;
  collector: CallCenterContact | null;
  items: { key: string; category: string; materialKey: string; quantity: number | null; quantityUnit: string | null; exactWeightKg: number | null }[];
  pendingOffers: { id: string; createdAt: string; estimatedTotal: number; ratesPerKg: Record<string, number>; collector: CallCenterContact }[];
  /** What the household is owed at the agreed rates, once weighed. */
  payableAmount: number | null;
  reasons: CallCenterReason[];
}

export function getCallCenterQueue(): Promise<{
  items: CallCenterItem[];
  rules: { noOfferAfterMinutes: number; offerUnchosenAfterMinutes: number; lateAfterHours: number };
}> {
  return authFetch("/admin/call-center/queue");
}

export interface NearbyCollector {
  id: string;
  fullName: string;
  phone: string | null;
  cityCorporation: "DNCC" | "DSCC" | null;
  vehicleType: string;
  averageRating: number | null;
  totalRatings: number;
  isAvailable: boolean;
  serviceArea: string;
  distanceKm: number | null;
  distanceFrom: "LIVE" | "SERVICE_AREA" | null;
  withinServiceArea: boolean | null;
  activeJobs: number;
  offer: { status: string; estimatedTotal: number; ratesPerKg: Record<string, number> } | null;
}

export function getNearbyCollectors(pickupId: string): Promise<{ collectors: NearbyCollector[]; radiusKm: number }> {
  return authFetch(`/admin/call-center/pickups/${encodeURIComponent(pickupId)}/collectors`);
}

/** Assign at rates agreed on the phone (or the collector's own offer when ratesPerKg is left out). */
export function assignCollectorByPhone(
  pickupId: string,
  input: { collectorId: string; ratesPerKg?: Record<string, number>; note?: string },
): Promise<{ ok: true; pickupId: string; collectorId: string }> {
  return authFetch(`/admin/call-center/pickups/${encodeURIComponent(pickupId)}/assign`, {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface CallerLookup {
  id: string;
  fullName: string;
  phone: string | null;
  isBanned: boolean;
  hasAppAccess: boolean;
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  cityCorporation: "DNCC" | "DSCC" | null;
  openPickups: number;
}

export function lookupCaller(phone: string): Promise<{ caller: CallerLookup | null }> {
  return authFetch(`/admin/call-center/caller?phone=${encodeURIComponent(phone)}`);
}

export function createPhoneOrder(input: {
  phone: string;
  fullName: string;
  consent: true;
  order: Omit<CreatePickupRequestInput, "preferredCollectorIds" | "wasteAnalysisId" | "photoUrls">;
}): Promise<{ ok: true; pickupId: string; householdId: string; createdAccount: boolean }> {
  return authFetch("/admin/call-center/orders", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

/** The caller confirmed the weights on the phone and was paid in full in cash. */
export function confirmWeightsForCaller(pickupId: string): Promise<{ ok: true; amount: number }> {
  return authFetch(`/admin/call-center/pickups/${encodeURIComponent(pickupId)}/confirm-weights`, {
    method: "POST",
    body: JSON.stringify({ cashReceived: true }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}
