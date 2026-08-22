const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const item = await prisma.pickupRequestItem.findFirst({ orderBy: { createdAt: 'desc' } });
  const wr = await prisma.weightRecord.findFirst({ where: { pickupRequestId: item.pickupRequestId } });
  console.log('Item:', item);
  console.log('WeightRecord:', wr);
}
main().catch(console.error).finally(() => prisma.$disconnect());
