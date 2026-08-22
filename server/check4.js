const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const pickups = await prisma.pickupRequest.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: { items: true, weightRecord: true }
  });
  pickups.forEach(p => {
    console.log(`Pickup ${p.id}:`);
    console.log(`  Items:`, p.items.map(i => ({ category: i.category, qty: i.quantity, unit: i.quantityUnit, exactWeightKg: i.exactWeightKg, loadSize: i.loadSize })));
    console.log(`  WeightRecord: estimatedMinKg=${p.weightRecord?.estimatedMinKg}, estimatedMaxKg=${p.weightRecord?.estimatedMaxKg}`);
  });
}
main().catch(console.error).finally(() => prisma.$disconnect());
