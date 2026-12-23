import "dotenv/config";
import { env } from "../lib/env";
import { prisma } from "../lib/prisma";
import { recordAdminAudit } from "../lib/adminAudit";

/**
 * One-off: block every admin account except ADMIN_EMAIL and sign them out everywhere.
 * Changing ADMIN_EMAIL only creates a new admin, so the old one keeps working until this is run.
 * Lists the accounts and changes nothing unless --yes is passed. Log in as ADMIN_EMAIL first.
 *   npm run admin:retire-old -w server
 *   npm run admin:retire-old -w server -- --yes
 */
async function main() {
  const current = await prisma.user.findUnique({
    where: { email: env.ADMIN_EMAIL },
    select: { id: true, role: true, isBanned: true },
  });
  if (!current) throw new Error("No account with ADMIN_EMAIL. Start the API once to create it.");
  if (current.role !== "ADMIN") throw new Error("ADMIN_EMAIL belongs to a non-admin account; refusing to block the other admins.");
  if (current.isBanned) throw new Error("The ADMIN_EMAIL account is itself blocked; refusing to block the other admins.");

  const others = await prisma.user.findMany({
    where: { role: "ADMIN", isBanned: false, id: { not: current.id } },
    select: { id: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  console.log(`Keeping: ${env.ADMIN_EMAIL}`);
  if (others.length === 0) {
    console.log("No other active admin accounts.");
    return;
  }
  for (const admin of others) console.log(`Old admin: ${admin.email ?? admin.id}`);

  if (!process.argv.includes("--yes")) {
    console.log("Nothing changed. Log in as ADMIN_EMAIL to check it works, then run again with --yes to block the old admins above.");
    return;
  }

  const now = new Date();
  const ids = others.map((admin) => admin.id);
  await prisma.$transaction(async (tx) => {
    await tx.user.updateMany({ where: { id: { in: ids } }, data: { isBanned: true, bannedAt: now } });
    await tx.refreshToken.updateMany({ where: { userId: { in: ids }, revokedAt: null }, data: { revokedAt: now } });
    for (const id of ids) {
      await recordAdminAudit(tx, {
        adminId: current.id,
        action: "ADMIN_BAN",
        entityType: "ADMIN",
        entityId: id,
        reason: "Retired with admin:retire-old",
      });
    }
  });
  console.log(`Blocked ${ids.length} old admin account(s). Sessions already open end when their access token expires.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
