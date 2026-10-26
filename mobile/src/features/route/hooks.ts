import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getActiveRoute, getSuggestedRoute, startRoute } from "@/api/routes";
import { queryKeys } from "@/features/queryKeys";

export function useActiveRoute() {
  return useQuery({ queryKey: queryKeys.route.active, queryFn: async () => (await getActiveRoute()).routePlan });
}

/** Only fetched when no route is running — the server plans from today's assigned stops. */
export function useSuggestedRoute(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.route.suggested, queryFn: getSuggestedRoute, enabled });
}

export function useStartRoute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startRoute,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.route.active });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
}
