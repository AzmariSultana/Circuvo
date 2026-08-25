"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateSmartPickupAmount = calculateSmartPickupAmount;
const prisma_1 = require("./prisma");
async function calculateSmartPickupAmount(pickupId) {
    const pickup = await prisma_1.prisma.pickupRequest.findUniqueOrThrow({
        where: { id: pickupId },
        include: { items: true },
    });
    const offer = await prisma_1.prisma.offer.findFirst({
        where: { pickupRequestId: pickupId, status: "ACCEPTED" },
    });
    if (!offer || !offer.bidAmountsPerKg) {
        throw new Error("No accepted offer or bid amounts found for this pickup.");
    }
    const bidAmountsPerKg = offer.bidAmountsPerKg;
    let totalAmount = 0;
    for (const item of pickup.items) {
        if (item.exactWeightKg && bidAmountsPerKg[item.category]) {
            totalAmount += item.exactWeightKg * bidAmountsPerKg[item.category];
        }
    }
    return { amount: totalAmount, customerId: pickup.requesterId };
}
