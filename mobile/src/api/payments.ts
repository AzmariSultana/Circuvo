import { request } from "./client";
import type { Paginated, PageParams } from "./types";

export type PaymentMethod = "CASH" | "CARD" | "MOBILE_BANKING" | "SSLCOMMERZ" | "COD" | "NOT_SELECTED";
export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";

/** Collectors pay households for weighed recyclables (server/src/routes/payments.ts). */
export interface PaymentRecord {
  id: string;
  pickupId: string | null;
  customerId: string;
  payerId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  transactionId: string | null;
  createdAt: string;
  customer: { fullName: string; email: string };
  payer: { fullName: string; email: string };
}

export const listPayments = (params?: PageParams) =>
  request<Paginated<PaymentRecord>>("/payments/history", { query: { ...params } });

/** Records a cash payment for a completed pickup. */
export const payCash = (pickupId: string) => request<unknown>("/payments/cod", { method: "POST", body: { pickupId } });

/** Starts an SSLCommerz session; open `gatewayUrl` in a browser to pay. */
export const startOnlinePayment = (pickupId: string) =>
  request<{ gatewayUrl: string }>("/payments/initiate", { method: "POST", body: { pickupId } });
