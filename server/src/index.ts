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
import { recordAdminAudit } from "./lib/adminAudit";
import { startRecyclingReminderScheduler } from "./lib/reminderScheduler";
import { startEmailVerificationReminderScheduler } from "./lib/emailVerificationReminders";
import { startPickupExpirationScheduler } from "./lib/pickupExpirationScheduler";


const httpServer = http.createServer(app);

/**
 * Ensures `env.ADMIN_EMAIL` exists as an admin and automatically retires any
 * other active ADMIN accounts (banning them and revoking all refresh tokens).
 * Never promotes a non-admin account, and refuses to retire other admins if
 * `env.ADMIN_EMAIL` is banned or belongs to a non-admin (guards against typos).
 */
async function ensureAdminUser() {
  const email = env.ADMIN_EMAIL;
  let current = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, isBanned: true },
  });
  if (current) {
    if (current.role !== "ADMIN") {
      logger.error({ email }, "ADMIN_EMAIL belongs to a non-admin account, not promoting it. Use a different ADMIN_EMAIL.");
      return;
    }
    if (current.isBanned) {
      logger.error({ email }, "ADMIN_EMAIL account is banned; refusing to retire other admin accounts.");
      return;
    }
  } else {
    current = await prisma.user.create({
      data: {
        email,
        fullName: "System Admin",
        passwordHash: await hashPassword(env.ADMIN_PASSWORD),
        role: "ADMIN",
        isEmailVerified: true,
      },
      select: { id: true, role: true, isBanned: true },
    });
    logger.info("Admin user created");
  }

  const others = await prisma.user.findMany({
    where: { role: "ADMIN", isBanned: false, id: { not: current.id } },
    select: { id: true, email: true },
  });
  if (others.length === 0) return;

  const now = new Date();
  const ids = others.map((admin) => admin.id);
  const currentId = current.id;
  await prisma.$transaction(async (tx) => {
    await tx.user.updateMany({ where: { id: { in: ids } }, data: { isBanned: true, bannedAt: now } });
    await tx.refreshToken.updateMany({ where: { userId: { in: ids }, revokedAt: null }, data: { revokedAt: now } });
    for (const id of ids) {
      await recordAdminAudit(tx, {
        adminId: currentId,
        action: "ADMIN_BAN",
        entityType: "ADMIN",
        entityId: id,
        reason: "Automatically retired because email does not match ADMIN_EMAIL",
      });
    }
  });
  logger.warn({ retiredCount: ids.length }, "Automatically retired old admin account(s) not matching ADMIN_EMAIL");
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
