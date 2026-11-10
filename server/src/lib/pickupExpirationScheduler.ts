import { PickupStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { runWithLock } from "./schedulerLock";
import { startOfTodayInDhaka } from "./dhakaTime";

const SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const LOCK_KEY = "lock:scheduler:pickup-expiration";
const LOCK_TTL_MS = 2 * 60 * 1000; // 2 minutes — single batched query, essentially instant

export function startPickupExpirationScheduler(): NodeJS.Timeout {
  const sweep = () => {
    runWithLock(LOCK_KEY, LOCK_TTL_MS, async () => {
      await autoCancelExpiredPickups();
      await pruneOldNotifications();
    }).catch((err) => {
      logger.error({ err }, "Pickup Expiration Scheduler sweep failed");
    });
  };

  sweep();
  return setInterval(sweep, SWEEP_INTERVAL_MS);
}

async function autoCancelExpiredPickups() {
  const startOfToday = startOfTodayInDhaka();

  // Bounded batch per sweep; the next sweep picks up any remainder.
  const expired = await prisma.pickupRequest.findMany({
    where: { status: PickupStatus.PENDING, pickupDate: { lt: startOfToday } },
    select: { id: true },
    take: 5000,
  });
  const ids = expired.map((p) => p.id);
  const [result] = await prisma.$transaction([
    prisma.pickupRequest.updateMany({ where: { id: { in: ids }, status: PickupStatus.PENDING }, data: { status: PickupStatus.CANCELLED } }),
    // Bids on an expired request are dead too — don't leave them "pending" on collectors' screens.
    prisma.offer.updateMany({ where: { pickupRequestId: { in: ids }, status: "PENDING" }, data: { status: "REJECTED" } }),
  ]);

  if (result.count > 0) {
    logger.info({ canceledCount: result.count }, "Auto-canceled expired pending pickups");
  }
}

/** Read notifications older than this are deleted; the bell only needs recent ones. */
const NOTIFICATION_RETENTION_DAYS = 90;
const NOTIFICATION_PRUNE_BATCH = 5000;

/**
 * ~15 notifications per order would grow without bound at millions of
 * orders. Delete old *read* ones in small batches (one per sweep) so the
 * table and every user's bell query stay fast without long-running locks.
 */
async function pruneOldNotifications() {
  const cutoff = new Date(Date.now() - NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const old = await prisma.notification.findMany({
    where: { isRead: true, createdAt: { lt: cutoff } },
    select: { id: true },
    take: NOTIFICATION_PRUNE_BATCH,
  });
  if (old.length === 0) return;
  const { count } = await prisma.notification.deleteMany({ where: { id: { in: old.map((n) => n.id) } } });
  logger.info({ count }, "Pruned old read notifications");
}
