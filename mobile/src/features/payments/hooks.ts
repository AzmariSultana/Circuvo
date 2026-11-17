import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";

import { answerCashPayment, listPayments, payCash, startOnlinePayment } from "@/api/payments";
import type { PickupSummary } from "@/api/pickups";
import { queryKeys } from "@/features/queryKeys";
import { itemKey } from "@/features/catalog/hooks";

export function usePayments() {
  return useInfiniteQuery({
    queryKey: queryKeys.payments,
    queryFn: ({ pageParam }) => listPayments({ cursor: pageParam, limit: 20 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

/**
 * What the collector owes: each weighed kilo at the accepted offer's rate.
 * Same formula as server/src/lib/paymentCalculator.ts.
 */
export function amountOwed(pickup: PickupSummary): number {
  const rates = pickup.bidAmountsPerKg ?? {};
  return pickup.items.reduce((sum, item) => sum + (item.exactWeightKg ?? 0) * (rates[itemKey(item)] ?? 0), 0);
}

export type PayMethod = "cash" | "online";

/**
 * Cash is reported now and completes once the household confirms receipt. Online opens the SSLCommerz checkout in an in-app
 * browser; its result arrives through the gateway's server callback, so both lists
 * are refreshed once the browser closes.
 */
export function usePayForPickup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pickupId, method }: { pickupId: string; method: PayMethod }) => {
      if (method === "cash") {
        await payCash(pickupId);
        return;
      }
      const { gatewayUrl } = await startOnlinePayment(pickupId);
      await WebBrowser.openBrowserAsync(gatewayUrl);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.history() });
    },
  });
}

/** Household answers a collector's "paid in cash" claim. */
export function useAnswerCashPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pickupId, received }: { pickupId: string; received: boolean }) => answerCashPayment(pickupId, received),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.payments });
    },
  });
}
