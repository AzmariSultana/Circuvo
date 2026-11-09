import "dotenv/config";
import http from "node:http";
import { app } from "./app";
import { env } from "./lib/env";
import { logger } from "./lib/logger";
import { createSocketServer } from "./realtime/socket";
import { registerPickupTrackingHandlers } from "./realtime/pickupEvents";
import { registerChatHandlers } from "./realtime/chat";
import { prisma } from "./lib/prisma";
import { hashPassword } from "./lib/passwords";
import { startRecyclingReminderScheduler } from "./lib/reminderScheduler";
import { startEmailVerificationReminderScheduler } from "./lib/emailVerificationReminders";
import { startPickupExpirationScheduler } from "./lib/pickupExpirationScheduler";


const httpServer = http.createServer(app);

/**
 * Creates the first admin from ADMIN_EMAIL/ADMIN_PASSWORD only if it doesn't
 * exist. Never overwrites: a password changed in the app survives restarts,
 * and an ordinary account that happens to use ADMIN_EMAIL is never promoted.
 */
async function ensureAdminUser() {
  const email = env.ADMIN_EMAIL;
  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing) {
    if (existing.role !== "ADMIN") {
      logger.error({ email }, "ADMIN_EMAIL belongs to a non-admin account — not promoting it. Use a different ADMIN_EMAIL.");
    }
    return;
  }
  await prisma.user.create({
    data: {
      email,
      fullName: "System Admin",
      passwordHash: await hashPassword(env.ADMIN_PASSWORD),
      role: "ADMIN",
      isEmailVerified: true,
    },
  });
  logger.info("Admin user created");
}
const io = createSocketServer(httpServer);
const timers: NodeJS.Timeout[] = [];
registerPickupTrackingHandlers(io);
registerChatHandlers(io);

ensureAdminUser().then(() => {
  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Circuvo API listening");
    timers.push(startRecyclingReminderScheduler(), startEmailVerificationReminderScheduler(), startPickupExpirationScheduler());
    logger.info("Schedulers started");
  });
}).catch((err) => {
  logger.fatal({ err }, "Failed to seed admin user. Exiting...");
  process.exit(1);
});

// Graceful shutdown: on deploy/scale-down the platform sends SIGTERM. Stop
// taking new work, let in-flight requests finish, then release DB connections.
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");
  timers.forEach(clearInterval);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  io.close();
  httpServer.close(async () => {
    await prisma.$disconnect().catch(() => undefined);
    process.exit(0);
  });
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (err) => logger.error({ err }, "Unhandled promise rejection"));
