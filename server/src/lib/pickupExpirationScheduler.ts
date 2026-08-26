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
    runWithLock(LOCK_KEY, LOCK_TTL_MS, autoCancelExpiredPickups).catch((err) => {
      logger.error({ err }, "Pickup Expiration Scheduler sweep failed");
    });
  };

  sweep();
  return setInterval(sweep, SWEEP_INTERVAL_MS);
}

async function autoCancelExpiredPickups() {
  const startOfToday = startOfTodayInDhaka();

  const result = await prisma.pickupRequest.updateMany({
    where: {
      status: PickupStatus.PENDING,
      pickupDate: { lt: startOfToday }
    },
    data: {
      status: PickupStatus.CANCELLED
    }
  });

  if (result.count > 0) {
    logger.info({ canceledCount: result.count }, "Auto-canceled expired pending pickups");
  }
}
