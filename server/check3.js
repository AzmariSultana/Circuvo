const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const item = await prisma.pickupRequestItem.findFirst({
    where: { exactWeightKg: { not: null } },
    orderBy: { createdAt: 'desc' }
  });
  if (item) {
    const wr = await prisma.weightRecord.findUnique({
      where: { pickupRequestId: item.pickupRequestId }
    });
    console.log('Item:', item);
    console.log('WeightRecord:', wr);
  } else {
    console.log('No item found');
  }
}
main().catch(console.error).finally(() => prisma.$disconnect());
