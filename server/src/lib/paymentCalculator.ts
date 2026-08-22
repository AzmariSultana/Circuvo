import { prisma } from "./prisma";

export async function calculateSmartPickupAmount(pickupId: string): Promise<{ amount: number; customerId: string }> {
  const pickup = await prisma.pickupRequest.findUniqueOrThrow({
    where: { id: pickupId },
    include: { items: true },
  });

  const offer = await prisma.offer.findFirst({
    where: { pickupRequestId: pickupId, status: "ACCEPTED" },
  });

  if (!offer || !offer.bidAmountsPerKg) {
    throw new Error("No accepted offer or bid amounts found for this pickup.");
  }

  const bidAmountsPerKg = offer.bidAmountsPerKg as Record<string, number>;
  let totalAmount = 0;

  for (const item of pickup.items) {
    if (item.exactWeightKg && bidAmountsPerKg[item.category]) {
      totalAmount += item.exactWeightKg * bidAmountsPerKg[item.category];
    }
  }

  return { amount: totalAmount, customerId: pickup.requesterId };
}

