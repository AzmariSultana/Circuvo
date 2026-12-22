import { Router } from "express";
import { requireCsrf } from "../lib/csrf";
import { isMissingTemplateColumn, withTexts } from "../lib/notificationText";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/rbac";
import { sendData, sendError } from "../lib/apiResponse";
import { asyncHandler } from "../lib/asyncHandler";
import { writeRateLimiter } from "../middleware/security";
import { sendValidationError } from "../lib/validationError";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import {
  deletePushSubscription,
  getWebPushPublicConfig,
  pushSubscriptionSchema,
  unsubscribePushSchema,
  upsertPushSubscription,
} from "../lib/webPush";

export const notificationsRouter = Router();

/** Every notification column except template, for queries that must work before the migration runs. */
const BASE_FIELDS = {
  id: true,
  userId: true,
  type: true,
  title: true,
  message: true,
  isRead: true,
  relatedPickupRequestId: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** A page of notifications; still works before the template column exists (it is then just omitted). */
async function listNotifications(userId: string, query: Parameters<typeof paginationArgs>[0]) {
  const args = {
    where: { userId },
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    ...paginationArgs(query),
  };
  try {
    return await prisma.notification.findMany(args);
  } catch (error) {
    if (!isMissingTemplateColumn(error)) throw error;
    return prisma.notification.findMany({
      ...args,
      select: BASE_FIELDS,
    });
  }
}

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const query = paginationQuerySchema.parse(req.query);
    const [notifications, unreadCount] = await Promise.all([
      listNotifications(req.user!.id, query),
      prisma.notification.count({
        where: { userId: req.user!.id, isRead: false },
      }),
    ]);
    const { items, nextCursor } = paginateResults(notifications, query.limit);

    // Each item carries both languages (texts.bn / texts.en) when it was built from a template.
    sendData(res, 200, { items: items.map(withTexts), nextCursor, unreadCount });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.get(
  "/push/config",
  asyncHandler(async (_req, res) => {
    sendData(res, 200, getWebPushPublicConfig());
  }),
);

notificationsRouter.post(
  "/push/subscribe",
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const config = getWebPushPublicConfig();
    if (!config.enabled) {
      sendError(res, 503, "PUSH_NOT_CONFIGURED", "Web push notifications are not configured on this server.");
      return;
    }

    const parsed = pushSubscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const saved = await upsertPushSubscription(
      req.user!.id,
      parsed.data,
      req.get("user-agent") ?? null,
    );

    sendData(res, 201, { subscription: saved });
  }),
);

notificationsRouter.delete(
  "/push/subscribe",
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = unsubscribePushSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const removed = await deletePushSubscription(req.user!.id, parsed.data.endpoint);
    sendData(res, 200, { success: true, removed });
  }),
);

notificationsRouter.patch("/:id/read", requireCsrf, async (req, res, next) => {
  try {
    const notificationId = String(req.params.id);

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { userId: true },
    });

    if (!notification) {
      sendError(res, 404, "NOT_FOUND", "Notification not found");
      return;
    }

    if (notification.userId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Not your notification");
      return;
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
      select: BASE_FIELDS,
    });

    sendData(res, 200, updated);
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch("/read-all", requireCsrf, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true },
    });

    sendData(res, 200, { success: true });
  } catch (error) {
    next(error);
  }
});
