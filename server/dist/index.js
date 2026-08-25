"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const node_http_1 = __importDefault(require("node:http"));
const app_1 = require("./app");
const env_1 = require("./lib/env");
const logger_1 = require("./lib/logger");
const socket_1 = require("./realtime/socket");
const pickupEvents_1 = require("./realtime/pickupEvents");
const chat_1 = require("./realtime/chat");
const prisma_1 = require("./lib/prisma");
const passwords_1 = require("./lib/passwords");
const reminderScheduler_1 = require("./lib/reminderScheduler");
const emailVerificationReminders_1 = require("./lib/emailVerificationReminders");
const pickupExpirationScheduler_1 = require("./lib/pickupExpirationScheduler");
const httpServer = node_http_1.default.createServer(app_1.app);
async function ensureAdminUser() {
    const email = env_1.env.ADMIN_EMAIL;
    const passwordHash = await (0, passwords_1.hashPassword)(env_1.env.ADMIN_PASSWORD);
    await prisma_1.prisma.user.upsert({
        where: { email },
        update: { passwordHash, role: "ADMIN", isEmailVerified: true },
        create: {
            email,
            fullName: "System Admin",
            passwordHash,
            role: "ADMIN",
            isEmailVerified: true,
        },
    });
    logger_1.logger.info("Admin user seeded/verified");
}
const io = (0, socket_1.createSocketServer)(httpServer);
(0, pickupEvents_1.registerPickupTrackingHandlers)(io);
(0, chat_1.registerChatHandlers)(io);
ensureAdminUser().then(() => {
    httpServer.listen(env_1.env.PORT, () => {
        logger_1.logger.info({ port: env_1.env.PORT, env: env_1.env.NODE_ENV }, "Circuvo API listening");
        (0, reminderScheduler_1.startRecyclingReminderScheduler)();
        logger_1.logger.info("Smart Pickup Reminder scheduler started");
        (0, emailVerificationReminders_1.startEmailVerificationReminderScheduler)();
        (0, pickupExpirationScheduler_1.startPickupExpirationScheduler)();
        logger_1.logger.info("Pickup Expiration scheduler started");
    });
}).catch((err) => {
    logger_1.logger.fatal({ err }, "Failed to seed admin user. Exiting...");
    process.exit(1);
});
