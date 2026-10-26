import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createComplaint, listComplaints } from "@/api/complaints";
import { queryKeys } from "@/features/queryKeys";

export function useComplaints() {
  return useQuery({ queryKey: queryKeys.complaints, queryFn: async () => (await listComplaints()).complaints });
}

export function useCreateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createComplaint,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.complaints }),
  });
}
