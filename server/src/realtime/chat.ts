import { z } from "zod";
import type { Server, Socket } from "./socket";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { userRoomName } from "./socket";
import { formatZodError } from "../lib/validationError";

const MAX_MESSAGE_LENGTH = 2000;

const sendChatMessageSchema = z.object({
  receiverId: z.string().trim().min(1).max(128),
  content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export function registerChatHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    socket.on("send_message", async (payload: unknown, callback) => {
      try {
        if (typeof callback !== "function") callback = undefined;
        const senderId = socket.data.user.id;
        const parsed = sendChatMessageSchema.safeParse(payload ?? {});
        if (!parsed.success) {
          const formatted = formatZodError(parsed.error);
          return callback?.({
            ok: false,
            error: {
              code: formatted.code,
              message: formatted.message,
              params: formatted.params,
            },
          });
        }

        const { receiverId, content } = parsed.data;
        if (receiverId === senderId) {
          return callback?.({
            ok: false,
            error: {
              code: "MESSAGING_NOT_ALLOWED",
              message: "Messaging is not allowed between these accounts.",
            },
          });
        }

        // Verify an active pickup connects these two accounts.
        const activePickup = await prisma.pickupRequest.findFirst({
          where: {
            OR: [
              { requesterId: senderId, assignedCollectorId: receiverId },
              { requesterId: receiverId, assignedCollectorId: senderId },
            ],
            status: {
              in: ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"],
            },
          },
          select: { id: true },
        });

        if (!activePickup) {
          return callback?.({
            ok: false,
            error: {
              code: "MESSAGING_NOT_ALLOWED",
              message: "Messaging is available only while a pickup is active.",
            },
          });
        }

        const message = await prisma.message.create({
          data: {
            senderId,
            receiverId,
            content,
          },
        });

        io.to(userRoomName(receiverId)).emit("receive_message", message);

        callback?.({ ok: true, success: true, message });
      } catch (err) {
        logger.error({ err }, "Error in send_message socket handler");
        callback?.({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Something went wrong. Please try again.",
          },
        });
      }
    });
  });
}
