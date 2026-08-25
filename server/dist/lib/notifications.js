"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NOTIFICATION_RECEIVED_EVENT = void 0;
exports.createNotification = createNotification;
const prisma_1 = require("./prisma");
const socket_1 = require("../realtime/socket");
const logger_1 = require("./logger");
const mailer_1 = require("./mailer");
exports.NOTIFICATION_RECEIVED_EVENT = "notification:received";
async function createNotification(opts) {
    try {
        const notification = await prisma_1.prisma.notification.create({
            data: {
                userId: opts.userId,
                type: opts.type,
                title: opts.title,
                message: opts.message,
                relatedPickupRequestId: opts.relatedPickupRequestId,
            },
        });
        try {
            const io = (0, socket_1.getIO)();
            const emitter = io.to((0, socket_1.userRoomName)(opts.userId));
            emitter.emit(exports.NOTIFICATION_RECEIVED_EVENT, notification);
        }
        catch (socketError) {
            // Socket io might not be initialized in some contexts (e.g. tests)
            logger_1.logger.debug({ err: socketError }, "Skipped real-time broadcast for notification");
        }
        if (opts.emailPreference) {
            void sendNotificationEmail(opts.userId, opts.title, opts.message, opts.emailPreference);
        }
        return notification;
    }
    catch (error) {
        logger_1.logger.error({ err: error, userId: opts.userId }, "Failed to create notification");
    }
}
async function sendNotificationEmail(userId, title, message, preferenceField) {
    try {
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            select: { email: true, emailNotificationsEnabled: true, rewardsEmailNotificationsEnabled: true },
        });
        if (!user?.email)
            return;
        const isEnabled = preferenceField === "emailNotificationsEnabled" ? user.emailNotificationsEnabled : user.rewardsEmailNotificationsEnabled;
        if (!isEnabled)
            return;
        const { subject, html, text } = (0, mailer_1.buildNotificationEmail)(title, message);
        await (0, mailer_1.sendEmail)({ to: user.email, subject, html, text });
        logger_1.logger.info({ userId, preferenceField }, "Sent notification email");
    }
    catch (err) {
        logger_1.logger.error({ err, userId }, "Failed to send notification email");
    }
}
