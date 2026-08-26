import { NotificationType, PickupStatus, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { computeRecyclingReminder } from "./recyclingPattern";
import { runWithLock } from "./schedulerLock";

/** How often to re-scan all users for a due reminder. */
const SWEEP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

/** Must comfortably exceed sweep duration but stay well under SWEEP_INTERVAL_MS. */
const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes
const LOCK_KEY = "lock:scheduler:recycling-reminder";

/** Don't re-notify the same user more often than this, even if still due. */
const MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS = 20;

export function startRecyclingReminderScheduler(): NodeJS.Timeout {
  const sweep = () => {
    runWithLock(LOCK_KEY, LOCK_TTL_MS, runReminderSweep).catch((err) => {
      logger.error({ err }, "Smart Pickup Reminder sweep failed");
    });
  };

  sweep(); // also run once immediately on boot, don't wait a full interval
  return setInterval(sweep, SWEEP_INTERVAL_MS);
}

async function runReminderSweep() {
  const users = await prisma.user.findMany({
    where: { role: Role.USER },
    select: { id: true },
  });
  const userIds = users.map((u: { id: string }) => u.id);
  const completedPickups = await prisma.pickupRequest.findMany({
    where: { requesterId: { in: userIds }, status: PickupStatus.COMPLETED },
    select: { requesterId: true, updatedAt: true },
  });
  const pickupDatesByUser = new Map<string, Date[]>();
  for (const p of completedPickups) {
    const arr = pickupDatesByUser.get(p.requesterId);
    if (arr) arr.push(p.updatedAt);
    else pickupDatesByUser.set(p.requesterId, [p.updatedAt]);
  }

  const candidates = userIds
    .map((userId: string) => ({
      userId,
      reminder: computeRecyclingReminder(pickupDatesByUser.get(userId) ?? []),
    }))
    .filter((c: { reminder: ReturnType<typeof computeRecyclingReminder> }) => c.reminder.isDue && c.reminder.message);

  if (candidates.length === 0) {
    logger.debug({ usersChecked: userIds.length }, "Smart Pickup Reminder sweep complete");
    return;
  }
  const candidateIds = candidates.map((c: { userId: string }) => c.userId);
  const recentReminders = await prisma.notification.findMany({
    where: { userId: { in: candidateIds }, type: NotificationType.REMINDER },
    orderBy: { createdAt: "desc" },
    select: { userId: true, createdAt: true },
  });
  const lastReminderByUser = new Map<string, Date>();
  for (const n of recentReminders) {
    if (!lastReminderByUser.has(n.userId)) lastReminderByUser.set(n.userId, n.createdAt);
  }

  const now = Date.now();
  const dueCandidates = candidates.filter((c: { userId: string }) => {
    const lastReminderAt = lastReminderByUser.get(c.userId);
    if (!lastReminderAt) return true;
    const hoursSinceLastReminder = (now - lastReminderAt.getTime()) / (1000 * 60 * 60);
    return hoursSinceLastReminder >= MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS;
  });
  for (const candidate of dueCandidates) {
    await createNotification({
      userId: candidate.userId,
      type: NotificationType.REMINDER,
      title: "Time to schedule your next pickup?",
      message: candidate.reminder.message!,
    });
  }

  logger.debug(
    { usersChecked: userIds.length, notified: dueCandidates.length },
    "Smart Pickup Reminder sweep complete",
  );
}