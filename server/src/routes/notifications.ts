import { requireCsrf } from "../lib/csrf";
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../lib/rbac";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const query = paginationQuerySchema.parse(req.query);
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(notifications, query.limit);

    sendPaginated(res, 200, items, nextCursor);
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch("/:id/read", requireCsrf, async (req, res, next) => {
  try {
    const notificationId = req.params.id;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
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
