"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runEmailVerificationReminderSweep = runEmailVerificationReminderSweep;
exports.startEmailVerificationReminderScheduler = startEmailVerificationReminderScheduler;
const prisma_1 = require("./prisma");
const notifications_1 = require("./notifications");
const logger_1 = require("./logger");
const REMINDER_INTERVAL_MS = 24 * 60 * 60 * 1000;
/**
 * Nudges users who signed up with a password (not OAuth) and still haven't
 * verified their email 24h after signup — and every 24h after that, until
 * they do. These are in-app notifications only, not more email, so there's
 * no deliverability/spam cost to repeating them indefinitely.
 */
async function runEmailVerificationReminderSweep() {
    const cutoff = new Date(Date.now() - REMINDER_INTERVAL_MS);
    const dueUsers = await prisma_1.prisma.user.findMany({
        where: {
            isEmailVerified: false,
            createdAt: { lte: cutoff },
            OR: [{ emailVerificationReminderSentAt: null }, { emailVerificationReminderSentAt: { lte: cutoff } }],
        },
        select: { id: true },
    });
    for (const user of dueUsers) {
        try {
            await (0, notifications_1.createNotification)({
                userId: user.id,
                type: "REMINDER",
                title: "Verify your email",
                message: "Please verify your email address to keep your Circuvo account secure.",
            });
            await prisma_1.prisma.user.update({
                where: { id: user.id },
                data: { emailVerificationReminderSentAt: new Date() },
            });
        }
        catch (err) {
            logger_1.logger.error({ err, userId: user.id }, "Failed to send email verification reminder");
        }
    }
    if (dueUsers.length > 0) {
        logger_1.logger.info({ count: dueUsers.length }, "Sent email verification reminders");
    }
}
function startEmailVerificationReminderScheduler() {
    void runEmailVerificationReminderSweep();
    setInterval(() => {
        void runEmailVerificationReminderSweep();
    }, 60 * 60 * 1000);
}
