import { prisma } from "./prisma";
import { createNotification } from "./notifications";
import { logger } from "./logger";
import { runWithLock } from "./schedulerLock";

const REMINDER_INTERVAL_MS = 24 * 60 * 60 * 1000;
const LOCK_KEY = "lock:scheduler:email-verification-reminder";
const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes — well under the hourly sweep interval

/**
 * Nudges users who signed up with a password (not OAuth) and still haven't
 * verified their email 24h after signup — and every 24h after that, until
 * they do. These are in-app notifications only, not more email, so there's
 * no deliverability/spam cost to repeating them indefinitely.
 */
export async function runEmailVerificationReminderSweep(): Promise<void> {
  const cutoff = new Date(Date.now() - REMINDER_INTERVAL_MS);

  const dueUsers = await prisma.user.findMany({
    where: {
      isEmailVerified: false,
      createdAt: { lte: cutoff, gte: new Date(Date.now() - 14 * REMINDER_INTERVAL_MS) },
      role: { in: ["USER", "COLLECTOR"] },
      OR: [{ emailVerificationReminderSentAt: null }, { emailVerificationReminderSentAt: { lte: cutoff } }],
    },
    select: { id: true },
    // Bounded per sweep; abandoned (likely bot) signups stop being nudged after 14 days.
    take: 1000,
  });

  // createNotification does a required per-row Socket.IO emit, so this
  // stays a loop — but it already catches and logs its own errors and
  // returns undefined on failure (see lib/notifications.ts), so track
  // success by return value rather than a try/catch that would never
  // actually fire on a notification-creation failure.
  const sweepTimestamp = new Date();
  const successUserIds: string[] = [];
  for (const user of dueUsers) {
    const created = await createNotification({
      userId: user.id,
      type: "REMINDER",
      title: "Verify your email",
      message: "Please verify your email address to keep your Circuvo account secure.",
    });
    if (created) successUserIds.push(user.id);
  }

  // Every success sets the same field to the same value, so this is a
  // legitimate single batched write instead of N sequential updates.
  if (successUserIds.length > 0) {
    await prisma.user.updateMany({
      where: { id: { in: successUserIds } },
      data: { emailVerificationReminderSentAt: sweepTimestamp },
    });
    logger.info({ count: successUserIds.length }, "Sent email verification reminders");
  }
}

export function startEmailVerificationReminderScheduler(): NodeJS.Timeout {
  const sweep = () => {
    void runWithLock(LOCK_KEY, LOCK_TTL_MS, runEmailVerificationReminderSweep).catch((err) => {
      logger.error({ err }, "Email verification reminder sweep failed");
    });
  };

  sweep();
  return setInterval(sweep, 60 * 60 * 1000);
}
