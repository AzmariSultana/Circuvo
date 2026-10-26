import { request } from "./client";

export interface ReferralFriend {
  id: string;
  friendName: string;
  registrationDate: string;
  firstPickupStatus: string;
  rewardStatus: string;
  greenPointsEarned: string;
}

export interface ReferralDashboard {
  referralCode: string;
  friendsInvited: number;
  successfulReferrals: number;
  referralPointsEarned: number;
  milestonesClaimed: number[];
  history: ReferralFriend[];
}

export const getReferralDashboard = () => request<ReferralDashboard>("/referrals/dashboard");
