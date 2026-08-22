const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const reqs = await prisma.pickupRequest.findMany({
    where: { status: 'COMPLETED' },
    take: 1,
    orderBy: { createdAt: 'desc' },
    include: { items: true, offers: { where: { status: 'ACCEPTED' } } }
  });
  console.dir(reqs, { depth: null });
}
main().catch(console.error).finally(() => prisma.$disconnect());
