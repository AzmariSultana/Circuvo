import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export type NotificationType =
  | "PICKUP_STATUS_UPDATE"
  | "OFFER_RECEIVED"
  | "REMINDER"
  | "VERIFICATION_UPDATE"
  | "COMPLAINT_UPDATE"
  | "ROUTE_UPDATE"
  | "SUPPORT_MESSAGE"
  | "SECURITY_ALERT"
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
  /** The same notification in both languages, when the server knows how it was built. */
  texts?: { bn: { title: string; message: string }; en: { title: string; message: string } };
}

/** Title and message in the site's current language; older notifications keep the text they were sent with. */
export function notificationText(n: Notification, locale: string): { title: string; message: string } {
  return n.texts?.[locale === "en" ? "en" : "bn"] ?? { title: n.title, message: n.message };
}

export interface WebPushPublicConfig {
  enabled: boolean;
  publicKey: string | null;
}

export interface WebPushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationsPage extends PaginatedResult<Notification> {
  unreadCount?: number;
}

export async function getNotifications(params?: {
  cursor?: string;
  limit?: number;
}): Promise<NotificationsPage> {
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

export async function getPushConfig(): Promise<WebPushPublicConfig> {
  return authFetch<WebPushPublicConfig>("/notifications/push/config");
}

export async function subscribeWebPush(
  subscription: WebPushSubscriptionPayload,
): Promise<{ subscribed: boolean; endpoint: string }> {
  return authFetch("/notifications/push/subscribe", {
    method: "POST",
    body: JSON.stringify(subscription),
  });
}

export async function unsubscribeWebPush(
  endpoint?: string,
): Promise<{ unsubscribed: boolean; removed: number }> {
  return authFetch("/notifications/push/subscribe", {
    method: "DELETE",
    body: JSON.stringify(endpoint ? { endpoint } : {}),
  });
}
