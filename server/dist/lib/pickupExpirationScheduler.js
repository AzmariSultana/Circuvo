"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startPickupExpirationScheduler = startPickupExpirationScheduler;
const client_1 = require("@prisma/client");
const prisma_1 = require("./prisma");
const logger_1 = require("./logger");
const SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
function startPickupExpirationScheduler() {
    const sweep = () => {
        autoCancelExpiredPickups().catch((err) => {
            logger_1.logger.error({ err }, "Pickup Expiration Scheduler sweep failed");
        });
    };
    sweep();
    return setInterval(sweep, SWEEP_INTERVAL_MS);
}
async function autoCancelExpiredPickups() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const result = await prisma_1.prisma.pickupRequest.updateMany({
        where: {
            status: client_1.PickupStatus.PENDING,
            pickupDate: { lt: startOfToday }
        },
        data: {
            status: client_1.PickupStatus.CANCELLED
        }
    });
    if (result.count > 0) {
        logger_1.logger.info({ canceledCount: result.count }, "Auto-canceled expired pending pickups");
    }
}
