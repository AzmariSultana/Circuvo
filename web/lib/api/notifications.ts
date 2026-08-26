import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export type NotificationType =
  | "PICKUP_STATUS_UPDATE"
  | "OFFER_RECEIVED"
  | "REMINDER"
  | "VERIFICATION_UPDATE"
  | "COMPLAINT_UPDATE"
  | "GENERIC";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  relatedPickupRequestId: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function getNotifications(params?: {
  cursor?: string;
  limit?: number;
}): Promise<PaginatedResult<Notification>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(`/notifications${query ? `?${query}` : ""}`);
}

export async function markNotificationAsRead(id: string): Promise<Notification> {
  return authFetch(`/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsAsRead(): Promise<{ success: boolean }> {
  return authFetch("/notifications/read-all", { method: "PATCH" });
}
