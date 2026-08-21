import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
  const pickup = await prisma.pickupRequest.findFirst({
    orderBy: { createdAt: "desc" }
  });
  console.log(pickup);
}
main();
