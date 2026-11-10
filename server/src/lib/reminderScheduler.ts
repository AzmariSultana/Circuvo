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

const BATCH_SIZE = 500;
/** Only recent history shapes the pattern, and it bounds the rows read per user. */
const PATTERN_LOOKBACK_DAYS = 365;

/**
 * Walks households in fixed-size batches (keyset pagination) so memory and
 * query size stay flat at millions of users.
 */
async function runReminderSweep() {
  const since = new Date(Date.now() - PATTERN_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const reminderWindowStart = new Date(Date.now() - MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS * 60 * 60 * 1000);
  let cursor: string | undefined;
  let checked = 0;
  let notified = 0;

  for (;;) {
    const users = await prisma.user.findMany({
      where: {
        role: Role.USER,
        isBanned: false,
        pickupRequestsMade: { some: { status: PickupStatus.COMPLETED, completedAt: { gte: since } } },
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (users.length === 0) break;
    cursor = users[users.length - 1].id;
    checked += users.length;
    const userIds = users.map((u) => u.id);

    const [completed, recentReminders] = await Promise.all([
      prisma.pickupRequest.findMany({
        where: { requesterId: { in: userIds }, status: PickupStatus.COMPLETED, completedAt: { gte: since } },
        select: { requesterId: true, completedAt: true },
        orderBy: { completedAt: "asc" },
      }),
      // Only reminders inside the quiet window matter — not the user's whole history.
      prisma.notification.findMany({
        where: { userId: { in: userIds }, type: NotificationType.REMINDER, createdAt: { gte: reminderWindowStart } },
        select: { userId: true },
      }),
    ]);
    const recentlyReminded = new Set(recentReminders.map((n) => n.userId));
    const datesByUser = new Map<string, Date[]>();
    for (const p of completed) {
      const list = datesByUser.get(p.requesterId) ?? [];
      list.push(p.completedAt!);
      datesByUser.set(p.requesterId, list);
    }

    for (const userId of userIds) {
      if (recentlyReminded.has(userId)) continue;
      const reminder = computeRecyclingReminder(datesByUser.get(userId) ?? []);
      if (
        !reminder.isDue ||
        reminder.averageIntervalDays === null ||
        reminder.daysSinceLastPickup === null
      ) {
        continue;
      }
      await createNotification({
        userId,
        type: NotificationType.REMINDER,
        template: {
          kind: "RECYCLING_REMINDER",
          averageIntervalDays: reminder.averageIntervalDays,
          daysSinceLastPickup: reminder.daysSinceLastPickup,
        },
      });
      notified++;
    }
  }

  logger.debug({ usersChecked: checked, notified }, "Smart Pickup Reminder sweep complete");
}
