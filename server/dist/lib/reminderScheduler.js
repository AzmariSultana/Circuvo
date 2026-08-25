"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startRecyclingReminderScheduler = startRecyclingReminderScheduler;
// ---------------------------------------------------------------------------
// Smart Pickup Reminder — periodic sweep that turns each user's recycling
// pattern into an actual push notification (bell + socket, via
// lib/notifications.ts) once they're "due", e.g.
//   "You usually recycle every 12 days — it's been 11. Schedule now?"
// No external scheduling dependency: a single in-process interval is enough
// for this app's scale, mirroring how ensureAdminUser() seeds state on boot
// in index.ts.
// ---------------------------------------------------------------------------
const client_1 = require("@prisma/client");
const prisma_1 = require("./prisma");
const logger_1 = require("./logger");
const notifications_1 = require("./notifications");
const recyclingPattern_1 = require("./recyclingPattern");
/** How often to re-scan all users for a due reminder. */
const SWEEP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
/** Don't re-notify the same user more often than this, even if still due. */
const MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS = 20;
function startRecyclingReminderScheduler() {
    const sweep = () => {
        runReminderSweep().catch((err) => {
            logger_1.logger.error({ err }, "Smart Pickup Reminder sweep failed");
        });
    };
    sweep(); // also run once immediately on boot, don't wait a full interval
    return setInterval(sweep, SWEEP_INTERVAL_MS);
}
async function runReminderSweep() {
    const users = await prisma_1.prisma.user.findMany({
        where: { role: client_1.Role.USER },
        select: { id: true },
    });
    for (const user of users) {
        await evaluateAndNotify(user.id);
    }
    logger_1.logger.debug({ usersChecked: users.length }, "Smart Pickup Reminder sweep complete");
}
async function evaluateAndNotify(userId) {
    const completedPickups = await prisma_1.prisma.pickupRequest.findMany({
        where: { requesterId: userId, status: client_1.PickupStatus.COMPLETED },
        select: { updatedAt: true },
        orderBy: { updatedAt: "asc" },
    });
    const reminder = (0, recyclingPattern_1.computeRecyclingReminder)(completedPickups.map((p) => p.updatedAt));
    if (!reminder.isDue || !reminder.message) {
        return;
    }
    const lastReminder = await prisma_1.prisma.notification.findFirst({
        where: { userId, type: client_1.NotificationType.REMINDER },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
    });
    if (lastReminder) {
        const hoursSinceLastReminder = (Date.now() - lastReminder.createdAt.getTime()) / (1000 * 60 * 60);
        if (hoursSinceLastReminder < MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS) {
            return;
        }
    }
    await (0, notifications_1.createNotification)({
        userId,
        type: client_1.NotificationType.REMINDER,
        title: "Time to schedule your next pickup?",
        message: reminder.message,
    });
}
