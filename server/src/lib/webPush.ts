import * as webpush from "web-push"; // v4 is ESM with named exports only (no default)
import { prisma } from "./prisma";
import { env } from "./env";
import { logger } from "./logger";
import {
  formatPushPayloadJson,
  isGoneSubscriptionError,
  MAX_PUSH_SUBSCRIPTIONS_PER_USER,
  type PushSubscriptionInput,
  type WebPushPayload,
} from "./webPushHelpers";

export * from "./webPushHelpers";

let vapidConfigured = false;
let vapidInvalid = false;

export function isWebPushConfigured(): boolean {
  if (vapidInvalid) return false;
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return false;
  if (!vapidConfigured) {
    try {
      webpush.setVapidDetails(
        env.VAPID_SUBJECT || "mailto:support@circuvo.com",
        env.VAPID_PUBLIC_KEY,
        env.VAPID_PRIVATE_KEY,
      );
      vapidConfigured = true;
    } catch (err) {
      vapidInvalid = true;
      logger.error({ err }, "Invalid VAPID configuration; web push disabled");
      return false;
    }
  }
  return true;
}

export function getWebPushPublicConfig(): { enabled: boolean; publicKey: string | null } {
  const enabled = isWebPushConfigured();
  return {
    enabled,
    publicKey: enabled ? env.VAPID_PUBLIC_KEY : null,
  };
}

export async function upsertPushSubscription(
  userId: string,
  input: PushSubscriptionInput,
  userAgent?: string | null,
) {
  const cleanedUa = userAgent?.trim().slice(0, 255) || null;

  return prisma.$transaction(async (tx) => {
    const saved = await tx.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      update: {
        userId,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent: cleanedUa,
      },
      create: {
        userId,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent: cleanedUa,
      },
      select: {
        id: true,
        endpoint: true,
        updatedAt: true,
      },
    });

    // Bound stored push endpoints per account so device churn stays O(1) at scale.
    const overflow = await tx.pushSubscription.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: MAX_PUSH_SUBSCRIPTIONS_PER_USER,
      select: { id: true },
    });

    if (overflow.length > 0) {
      await tx.pushSubscription.deleteMany({
        where: { id: { in: overflow.map((row) => row.id) } },
      });
    }

    return saved;
  });
}

export async function deletePushSubscription(userId: string, endpoint?: string): Promise<number> {
  const result = await prisma.pushSubscription.deleteMany({
    where: endpoint ? { userId, endpoint } : { userId },
  });
  return result.count;
}

export async function sendWebPushToUser(userId: string, payload: WebPushPayload): Promise<void> {
  if (!isWebPushConfigured()) return;

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }],
      take: MAX_PUSH_SUBSCRIPTIONS_PER_USER,
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subscriptions.length === 0) return;

    const encoded = formatPushPayloadJson(payload);
    const staleIds: string[] = [];

    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          encoded,
          { TTL: 3600 },
        ),
      ),
    );

    results.forEach((result, index) => {
      if (result.status !== "rejected") return;
      const sub = subscriptions[index];
      if (!sub) return;
      if (isGoneSubscriptionError(result.reason)) {
        staleIds.push(sub.id);
      } else {
        logger.debug({ err: result.reason, userId, subscriptionId: sub.id }, "Web push dispatch error");
      }
    });

    if (staleIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: staleIds } },
      });
      logger.info({ userId, prunedCount: staleIds.length }, "Pruned expired web push subscriptions");
    }
  } catch (err) {
    logger.warn({ err, userId }, "Failed sending web push notification");
  }
}
