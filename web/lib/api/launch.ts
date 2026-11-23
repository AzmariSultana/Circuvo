import { authFetch, readCsrfToken } from "./auth";
import { publicEnv } from "@/lib/env";
import type { WasteCategory } from "./dealers";

/** Write helper: JSON body + CSRF header (same as the other API modules). */
function send<T>(path: string, method: "POST" | "PUT" | "PATCH", body?: unknown): Promise<T> {
  return authFetch<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export type MaterialGrade = "A" | "B" | "C";
export type GradeGuide = Record<MaterialGrade, { bn: string; en: string; multiplier: number }>;

// ---------- Catalogue (categories, grading, prices) ----------

export interface CategorySetting {
  category: WasteCategory;
  isActive: boolean;
  isRestricted: boolean;
  restrictionNote: string | null;
  gradeGuide: GradeGuide;
  sortOrder: number;
  updatedAt: string | null;
}

export interface ScrapMaterial {
  /** "PAPER" (family default) or "PAPER_CARTON". Offer rates and weights are keyed by this. */
  key: string;
  family: WasteCategory;
  nameBn: string;
  nameEn: string;
  examplesBn: string | null;
  examplesEn: string | null;
  pricePerKgMin: number | null;
  pricePerKgMax: number | null;
  isActive: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface CatalogResponse {
  categories: CategorySetting[];
  prices: { category: WasteCategory; pricePerKgMin: number; pricePerKgMax: number }[];
  materials: ScrapMaterial[];
}

/** Collectors' real per-kg offers for a kind over the last 30 days. */
export interface CollectorRateStats {
  offers: number;
  p25: number;
  median: number;
  p75: number;
}
export const getAdminMaterials = () =>
  authFetch<{ materials: (ScrapMaterial & { updatedById?: string | null })[]; collectorRates: Record<string, CollectorRateStats> }>("/admin/catalog/materials");
export type MaterialInput = Pick<ScrapMaterial, "nameBn" | "nameEn" | "examplesBn" | "examplesEn" | "pricePerKgMin" | "pricePerKgMax" | "isActive" | "sortOrder">;
export const createAdminMaterial = (input: MaterialInput & { family: WasteCategory }) =>
  send<{ material: ScrapMaterial }>("/admin/catalog/materials", "POST", input);
export const updateAdminMaterial = (key: string, input: Partial<MaterialInput>) =>
  send<{ material: ScrapMaterial }>(`/admin/catalog/materials/${key}`, "PATCH", input);

export const getCatalog = () => authFetch<CatalogResponse>("/catalog");

export const getAdminCategories = () => authFetch<{ categories: CategorySetting[] }>("/admin/catalog/categories");
export const updateAdminCategory = (
  category: WasteCategory,
  input: Partial<Pick<CategorySetting, "isActive" | "isRestricted" | "restrictionNote" | "sortOrder">> & { gradeGuide?: Partial<GradeGuide> },
) => send<{ categories: CategorySetting[] }>(`/admin/catalog/categories/${category}`, "PUT", input);

export interface PlatformFees {
  householdFeePercent: number;
  dealerFeePercent: number;
  updatedAt: string | null;
}
export const getPlatformFees = () => authFetch<{ fees: PlatformFees }>("/admin/catalog/fees");
export const updatePlatformFees = (input: { householdFeePercent: number; dealerFeePercent: number }) =>
  send<{ fees: PlatformFees }>("/admin/catalog/fees", "PUT", input);

export interface FinanceBucket {
  count: number;
  amount: number;
  fees: number;
}
export interface FinanceResponse {
  fees: PlatformFees;
  months: { month: string; household: FinanceBucket; dealer: FinanceBucket }[];
  totals: { householdPaid: number; dealerTraded: number; platformRevenue: number };
}
export const getFinance = () => authFetch<FinanceResponse>("/admin/catalog/finance");

// ---------- Public contact / partnership requests ----------

export type InboundKind = "CONTACT" | "GOVERNMENT" | "BUSINESS";
export interface InboundRequest {
  id: string;
  kind: InboundKind;
  organizationName: string | null;
  organizationType: string | null;
  contactName: string;
  email: string | null;
  phone: string | null;
  cityCorporation: "DNCC" | "DSCC" | null;
  message: string;
  status: "NEW" | "IN_PROGRESS" | "CLOSED";
  createdAt: string;
}
export const getInboundRequests = (kind?: InboundKind) =>
  authFetch<{ requests: InboundRequest[] }>(`/admin/catalog/inbound${kind ? `?kind=${kind}` : ""}`);
export const updateInboundRequest = (id: string, status: InboundRequest["status"]) =>
  send<{ ok: true }>(`/admin/catalog/inbound/${id}`, "PATCH", { status });

/** Public form: no session needed. */
export async function submitInboundRequest(input: {
  kind: InboundKind;
  contactName: string;
  email?: string;
  phone?: string;
  organizationName?: string;
  organizationType?: string;
  cityCorporation?: "DNCC" | "DSCC";
  message: string;
  website?: string;
}): Promise<void> {
  const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/inbound`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw new Error(j?.error?.code ?? "REQUEST_FAILED");
  }
}

// ---------- Dealer: offers, verification, inventory, suppliers, reports ----------

export const makeDealerOffer = (input: {
  collectorId: string;
  paymentMethod?: "CASH" | "MOBILE_BANKING";
  notes?: string;
  items: { material: string; weightKg: number; pricePerKg: number; grade?: MaterialGrade }[];
}) => send<{ transaction: { id: string } }>("/dealers/offers", "POST", input);

export const verifyDealerDelivery = (
  id: string,
  input: { receivedMaterials?: { material: string; weightKg: number; grade?: MaterialGrade }[]; paid?: boolean },
) => send<{ transaction: { id: string } }>(`/dealers/transactions/${id}/accept`, "POST", input);

export const agreeDealerOffer = (id: string) => send<{ transaction: { id: string } }>(`/dealers/transactions/${id}/agree`, "POST");
export const declineDealerOffer = (id: string, reason?: string) =>
  send<{ transaction: { id: string } }>(`/dealers/transactions/${id}/decline`, "POST", { reason });

export interface DealerInventoryItem {
  id: string;
  material: string;
  weightKg: number;
  acquisitionCostBdt: number;
  storageLocation: string | null;
  updatedAt: string;
}
export const getDealerInventory = () => authFetch<{ inventory: DealerInventoryItem[] }>("/dealers/inventory");
export const adjustDealerInventory = (material: string, input: { weightKg: number; storageLocation?: string | null; reason: string }) =>
  send<{ item: DealerInventoryItem }>(`/dealers/inventory/${material}`, "PATCH", input);

export interface DealerSupplier {
  collectorId: string;
  name: string | null;
  phone: string | null;
  serviceArea: string | null;
  vehicleType: string | null;
  verified: boolean;
  purchases: number;
  totalKg: number;
  totalBdt: number;
  lastPurchaseAt: string | null;
}
export const getDealerSuppliers = () => authFetch<{ suppliers: DealerSupplier[] }>("/dealers/suppliers");

export interface DealerReports {
  months: { month: string; kg: number; bdt: number; purchases: number; activeSuppliers: number }[];
  materials: { material: string; kg: number; bdt: number }[];
}
export const getDealerReports = () => authFetch<DealerReports>("/dealers/reports");

// ---------- Government: facilities, partners, programmes, handovers, exports ----------

export type FacilityType = "COLLECTION_POINT" | "TRANSFER_STATION" | "CONTRACTOR_YARD" | "PROCESSOR";
export interface GovFacility {
  id: string;
  name: string;
  facilityType: FacilityType;
  cityCorporation: "DNCC" | "DSCC";
  ward: string | null;
  address: string;
  acceptedCategories: WasteCategory[];
  contactName: string | null;
  contactPhone: string | null;
  agreementReference: string | null;
  agreementDocumentUrl: string | null;
  isActive: boolean;
  _count?: { handovers: number };
}
export type GovFacilityInput = Omit<GovFacility, "id" | "cityCorporation" | "_count">;
export const getGovFacilities = () => authFetch<{ facilities: GovFacility[] }>("/government/authorized-facilities");
export const createGovFacility = (input: GovFacilityInput) => send<{ facility: GovFacility }>("/government/authorized-facilities", "POST", input);
export const updateGovFacility = (id: string, input: Partial<GovFacilityInput>) =>
  send<{ facility: GovFacility }>(`/government/authorized-facilities/${id}`, "PATCH", input);

export type PartnerType = "NGO" | "RECYCLER" | "CONTRACTOR" | "AGENCY" | "CORPORATE" | "COMMUNITY";
export interface GovPartner {
  id: string;
  name: string;
  partnerType: PartnerType;
  cityCorporation: "DNCC" | "DSCC" | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  agreementReference: string | null;
  agreementDocumentUrl: string | null;
  status: "PENDING" | "ACTIVE" | "ENDED";
  notes: string | null;
  programs?: { id: string; title: string; status: string }[];
}
export type GovPartnerInput = Omit<GovPartner, "id" | "cityCorporation" | "programs">;
export const getGovPartners = () => authFetch<{ partners: GovPartner[] }>("/government/partners");
export const createGovPartner = (input: GovPartnerInput) => send<{ partner: GovPartner }>("/government/partners", "POST", input);
export const updateGovPartner = (id: string, input: Partial<GovPartnerInput>) =>
  send<{ partner: GovPartner }>(`/government/partners/${id}`, "PATCH", input);

export interface GovProgramDetail {
  program: {
    id: string;
    title: string;
    description: string | null;
    agency: string;
    targetArea: string;
    targetWeightKg: number;
    collectedWeightKg: number;
    status: string;
    startDate: string;
    endDate: string;
    categories: WasteCategory[];
    partners: { id: string; name: string; partnerType: string; status: string }[];
    handovers: { id: string; receivedWeightKg: number | null; totalWeightKg: number; reviewedAt: string | null; facility: { name: string } | null }[];
  };
  verifiedHandoverKg: number;
  editable: boolean;
}
export const getGovProgram = (id: string) => authFetch<GovProgramDetail>(`/government/programs/${id}`);
export const updateGovProgram = (
  id: string,
  input: Partial<{ title: string; description: string | null; targetArea: string; targetWeightKg: number; status: string; startDate: string; endDate: string; categories: WasteCategory[]; partnerIds: string[] }>,
) => send<{ program: unknown }>(`/government/programs/${id}`, "PATCH", input);

export type HandoverStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "AUTHORIZED"
  | "SCHEDULED"
  | "IN_TRANSIT"
  | "RECEIVED"
  | "ACCEPTED"
  | "DISPUTED"
  | "REJECTED"
  | "CLOSED";

/** Mirrors server/src/lib/handoverStatus.ts (manual moves only). */
export const HANDOVER_NEXT: Partial<Record<HandoverStatus, HandoverStatus[]>> = {
  PENDING: ["UNDER_REVIEW", "AUTHORIZED"],
  UNDER_REVIEW: ["AUTHORIZED"],
  AUTHORIZED: ["SCHEDULED"],
  SCHEDULED: ["IN_TRANSIT", "RECEIVED"],
  IN_TRANSIT: ["RECEIVED", "DISPUTED"],
  RECEIVED: ["DISPUTED"],
  DISPUTED: ["RECEIVED"],
  ACCEPTED: ["CLOSED"],
  REJECTED: ["CLOSED"],
};
export const OPEN_HANDOVER: HandoverStatus[] = ["PENDING", "UNDER_REVIEW", "AUTHORIZED", "SCHEDULED", "IN_TRANSIT", "RECEIVED", "DISPUTED"];

export interface GovHandoverDetail {
  id: string;
  status: HandoverStatus;
  totalWeightKg: number;
  materials: { material: string; weightKg: number }[];
  receivedWeightKg: number | null;
  receivedMaterials: { material: string; weightKg: number }[] | null;
  discrepancyNote: string | null;
  receivingOfficerName: string | null;
  documentUrls: string[] | null;
  scheduledFor: string | null;
  rejectionReason: string | null;
  createdAt: string;
  collector: { fullName: string | null; phone: string | null; collectorProfile: { serviceArea: string } | null };
  facility: GovFacility | null;
  program: { id: string; title: string } | null;
  events: { id: string; status: HandoverStatus; actorRole: string | null; note: string | null; createdAt: string }[];
}
export const getGovHandover = (id: string) => authFetch<{ handover: GovHandoverDetail }>(`/handovers/${id}`);
export const moveGovHandover = (
  id: string,
  input: { status: HandoverStatus; note?: string; facilityId?: string | null; programId?: string | null; scheduledFor?: string; discrepancyNote?: string; receivingOfficerName?: string; documentUrls?: string[] },
) => send<{ handover: unknown }>(`/handovers/${id}/status`, "PATCH", input);
export const verifyGovHandover = (
  id: string,
  input: { receivedMaterials?: { material: string; weightKg: number }[]; discrepancyNote?: string; receivingOfficerName?: string; documentUrls?: string[] },
) => send<{ handover: unknown }>(`/handovers/${id}/accept`, "POST", input);

export const logGovReportExport = (input: { format: "CSV" | "PDF"; range: string; category?: WasteCategory }) =>
  send<{ ok: true }>("/government/reports/exports", "POST", input);
export const getGovReportExports = () =>
  authFetch<{ exports: { id: string; format: string; range: string; category?: string; exportedBy: string; createdAt: string }[] }>(
    "/government/reports/exports",
  );
