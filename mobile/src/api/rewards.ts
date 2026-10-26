import { request } from "./client";
import type { MembershipLevel, Paginated, PageParams } from "./types";

export interface RewardsBalance {
  greenPointsBalance: number;
  totalGreenPoints: number;
  membershipLevel: MembershipLevel;
  membershipBadge: string;
  nextDiscountEligibleDate: string | null;
  discountCouponClaimed: boolean;
  nextGiftEligibleDate: string | null;
  giftClaimed: boolean;
}

export interface PointsTransaction {
  id: string;
  pickupRequestId: string | null;
  points: number;
  category: "PICKUP" | "BONUS" | "REFERRAL" | "LOYALTY" | "OTHER";
  type: "EARNED" | "REDEEMED";
  description: string;
  createdAt: string;
}

export const getRewardsBalance = () => request<RewardsBalance>("/rewards/balance");
export const getRewardsHistory = (params?: PageParams) =>
  request<Paginated<PointsTransaction>>("/rewards/history", { query: { ...params } });
