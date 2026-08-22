const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findFirst({ where: { role: 'USER' } });
  const collector = await prisma.user.findFirst({ where: { role: 'COLLECTOR' } });

  const pickup = await prisma.pickupRequest.create({
    data: {
      requesterId: user.id,
      items: {
        create: [
          { category: 'PLASTIC', loadSize: 'SMALL', exactWeightKg: 1.5 }
        ]
      },
      pickupDate: new Date(),
      placeId: 'test-place',
      pickupFormattedAddress: '123 Test St',
      latitude: 0,
      longitude: 0,
      weightRecord: {
        create: {
          estimatedMinKg: 1.5,
          estimatedMaxKg: 1.5
        }
      }
    },
    include: { weightRecord: true, items: true }
  });

  console.log("Created pickup:", pickup.id);
  console.log("Weight record:", pickup.weightRecord);

  // Now simulate the GET /open endpoint
  const openPickups = await prisma.pickupRequest.findMany({
    where: { id: pickup.id },
    include: { items: true, weightRecord: true, requester: true }
  });

  console.log("Open Pickups returned:", openPickups.map(p => ({
    estimatedMinKg: p.weightRecord?.estimatedMinKg,
    estimatedMaxKg: p.weightRecord?.estimatedMaxKg,
    items: p.items.map(i => i.exactWeightKg)
  })));

}

main().catch(console.error).finally(() => prisma.$disconnect());
