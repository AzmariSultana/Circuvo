import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { getRewardsBalance, getRewardsHistory } from "@/api/rewards";
import type { MembershipLevel } from "@/api/types";
import { queryKeys } from "@/features/queryKeys";

export function useRewardsBalance() {
  return useQuery({ queryKey: queryKeys.rewards.balance, queryFn: getRewardsBalance });
}

export function useRewardsHistory() {
  return useInfiniteQuery({
    queryKey: queryKeys.rewards.history,
    queryFn: ({ pageParam }) => getRewardsHistory({ cursor: pageParam, limit: 20 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

/**
 * Lifetime-points thresholds per tier. Mirrors server/src/lib/rewards.ts —
 * update both together.
 */
export const MEMBERSHIP_TIERS: { level: MembershipLevel; label: string; minPoints: number }[] = [
  { level: "BRONZE", label: "Bronze", minPoints: 0 },
  { level: "SILVER", label: "Silver", minPoints: 501 },
  { level: "GOLD", label: "Gold", minPoints: 1501 },
  { level: "PLATINUM", label: "Platinum", minPoints: 3000 },
];

export function nextTier(totalPoints: number) {
  return MEMBERSHIP_TIERS.find((tier) => tier.minPoints > totalPoints) ?? null;
}
