import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { getNotifications, markAllNotificationsRead, markNotificationRead } from "@/api/notifications";
import { queryKeys } from "@/features/queryKeys";
import { getSocket, SocketEvent } from "@/lib/socket";

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications,
    queryFn: ({ pageParam }) => getNotifications({ cursor: pageParam, limit: 20 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function useHasUnread(): boolean {
  const { data } = useNotifications();
  return data?.pages[0]?.items.some((n) => !n.isRead) ?? false;
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

/**
 * Mount once per signed-in area: every server notification refreshes the inbox,
 * and — since most notifications are about a pickup — the pickup and job caches.
 */
export function useLiveNotifications(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    const handle = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      void queryClient.invalidateQueries({ queryKey: queryKeys.pickups.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    };
    socket.on(SocketEvent.notification, handle);
    return () => {
      socket.off(SocketEvent.notification, handle);
    };
  }, [queryClient]);
}
