const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

async function main() {
  const email = "admin@gov.bd";
  const passwordHash = await bcrypt.hash("password123", 10);
  
  await prisma.user.upsert({
    where: { email },
    update: { role: "GOVERNMENT" },
    create: {
      email,
      fullName: "Dhaka North City Corp",
      passwordHash,
      role: "GOVERNMENT",
      isEmailVerified: true
    }
  });
  console.log("Seeded government user: admin@gov.bd / password123");
}

main().catch(console.error).finally(() => prisma.$disconnect());
