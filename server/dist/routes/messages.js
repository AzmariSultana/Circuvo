"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messagesRouter = void 0;
const express_1 = require("express");
const rbac_1 = require("../lib/rbac");
const prisma_1 = require("../lib/prisma");
const apiResponse_1 = require("../lib/apiResponse");
const messages_schemas_1 = require("./messages.schemas");
exports.messagesRouter = (0, express_1.Router)();
exports.messagesRouter.get("/chat/:userId", rbac_1.requireAuth, async (req, res) => {
    try {
        const currentUserId = req.user.id;
        const targetUserId = req.params.userId;
        const query = messages_schemas_1.getMessagesQuerySchema.parse(req.query);
        const messages = await prisma_1.prisma.message.findMany({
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
        let nextCursor = undefined;
        if (messages.length > query.limit) {
            const nextItem = messages.pop();
            nextCursor = nextItem.id;
        }
        (0, apiResponse_1.sendData)(res, 200, { messages: messages.reverse(), nextCursor });
    }
    catch {
        (0, apiResponse_1.sendError)(res, 400, "BAD_REQUEST", "Failed to fetch messages");
    }
});
