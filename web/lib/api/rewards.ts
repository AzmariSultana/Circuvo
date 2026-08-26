import { authFetch, readCsrfToken } from "./auth";

export interface RewardsBalance {
  greenPointsBalance: number;
  totalGreenPoints: number;
  membershipLevel: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
  membershipBadge: string;
  lastDiscountClaimDate: string | null;
  nextDiscountEligibleDate: string | null;
  discountCouponClaimed: boolean;
  selectedGift: string | null;
  giftClaimDate: string | null;
  nextGiftEligibleDate: string | null;
  giftClaimed: boolean;
  lastTreePlantationClaimDate?: string | null;
  nextTreePlantationEligibleDate?: string | null;
  treePlantationClaimed?: boolean;
  sustainabilityCertificateUrl?: string | null;
}

export function getRewardsBalance(): Promise<RewardsBalance> {
  return authFetch<RewardsBalance>("/rewards/balance", { method: "GET" });
}

export interface RewardReason {
  materials: { category: string; weight: number; points: number }[];
  bonuses: { name: string; points: number }[];
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
}

export type TransactionCategory = "PICKUP" | "BONUS" | "REFERRAL" | "LOYALTY" | "OTHER";

export interface GreenPointsTransaction {
  id: string;
  pickupRequestId: string | null;
  points: number;
  basePoints: number | null;
  bonusPoints: number | null;
  totalPoints: number | null;
  category: TransactionCategory;
  rewardReason: RewardReason | null;
  type: "EARNED" | "REDEEMED";
  description: string;
  createdAt: string;
}

export interface PaginatedTransactions<T> {
  items: T[];
  nextCursor: string | null;
}

export function getRewardsHistory(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedTransactions<GreenPointsTransaction>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(`/rewards/history${query ? `?${query}` : ""}`, { method: "GET" });
}

export interface ClaimPlatinumGiftResult {
  selectedGift: string;
  giftClaimDate: string;
  nextGiftEligibleDate: string;
  giftClaimed: boolean;
}

export function claimPlatinumGift(gift: string): Promise<ClaimPlatinumGiftResult> {
  return authFetch<ClaimPlatinumGiftResult>("/rewards/claim-gift", {
    method: "POST",
    body: JSON.stringify({ gift }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function claimTreePlantation(): Promise<{ lastTreePlantationClaimDate: string; nextTreePlantationEligibleDate: string; treePlantationClaimed: boolean }> {
  return authFetch("/rewards/claim-tree-plantation", {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() || "" },
  });
}

export interface ClaimDiscountResult {
  lastDiscountClaimDate: string;
  nextDiscountEligibleDate: string;
  discountCouponClaimed: boolean;
}

export function claimDiscount(): Promise<ClaimDiscountResult> {
  return authFetch<ClaimDiscountResult>("/rewards/claim-discount", {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}
