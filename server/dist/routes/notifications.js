"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationsRouter = void 0;
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const rbac_1 = require("../lib/rbac");
const apiResponse_1 = require("../lib/apiResponse");
exports.notificationsRouter = (0, express_1.Router)();
exports.notificationsRouter.use(rbac_1.requireAuth);
exports.notificationsRouter.get("/", async (req, res, next) => {
    try {
        const notifications = await prisma_1.prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
            take: 50,
        });
        (0, apiResponse_1.sendData)(res, 200, notifications);
    }
    catch (error) {
        next(error);
    }
});
exports.notificationsRouter.patch("/:id/read", async (req, res, next) => {
    try {
        const notificationId = req.params.id;
        const notification = await prisma_1.prisma.notification.findUnique({
            where: { id: notificationId },
        });
        if (!notification) {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Notification not found");
            return;
        }
        if (notification.userId !== req.user.id) {
            (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Not your notification");
            return;
        }
        const updated = await prisma_1.prisma.notification.update({
            where: { id: notificationId },
            data: { isRead: true },
        });
        (0, apiResponse_1.sendData)(res, 200, updated);
    }
    catch (error) {
        next(error);
    }
});
exports.notificationsRouter.patch("/read-all", async (req, res, next) => {
    try {
        await prisma_1.prisma.notification.updateMany({
            where: { userId: req.user.id, isRead: false },
            data: { isRead: true },
        });
        (0, apiResponse_1.sendData)(res, 200, { success: true });
    }
    catch (error) {
        next(error);
    }
});
