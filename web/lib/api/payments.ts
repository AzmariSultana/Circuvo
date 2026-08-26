import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export interface PaymentRecord {
  id: string;
  pickupId: string | null;
  bulkRequestId: string | null;
  customerId: string;
  payerId: string;
  amount: number;
  paymentMethod: "CASH" | "CARD" | "MOBILE_BANKING" | "SSLCOMMERZ" | "COD" | "NOT_SELECTED";
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
  transactionId: string | null;
  createdAt: string;
  updatedAt: string;
  customer: {
    fullName: string;
    accountType: "HOUSEHOLD" | null;
    email: string;
  };
  payer: {
    fullName: string;
    accountType: "HOUSEHOLD" | null;
    email: string;
  };
  pickup?: { id: string; createdAt: string; } | null;
  bulkRequest?: { id: string; createdAt: string; } | null;
}

export function listPaymentsHistory(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<PaymentRecord>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(`/payments/history${query ? `?${query}` : ""}`, { method: "GET" });
}
