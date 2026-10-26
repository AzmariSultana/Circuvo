import { request } from "./client";
import type { Paginated, PageParams } from "./types";

export type NotificationType =
  | "PICKUP_STATUS_UPDATE"
  | "OFFER_RECEIVED"
  | "REMINDER"
  | "VERIFICATION_UPDATE"
  | "COMPLAINT_UPDATE"
  | "GENERIC";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  relatedPickupRequestId: string | null;
  createdAt: string;
}

export const getNotifications = (params?: PageParams) =>
  request<Paginated<AppNotification>>("/notifications", { query: { ...params } });
export const markNotificationRead = (notificationId: string) =>
  request<AppNotification>(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" });
export const markAllNotificationsRead = () => request<{ success: boolean }>("/notifications/read-all", { method: "PATCH" });
