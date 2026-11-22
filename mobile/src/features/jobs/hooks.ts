import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { submitOffer } from "@/api/offers";
import * as api from "@/api/pickups";
import type { PickupStatus, PickupStopReason } from "@/api/pickups";
import { queryKeys } from "@/features/queryKeys";
import { getSocket, SocketEvent } from "@/lib/socket";

export function useOpenJobs(enabled = true) {
  return useQuery({
    queryKey: queryKeys.jobs.open(),
    queryFn: async () => (await api.listOpenPickups()).pickups,
    enabled,
  });
}

export function useAssignedJobs(enabled = true) {
  return useQuery({
    queryKey: queryKeys.jobs.assigned(),
    queryFn: async () => (await api.listAssignedPickups({ limit: 50 })).items,
    enabled,
  });
}

export function useJobHistory(enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.jobs.history(),
    queryFn: ({ pageParam }) => api.listCollectorHistory({ cursor: pageParam, limit: 20 }),
    enabled,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

/**
 * A single job, read from the open board or the assigned list, collectors can't
 * fetch an unassigned pickup by id, so both lists are the source of truth.
 */
export function useJob(pickupId: string) {
  const open = useOpenJobs();
  const assigned = useAssignedJobs();
  const job = assigned.data?.find((p) => p.id === pickupId) ?? open.data?.find((p) => p.id === pickupId);
  return {
    job,
    isAssigned: Boolean(assigned.data?.some((p) => p.id === pickupId)),
    isPending: open.isPending && assigned.isPending,
    error: !job ? (assigned.error ?? open.error) : null,
  };
}

export function useSubmitOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitOffer,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.open() }),
  });
}

export function useIgnoreJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.ignorePickup,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.open() }),
  });
}

export function useStopJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pickupId, reason, customReason }: { pickupId: string; reason: PickupStopReason; customReason?: string }) =>
      api.stopPickup(pickupId, reason, customReason),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all }),
  });
}

/** Keeps the board live: jobs claimed by other collectors or assigned to us refresh the lists. */
export function useLiveJobs(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    const refreshOpen = () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.open() });
    const refreshAll = () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    socket.on(SocketEvent.pickupClaimed, refreshOpen);
    socket.on(SocketEvent.jobAssigned, refreshAll);
    return () => {
      socket.off(SocketEvent.pickupClaimed, refreshOpen);
      socket.off(SocketEvent.jobAssigned, refreshAll);
    };
  }, [queryClient]);
}

// Collector-side status transitions are socket-only on the server (realtime/pickupEvents.ts).

export function emitStatus(pickupId: string, status: Extract<PickupStatus, "EN_ROUTE" | "ARRIVED">): void {
  getSocket().emit(SocketEvent.statusUpdate, { pickupRequestId: pickupId, status });
}

/** Weighed kg and a scale-reading photo (uploaded URL) for every item; the server requires both. */
export function emitWeights(pickupId: string, weights: Record<string, number>, scalePhotos: Record<string, string>): void {
  getSocket().emit(SocketEvent.submitWeights, { pickupRequestId: pickupId, weights, scalePhotos });
}

export function emitLocation(pickupId: string, lat: number, lng: number): void {
  getSocket().emit(SocketEvent.locationUpdate, { pickupRequestId: pickupId, lat, lng });
}
