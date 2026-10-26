import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { acceptOffer } from "@/api/offers";
import * as api from "@/api/pickups";
import { queryKeys } from "@/features/queryKeys";
import { getSocket, SocketEvent, type LocationPayload, type PickupErrorPayload, type StatusPayload } from "@/lib/socket";

const PAGE_SIZE = 20;

export function usePickups(enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: queryKeys.pickups.list(),
    queryFn: ({ pageParam }) => api.listPickups({ cursor: pageParam, limit: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function usePickup(pickupId: string) {
  return useQuery({
    queryKey: queryKeys.pickups.detail(pickupId),
    queryFn: async () => (await api.getPickup(pickupId)).pickup,
  });
}

export function usePickupOffers(pickupId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.pickups.offers(pickupId),
    queryFn: async () => (await api.getPickupOffers(pickupId, { limit: 50 })).items,
    enabled,
  });
}

/** GET /pickups/:id leaves out the collector, so tracking is also where the household reads who is coming. */
export function usePickupTracking(pickupId: string, live: boolean) {
  return useQuery({
    queryKey: queryKeys.pickups.tracking(pickupId),
    queryFn: () => api.getPickupTracking(pickupId),
    refetchInterval: live ? 30_000 : false,
  });
}

export function usePickupReminder() {
  return useQuery({ queryKey: queryKeys.pickups.reminder(), queryFn: api.getPickupReminder, staleTime: 5 * 60_000 });
}

function useInvalidatePickup() {
  const queryClient = useQueryClient();
  return (pickupId: string) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.detail(pickupId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.list() });
  };
}

export function useAcceptOffer(pickupId: string) {
  const invalidate = useInvalidatePickup();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acceptOffer,
    onSuccess: () => {
      invalidate(pickupId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.offers(pickupId) });
    },
  });
}

export function useCancelPickup(pickupId: string) {
  const invalidate = useInvalidatePickup();
  return useMutation({ mutationFn: () => api.cancelPickup(pickupId), onSuccess: () => invalidate(pickupId) });
}

export function useRatePickup(pickupId: string) {
  const invalidate = useInvalidatePickup();
  return useMutation({
    mutationFn: ({ score, comment }: { score: number; comment?: string }) => api.ratePickup(pickupId, score, comment),
    onSuccess: () => invalidate(pickupId),
  });
}

export function useCreatePickup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createPickup,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.all }),
  });
}

interface PickupRoomHandlers {
  onLocation?: (payload: LocationPayload) => void;
  onError?: (payload: PickupErrorPayload) => void;
}

/**
 * Joins the pickup's realtime room while mounted. Status changes and new offers
 * refresh the cached pickup; location updates go to `onLocation`.
 */
export function usePickupRoom(pickupId: string | undefined, { onLocation, onError }: PickupRoomHandlers = {}) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!pickupId) return;
    const socket = getSocket();

    const join = () => socket.emit(SocketEvent.join, { pickupRequestId: pickupId });
    const handleStatus = (payload: StatusPayload) => {
      if (payload.pickupRequestId !== pickupId) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    };
    const handleOffer = (payload: { pickupRequestId: string }) => {
      if (payload.pickupRequestId !== pickupId) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.offers(pickupId) });
    };
    const handleLocation = (payload: LocationPayload) => {
      if (payload.pickupRequestId === pickupId) onLocation?.(payload);
    };
    const handleError = (payload: PickupErrorPayload) => {
      if (!payload.pickupRequestId || payload.pickupRequestId === pickupId) onError?.(payload);
    };

    join();
    socket.on("connect", join);
    socket.on(SocketEvent.status, handleStatus);
    socket.on(SocketEvent.offerCreated, handleOffer);
    socket.on(SocketEvent.location, handleLocation);
    socket.on(SocketEvent.error, handleError);

    return () => {
      socket.off("connect", join);
      socket.off(SocketEvent.status, handleStatus);
      socket.off(SocketEvent.offerCreated, handleOffer);
      socket.off(SocketEvent.location, handleLocation);
      socket.off(SocketEvent.error, handleError);
    };
  }, [pickupId, queryClient, onLocation, onError]);
}

/** Household confirms or disputes the collector's measured weights. */
export function respondToWeights(pickupId: string, accept: boolean): void {
  getSocket().emit(accept ? SocketEvent.acceptWeights : SocketEvent.rejectWeights, { pickupRequestId: pickupId });
}
