import type { NotificationType, Role } from "@prisma/client";
import { z } from "zod";

export const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 10;

const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge (Chromium), Android
  "push.services.mozilla.com", // Firefox
  "push.apple.com", // Safari (web.push.apple.com)
  "notify.windows.com", // legacy Edge / Windows
];

export function isAllowedPushEndpoint(
  endpoint: string,
  nodeEnv: string = process.env.NODE_ENV ?? "development",
): boolean {
  try {
    const parsed = new URL(endpoint);
    // Only real browser push services: the server POSTs to this URL, so any other host is an SSRF vector.
    if (parsed.protocol === "https:") return PUSH_SERVICE_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
    return nodeEnv !== "production" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url("Invalid push endpoint URL")
    .max(2048)
    .refine((value) => isAllowedPushEndpoint(value), {
      message: "Push endpoint must use HTTPS",
    }),
  keys: z.object({
    p256dh: z.string().trim().min(16).max(512),
    auth: z.string().trim().min(8).max(256),
  }),
});

export const unsubscribePushSchema = z.object({
  endpoint: z.string().trim().url().max(2048).optional(),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export function resolveNotificationUrl(
  type: NotificationType,
  relatedPickupRequestId?: string | null,
  userRole?: Role | null,
): string {
  if (type === "SECURITY_ALERT") {
    return userRole === "COLLECTOR" ? "/collector/profile" : "/profile";
  }
  if (type === "SUPPORT_MESSAGE") {
    if (userRole === "COLLECTOR") return "/collector?support=chat";
    if (userRole === "ADMIN") return "/admin/inbox?queue=support";
    return "/dashboard?support=chat";
  }
  if (type === "VERIFICATION_UPDATE") {
    return "/collector/profile";
  }
  if (type === "COMPLAINT_UPDATE") {
    return userRole === "COLLECTOR" ? "/collector/complaints" : "/dashboard/pickups";
  }
  if (type === "ROUTE_UPDATE") {
    return relatedPickupRequestId ? "/dashboard/pickups" : "/collector/route";
  }
  if (userRole === "COLLECTOR") {
    return relatedPickupRequestId ? "/collector/route" : "/collector";
  }
  return relatedPickupRequestId ? "/dashboard/pickups" : "/dashboard";
}

export function formatPushPayloadJson(payload: WebPushPayload): string {
  const title = payload.title.trim().slice(0, 120) || "Circuvo";
  const body = payload.body.trim().slice(0, 400);
  const url = payload.url && payload.url.startsWith("/") ? payload.url : "/";
  const tag = payload.tag ? payload.tag.slice(0, 80) : "circuvo-notification";

  return JSON.stringify({
    title,
    body,
    url,
    tag,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  });
}

export function isGoneSubscriptionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const statusCode = (err as { statusCode?: unknown }).statusCode;
  return statusCode === 404 || statusCode === 410;
}
