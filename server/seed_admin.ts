import "dotenv/config";
import { env } from "./src/lib/env";
import { prisma } from "./src/lib/prisma";
import { hashPassword } from "./src/lib/passwords";

async function main() {
  const email = env.ADMIN_EMAIL;
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN", isEmailVerified: true },
    create: {
      email,
      fullName: "System Admin",
      passwordHash,
      role: "ADMIN",
      isEmailVerified: true,
    },
  });
  console.log(`Admin user seeded with email: ${email}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
