import { requireCsrf } from "../lib/csrf";
import { Router } from "express";
import { requireAuth } from "../lib/rbac";
import { prisma } from "../lib/prisma";
import { sendData, sendError } from "../lib/apiResponse";
import { getMessagesQuerySchema } from "./messages.schemas";

export const messagesRouter = Router();

messagesRouter.get("/unread-senders", requireAuth, async (req, res, next) => {
  try {
    const unread = await prisma.message.findMany({
      where: { receiverId: req.user!.id, isRead: false },
      distinct: ["senderId"],
      select: { senderId: true },
    });

    sendData(res, 200, { senderIds: unread.map((m) => m.senderId) });
  } catch (error) {
    next(error);
  }
});

messagesRouter.patch("/chat/:userId/read", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await prisma.message.updateMany({
      where: { senderId: String(req.params.userId), receiverId: req.user!.id, isRead: false },
      data: { isRead: true },
    });

    sendData(res, 200, { success: true });
  } catch (error) {
    next(error);
  }
});

messagesRouter.get("/chat/:userId", requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user!.id;
    const targetUserId = String(req.params.userId);
    const query = getMessagesQuerySchema.parse(req.query);

    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: currentUserId, receiverId: targetUserId },
          { senderId: targetUserId, receiverId: currentUserId },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
      take: query.limit + 1,
      cursor: query.cursor ? { id: query.cursor } : undefined,
    });

    let nextCursor: string | undefined = undefined;
    if (messages.length > query.limit) {
      const nextItem = messages.pop();
      nextCursor = nextItem!.id;
    }

    sendData(res, 200, { messages: messages.reverse(), nextCursor });
  } catch {
    sendError(res, 400, "BAD_REQUEST", "Failed to fetch messages");
  }
});
