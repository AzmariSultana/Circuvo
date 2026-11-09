import type { Prisma, WasteCategory } from "@prisma/client";
import { prisma } from "./prisma";

type Tx = Prisma.TransactionClient;

/**
 * CollectorStock is the single source of truth for what a collector is
 * holding: +kg when a household accepts weights, −kg when the government
 * accepts a handover. Reads are one indexed query instead of replaying the
 * collector's whole pickup history.
 */
export async function addToStock(tx: Tx, collectorId: string, items: { category: WasteCategory; kg: number }[]) {
  for (const { category, kg } of items) {
    if (!(kg > 0)) continue;
    await tx.collectorStock.upsert({
      where: { collectorId_material: { collectorId, material: category } },
      create: { collectorId, material: category, weightKg: kg },
      update: { weightKg: { increment: kg } },
    });
  }
}

export async function removeFromStock(tx: Tx, collectorId: string, items: { material: WasteCategory; weightKg: number }[]) {
  for (const { material, weightKg } of items) {
    await tx.collectorStock.updateMany({
      where: { collectorId, material },
      data: { weightKg: { decrement: weightKg } },
    });
  }
  await tx.collectorStock.deleteMany({ where: { collectorId, weightKg: { lte: 0.001 } } });
}

export async function getCollectorStock(collectorId: string) {
  const rows = await prisma.collectorStock.findMany({
    where: { collectorId, weightKg: { gt: 0.001 } },
    orderBy: { material: "asc" },
    select: { id: true, material: true, weightKg: true },
  });
  return rows.map((r) => ({ ...r, weightKg: Math.round(r.weightKg * 100) / 100 }));
}
