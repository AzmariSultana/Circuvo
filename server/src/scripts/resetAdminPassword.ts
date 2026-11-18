import "dotenv/config";
import { env } from "../lib/env";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/passwords";

/**
 * One-off: set the ADMIN_EMAIL account's password to ADMIN_PASSWORD from .env.
 * Startup only creates the admin once and never overwrites it, so a later .env change
 * does nothing until this is run. Signs the admin out everywhere.
 *   npm run admin:reset-password -w server
 */
async function main() {
  const user = await prisma.user.findUnique({ where: { email: env.ADMIN_EMAIL }, select: { id: true, role: true } });
  if (!user) throw new Error(`No account with ADMIN_EMAIL. Start the API once to create it.`);
  if (user.role !== "ADMIN") throw new Error("ADMIN_EMAIL belongs to a non-admin account; refusing to change it.");
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(env.ADMIN_PASSWORD), mustChangePassword: false },
  });
  await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  console.log("Admin password now matches ADMIN_PASSWORD in .env. Old sessions signed out.");
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
