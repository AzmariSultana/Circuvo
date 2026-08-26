// ---------------------------------------------------------------------------
// Smart Pickup Reminder — periodic sweep that turns each user's recycling
// pattern into an actual push notification (bell + socket, via
// lib/notifications.ts) once they're "due", e.g.
//   "You usually recycle every 12 days — it's been 11. Schedule now?"
// No external scheduling dependency: a single in-process interval is enough
// for this app's scale, mirroring how ensureAdminUser() seeds state on boot
// in index.ts.
// ---------------------------------------------------------------------------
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

  // Bulk-fetch every user's completed pickups in one query instead of one
  // query per user, then run the (pure, in-memory) pattern computation per
  // user off that single result set.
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

  // Bulk-fetch each candidate's most recent REMINDER notification in one
  // query instead of one findFirst per candidate.
  const candidateIds = candidates.map((c: { userId: string }) => c.userId);
  const recentReminders = await prisma.notification.findMany({
    where: { userId: { in: candidateIds }, type: NotificationType.REMINDER },
    orderBy: { createdAt: "desc" },
    select: { userId: true, createdAt: true },
  });
  const lastReminderByUser = new Map<string, Date>();
  for (const n of recentReminders) {
    // Ordered desc, so the first hit per user is already their latest.
    if (!lastReminderByUser.has(n.userId)) lastReminderByUser.set(n.userId, n.createdAt);
  }

  const now = Date.now();
  const dueCandidates = candidates.filter((c: { userId: string }) => {
    const lastReminderAt = lastReminderByUser.get(c.userId);
    if (!lastReminderAt) return true;
    const hoursSinceLastReminder = (now - lastReminderAt.getTime()) / (1000 * 60 * 60);
    return hoursSinceLastReminder >= MIN_HOURS_BETWEEN_REMINDER_NOTIFICATIONS;
  });

  // createNotification does a required per-row Socket.IO emit (and optional
  // email dispatch) — not something a bulk insert can replicate without
  // duplicating that logic, so this stays a loop. It's already bounded to
  // just the due subset, which is the part that mattered for N+1.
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
