import { authFetch } from "./auth";

export type ReferralPickupCode = "PENDING" | "IN_PROGRESS" | "NO_QUALIFIED_PICKUP" | "COMPLETED";
export type ReferralRewardCode = "REWARDED" | "PENDING_APPROVAL" | "WAITING";

export interface ReferralHistoryItem {
  id: string;
  friendName: string;
  registrationDate: string;
  firstPickupStatus: string;
  firstPickupStatusCode?: ReferralPickupCode;
  rewardStatus: string;
  rewardStatusCode?: ReferralRewardCode;
  greenPointsEarned: string;
}

export interface ReferralDashboardData {
  referralCode: string;
  friendsInvited: number;
  successfulReferrals: number;
  referralPointsEarned: number;
  milestonesClaimed: number[];
  history: ReferralHistoryItem[];
  nextCursor: string | null;
}

export function getReferralDashboard(cursor?: string): Promise<ReferralDashboardData> {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authFetch<ReferralDashboardData>(`/referrals/dashboard${qs}`, {
    method: "GET",
  });
}
