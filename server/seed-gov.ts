import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);
  
  // DNCC Government
  const dnccEmail = "admin.dncc@gov.bd";
  await prisma.user.upsert({
    where: { email: dnccEmail },
    update: { role: "GOVERNMENT", cityCorporation: "DNCC" },
    create: {
      email: dnccEmail,
      fullName: "Dhaka North City Corporation Government",
      passwordHash,
      role: "GOVERNMENT",
      isEmailVerified: true,
      cityCorporation: "DNCC"
    }
  });

  // DSCC Government
  const dsccEmail = "admin.dscc@gov.bd";
  await prisma.user.upsert({
    where: { email: dsccEmail },
    update: { role: "GOVERNMENT", cityCorporation: "DSCC" },
    create: {
      email: dsccEmail,
      fullName: "Dhaka South City Corporation Government",
      passwordHash,
      role: "GOVERNMENT",
      isEmailVerified: true,
      cityCorporation: "DSCC"
    }
  });
  
  console.log("Seeded government users: admin.dncc@gov.bd and admin.dscc@gov.bd / password123");
}

main().catch(console.error).finally(() => prisma.$disconnect());
