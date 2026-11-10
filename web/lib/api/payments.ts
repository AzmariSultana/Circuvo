import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export interface PaymentRecord {
  id: string;
  pickupId: string | null;
  customerId: string;
  payerId: string;
  amount: number;
  paymentMethod: "CASH" | "CARD" | "MOBILE_BANKING" | "SSLCOMMERZ" | "COD" | "NOT_SELECTED";
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
  transactionId: string | null;
  cashDisputedAt?: string | null;
  cashRejectionCount?: number;
  createdAt: string;
  updatedAt: string;
  /** Emails are only included for admins. */
  customer: {
    fullName: string;
    accountType: "HOUSEHOLD" | null;
    email?: string;
  };
  payer: {
    fullName: string;
    accountType: "HOUSEHOLD" | null;
    email?: string;
  };
  pickup?: { id: string; createdAt: string; } | null;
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

/** A cash payment the collector reported, waiting for the household to confirm. */
export function isAwaitingCashConfirmation(p: Pick<PaymentRecord, "paymentMethod" | "status">): boolean {
  return p.paymentMethod === "COD" && p.status === "PENDING";
}

/** Household confirms they received the collector's cash. */
export function confirmCashPayment(pickupId: string): Promise<{ success: boolean }> {
  return authFetch(`/payments/${encodeURIComponent(pickupId)}/confirm-cash`, { method: "POST" });
}

/** Household reports the collector's cash never arrived. */
export function rejectCashPayment(pickupId: string): Promise<{ success: boolean }> {
  return authFetch(`/payments/${encodeURIComponent(pickupId)}/reject-cash`, { method: "POST" });
}
