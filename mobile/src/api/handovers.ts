import { request } from "./client";

/** A collector's weighed stock and hand-overs to the city corporation (server/src/routes/handovers.ts). */
export interface StockLine {
  id: string;
  material: string;
  weightKg: number;
}

export interface StockOverview {
  stock: StockLine[];
  summary: {
    totalCurrentStock: number;
    todayCollection: number;
    thisWeekCollection: number;
    pendingHandoverWeight: number;
  };
  hasPendingHandover: boolean;
}

export interface Handover {
  id: string;
  status: "PENDING" | "UNDER_REVIEW" | "AUTHORIZED" | "SCHEDULED" | "IN_TRANSIT" | "RECEIVED" | "ACCEPTED" | "DISPUTED" | "REJECTED" | "CLOSED";
  totalWeightKg: number;
  materials: StockLine[];
  rejectionReason?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export const getStock = () => request<StockOverview>("/handovers/stock");
export const listHandovers = () => request<{ handovers: Handover[]; handoversEnabled?: boolean }>("/handovers");
/** Hands over all current stock in one request; only one may be pending at a time. */
export const requestHandover = () => request<{ handover: Handover }>("/handovers", { method: "POST" });
