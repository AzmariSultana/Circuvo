import { authFetch, readCsrfToken } from "./auth";
import type { VerificationStatus } from "./users";

export type WasteCategory =
  | "PLASTIC"
  | "PAPER"
  | "ORGANIC"
  | "GLASS"
  | "METAL"
  | "ELECTRONIC"
  | "OTHER";

export interface DealerDirectoryItem {
  id: string;
  fullName: string;
  businessName: string;
  businessType: "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR" | string;
  tradeLicenseNumber: string;
  serviceArea: string;
  formattedAddress: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  cityCorporation: "DNCC" | "DSCC" | null;
  acceptedCategories: WasteCategory[];
  buyingRates: Record<string, number>;
  verificationStatus: VerificationStatus;
}

export interface DealerTransactionMaterial {
  material: string;
  weightKg: number;
  pricePerKg: number;
  subtotalBdt: number;
  grade?: "A" | "B" | "C";
}

export interface DealerTransactionItem {
  id: string;
  collectorId: string;
  dealerId: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  totalWeightKg: number;
  totalAmountBdt: number;
  paymentMethod: string;
  materials: DealerTransactionMaterial[];
  /** COLLECTOR = collector offered stock; DEALER = dealer's purchase offer. */
  initiatedBy?: "COLLECTOR" | "DEALER";
  collectorAgreedAt?: string | null;
  receivedMaterials?: DealerTransactionMaterial[] | null;
  receivedWeightKg?: number | null;
  paidAt?: string | null;
  notes: string | null;
  rejectionReason: string | null;
  completedAt: string | null;
  createdAt: string;
  collector?: {
    id: string;
    fullName: string;
    phone: string | null;
    collectorProfile?: {
      serviceArea: string;
      vehicleType: string;
      averageRating?: number | null;
    } | null;
  };
  dealer?: {
    id: string;
    fullName: string;
    phone: string | null;
    dealerProfile?: {
      businessName: string;
      businessType: string;
      serviceArea: string;
    } | null;
  };
}

export interface DealerDashboardResponse {
  profile: {
    id: string;
    userId: string;
    businessName: string;
    businessType: string;
    tradeLicenseNumber: string;
    serviceArea: string;
    formattedAddress: string | null;
    acceptedCategories: WasteCategory[];
    buyingRates: Record<string, number>;
    verificationStatus: VerificationStatus;
    verificationRejectionReason: string | null;
  };
  summary: {
    totalPurchasedKg: number;
    totalExpenditureBdt: number;
    pendingRequestsCount: number;
    completedTransactionsCount: number;
    currentInventoryKg: number;
    inventoryByMaterial: Record<string, number>;
  };
  purchaseTrend: {
    month: string;
    weightKg: number;
    amountBdt: number;
  }[];
  recentTransactions: DealerTransactionItem[];
}

export interface CollectorSupplyItem {
  collectorId: string;
  collectorName: string;
  phone: string | null;
  serviceArea: string;
  vehicleType: string;
  averageRating: number | null;
  isAvailable: boolean;
  totalWeightKg: number;
  materials: { material: string; weightKg: number }[];
  /** This dealer already sent an offer the collector hasn't answered yet. */
  hasPendingOffer?: boolean;
}

export function getDealersDirectory(category?: string): Promise<{ dealers: DealerDirectoryItem[] }> {
  const qs = category && category !== "ALL" ? `?category=${encodeURIComponent(category)}` : "";
  return authFetch<{ dealers: DealerDirectoryItem[] }>(`/dealers${qs}`);
}

export function getDealerDashboard(): Promise<DealerDashboardResponse> {
  return authFetch<DealerDashboardResponse>("/dealers/me");
}

export function updateDealerProfile(input: {
  businessName?: string;
  businessType?: "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR";
  tradeLicenseNumber?: string;
  serviceArea?: string;
  formattedAddress?: string;
  acceptedCategories?: WasteCategory[];
  buyingRates?: Record<string, number>;
}): Promise<{ profile: DealerDashboardResponse["profile"] }> {
  return authFetch<{ profile: DealerDashboardResponse["profile"] }>("/dealers/me", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function getCollectorSupply(): Promise<{ supply: CollectorSupplyItem[] }> {
  return authFetch<{ supply: CollectorSupplyItem[] }>("/dealers/supply");
}

export function getDealerTransactions(status?: string): Promise<{ transactions: DealerTransactionItem[] }> {
  const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
  return authFetch<{ transactions: DealerTransactionItem[] }>(`/dealers/transactions${qs}`);
}

export function createDealerSaleTransaction(input: {
  dealerId: string;
  paymentMethod?: "CASH" | "MOBILE_BANKING" | "CARD";
  notes?: string;
  items: { material: string; weightKg: number; pricePerKg?: number }[];
}): Promise<{ transaction: DealerTransactionItem }> {
  return authFetch<{ transaction: DealerTransactionItem }>("/dealers/transactions", {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}


export function rejectDealerTransaction(
  id: string,
  reason: string,
): Promise<{ transaction: DealerTransactionItem }> {
  return authFetch<{ transaction: DealerTransactionItem }>(`/dealers/transactions/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}
