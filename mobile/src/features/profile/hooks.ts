import { useQuery } from "@tanstack/react-query";

import { getMyProfile } from "@/api/users";
import { queryKeys } from "@/features/queryKeys";

export function useProfile() {
  return useQuery({ queryKey: queryKeys.profile, queryFn: async () => (await getMyProfile()).user });
}
