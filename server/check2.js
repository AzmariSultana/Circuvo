const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const items = await prisma.pickupRequestItem.findMany({
    where: { exactWeightKg: { not: null } },
    take: 5
  });
  console.log('Items with exactWeightKg:', items);
}
main().catch(console.error).finally(() => prisma.$disconnect());
