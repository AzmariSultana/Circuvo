import { useQuery } from "@tanstack/react-query";

import { listCollectors, type CollectorFilters } from "@/api/collectors";
import { queryKeys } from "@/features/queryKeys";

export function useCollectors(filters: CollectorFilters) {
  return useQuery({
    queryKey: queryKeys.collectors(filters),
    queryFn: () => listCollectors(filters),
    placeholderData: (previous) => previous,
  });
}
