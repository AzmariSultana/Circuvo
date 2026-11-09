import type { Server, Socket } from "./socket";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";
import { userRoomName } from "./socket";

const MAX_MESSAGE_LENGTH = 2000;

export function registerChatHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    socket.on("send_message", async (payload: { receiverId: string; content: string }, callback) => {
      try {
        if (typeof callback !== "function") callback = undefined;
        const senderId = socket.data.user.id;
        const { receiverId, content } = payload ?? {};

        if (typeof receiverId !== "string" || typeof content !== "string" || content.trim().length === 0) {
          return callback?.({ error: "Invalid payload" });
        }
        if (content.length > MAX_MESSAGE_LENGTH) {
          return callback?.({ error: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.` });
        }

        // Verify active pickup exists
        let isAllowed = false;

        // Check Household/Collector
        const activePickup = await prisma.pickupRequest.findFirst({
          where: {
            OR: [
              { requesterId: senderId, assignedCollectorId: receiverId },
              { requesterId: receiverId, assignedCollectorId: senderId }
            ],
            status: {
              in: ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"]
            }
          }
        });

        if (activePickup) {
          isAllowed = true;
        }

        if (!isAllowed) {
          return callback?.({ error: "Messaging not allowed. No active pickup exists." });
        }

        // Save message to DB
        const message = await prisma.message.create({
          data: {
            senderId,
            receiverId,
            content: content.trim(),
          }
        });

        // Emit to receiver's room
        io.to(userRoomName(receiverId)).emit("receive_message", message);
        
        // Return success to sender
        callback?.({ success: true, message });
      } catch (err) {
        logger.error({ err }, "Error in send_message socket handler");
        callback?.({ error: "Internal server error" });
      }
    });
  });
}
