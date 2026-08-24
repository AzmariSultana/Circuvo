import { PickupStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";

const SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export function startPickupExpirationScheduler(): NodeJS.Timeout {
  const sweep = () => {
    autoCancelExpiredPickups().catch((err) => {
      logger.error({ err }, "Pickup Expiration Scheduler sweep failed");
    });
  };

  sweep();
  return setInterval(sweep, SWEEP_INTERVAL_MS);
}

async function autoCancelExpiredPickups() {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  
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
