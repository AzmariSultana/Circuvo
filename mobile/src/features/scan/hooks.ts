import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { UploadFile } from "@/api/client";
import { estimateWaste, getWasteScan, listWasteScans, scanWaste } from "@/api/wasteAnalysis";
import { queryKeys } from "@/features/queryKeys";
import { useI18n } from "@/i18n/I18nProvider";

export function useRecentScans() {
  return useQuery({
    queryKey: queryKeys.scans.list(),
    queryFn: async () => (await listWasteScans({ limit: 5 })).items,
  });
}

export function useScan(reportId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.scans.detail(reportId ?? ""),
    queryFn: () => getWasteScan(reportId!),
    enabled: Boolean(reportId),
  });
}

export function useRunScan() {
  const queryClient = useQueryClient();
  const { locale } = useI18n();
  return useMutation({
    mutationFn: ({ files, description }: { files: UploadFile[]; description?: string }) => scanWaste(files, locale, description),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.scans.list() }),
  });
}

export function useEstimateScan() {
  const queryClient = useQueryClient();
  const { locale } = useI18n();
  return useMutation({
    mutationFn: ({ reportId, answers }: { reportId: string; answers: Record<string, string> }) => estimateWaste(reportId, answers, locale),
    onSuccess: (report) => queryClient.setQueryData(queryKeys.scans.detail(report.id), report),
  });
}
