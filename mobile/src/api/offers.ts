import { request } from "./client";

export interface Offer {
  id: string;
  pickupRequestId: string;
  collectorId: string;
  bidAmount: number;
  bidAmountsPerKg: Record<string, number> | null;
  message: string | null;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  createdAt: string;
}

export interface SubmitOfferInput {
  pickupRequestId: string;
  /** Estimated total, in BDT. */
  bidAmount: number;
  /** BDT per kg, keyed by waste category. */
  bidAmountsPerKg: Record<string, number>;
  message?: string;
}

export const submitOffer = (input: SubmitOfferInput) => request<{ offer: Offer }>("/offers", { method: "POST", body: input });

export const acceptOffer = (offerId: string) =>
  request<{ offer: Offer; pickup: { id: string; status: "ASSIGNED" } }>(`/offers/${encodeURIComponent(offerId)}/accept`, {
    method: "POST",
  });
