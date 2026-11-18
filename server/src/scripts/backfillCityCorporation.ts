import "dotenv/config";
import { prisma } from "../lib/prisma";
import { guessCityCorporation } from "../lib/cityCorporation";
import { invalidateMunicipalAnalyticsCache } from "../lib/municipalAnalytics";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";

/**
 * One-off: fill the city corporation of existing households, collectors and pickups from their addresses.
 * Only fills empty values (never overrides a household's own choice). Safe to run again.
 *   npm run backfill:city-corporation -w server
 */
async function main() {
  let users = 0;
  let pickups = 0;
  for (let cursor: string | undefined; ; ) {
    const batch = await prisma.user.findMany({
      where: { role: { in: ["USER", "COLLECTOR"] }, cityCorporation: null },
      select: { id: true, formattedAddress: true, collectorProfile: { select: { serviceArea: true } } },
      take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { id: "asc" },
    });
    if (batch.length === 0) break;
    for (const u of batch) {
      const city = guessCityCorporation(u.collectorProfile?.serviceArea) ?? guessCityCorporation(u.formattedAddress);
      if (city) users += (await prisma.user.updateMany({ where: { id: u.id, cityCorporation: null }, data: { cityCorporation: city } })).count;
    }
    cursor = batch[batch.length - 1].id;
  }
  for (let cursor: string | undefined; ; ) {
    const batch = await prisma.pickupRequest.findMany({
      where: { cityCorporation: null },
      select: { id: true, pickupFormattedAddress: true, requester: { select: { cityCorporation: true } } },
      take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { id: "asc" },
    });
    if (batch.length === 0) break;
    for (const p of batch) {
      const city = guessCityCorporation(p.pickupFormattedAddress) ?? p.requester.cityCorporation;
      if (city) pickups += (await prisma.pickupRequest.updateMany({ where: { id: p.id, cityCorporation: null }, data: { cityCorporation: city } })).count;
    }
    cursor = batch[batch.length - 1].id;
  }
  await Promise.all([invalidateMunicipalAnalyticsCache(), invalidateAdminOverviewCache()]);
  console.log(`Filled city corporation for ${users} households/collectors and ${pickups} pickups.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
