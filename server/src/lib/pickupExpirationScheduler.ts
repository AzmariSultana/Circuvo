import { PickupStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";
import { runWithLock } from "./schedulerLock";

const SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const LOCK_KEY = "lock:scheduler:pickup-expiration";
const LOCK_TTL_MS = 2 * 60 * 1000; // 2 minutes — single batched query, essentially instant

// Bangladesh Standard Time is a fixed UTC+6 offset with no DST, so a plain
// millisecond shift is safe here — no timezone database needed.
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

function startOfTodayInDhaka(): Date {
  // Shift "now" by the Dhaka offset so its UTC calendar fields read as
  // Dhaka's wall-clock date, take midnight in that shifted frame, then shift
  // back to get the true UTC instant for Dhaka midnight. Using the server
  // process's own calendar day (typically UTC) here would cancel today's
  // 12am-6am Dhaka pickups up to 6 hours before their own scheduled time
  // ever arrives, since UTC midnight lands at 6am Dhaka time.
  const dhakaWallClock = new Date(Date.now() + DHAKA_OFFSET_MS);
  const dhakaMidnightWallClock = Date.UTC(
    dhakaWallClock.getUTCFullYear(),
    dhakaWallClock.getUTCMonth(),
    dhakaWallClock.getUTCDate(),
  );
  return new Date(dhakaMidnightWallClock - DHAKA_OFFSET_MS);
}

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
