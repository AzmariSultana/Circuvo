"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerChatHandlers = registerChatHandlers;
const prisma_1 = require("../lib/prisma");
const logger_1 = require("../lib/logger");
const socket_1 = require("./socket");
function registerChatHandlers(io) {
    io.on("connection", (socket) => {
        socket.on("send_message", async (payload, callback) => {
            try {
                const senderId = socket.data.user.id;
                const { receiverId, content } = payload;
                if (!receiverId || !content || typeof content !== "string" || content.trim().length === 0) {
                    return callback?.({ error: "Invalid payload" });
                }
                // Verify active pickup exists
                let isAllowed = false;
                // Check Household/Collector
                const activePickup = await prisma_1.prisma.pickupRequest.findFirst({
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
                const message = await prisma_1.prisma.message.create({
                    data: {
                        senderId,
                        receiverId,
                        content: content.trim(),
                    }
                });
                // Emit to receiver's room
                io.to((0, socket_1.userRoomName)(receiverId)).emit("receive_message", message);
                // Return success to sender
                callback?.({ success: true, message });
            }
            catch (err) {
                logger_1.logger.error({ err }, "Error in send_message socket handler");
                callback?.({ error: "Internal server error" });
            }
        });
    });
}
