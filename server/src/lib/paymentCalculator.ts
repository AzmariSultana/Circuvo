import { itemKey } from "./materials";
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
    return { amount: 0, customerId: pickup.requesterId };
  }

  const bidAmountsPerKg = offer.bidAmountsPerKg as Record<string, number>;
  let totalAmount = 0;

  for (const item of pickup.items) {
    const rate = bidAmountsPerKg[itemKey(item)];
    if (item.exactWeightKg && rate) {
      totalAmount += item.exactWeightKg * rate;
    }
  }

  // Money is stored as Float; round to the paisa at the one place it's computed
  // so floating-point dust (e.g. 12.299999) never reaches the gateway or UI.
  return { amount: Math.round(totalAmount * 100) / 100, customerId: pickup.requesterId };
}

