import { HandoverStatus, type CityCorporation, type Prisma } from "@prisma/client";
import { OPEN_HANDOVER_STATUSES } from "./handoverStatus";
import { prisma } from "./prisma";

type Tx = Prisma.TransactionClient;

/**
 * CollectorStock is the single source of truth for what a collector is
 * holding: +kg when a household accepts weights, −kg when a downstream
 * Scrap Dealer / Recycler (Pathway A) or Government Handover (Pathway B)
 * accepts a transfer.
 */
/** material = material key ("METAL" or "METAL_COPPER"), so sub-types keep their own price downstream. */
export async function addToStock(tx: Tx, collectorId: string, items: { material: string; kg: number }[]) {
  for (const { material, kg } of items) {
    if (!(kg > 0)) continue;
    await tx.collectorStock.upsert({
      where: { collectorId_material: { collectorId, material } },
      create: { collectorId, material, weightKg: kg },
      update: { weightKg: { increment: kg } },
    });
  }
}

export async function removeFromStock(tx: Tx, collectorId: string, items: { material: string; weightKg: number }[]) {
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

export interface CollectorStockCommitmentSummary {
  stock: { id: string; material: string; weightKg: number; availableKg: number; committedKg: number }[];
  totalPhysicalKg: number;
  totalAvailableKg: number;
  pendingHandoverKg: number;
  pendingDealerSaleKg: number;
  hasPendingHandover: boolean;
  hasPendingDealerSale: boolean;
}

/**
 * Computes physical stock minus weights already committed to PENDING Pathway B
 * handovers or PENDING Pathway A dealer transactions, preventing double-selling.
 */
export async function getCollectorStockWithCommitments(
  collectorId: string,
): Promise<CollectorStockCommitmentSummary> {
  const [physicalRows, pendingHandovers, pendingDealerTx] = await Promise.all([
    getCollectorStock(collectorId),
    prisma.handoverRequest.findMany({
      where: { collectorId, status: { in: OPEN_HANDOVER_STATUSES } },
      select: { totalWeightKg: true, materials: true },
    }),
    prisma.dealerTransaction.findMany({
      where: { collectorId, status: HandoverStatus.PENDING },
      select: { totalWeightKg: true, materials: true },
    }),
  ]);

  const committedByMaterial = new Map<string, number>();
  const addCommitted = (rawMaterials: unknown) => {
    if (!Array.isArray(rawMaterials)) return;
    for (const entry of rawMaterials) {
      if (entry && typeof entry === "object" && "material" in entry && "weightKg" in entry) {
        const mat = (entry as { material: string }).material;
        const w = Number((entry as { weightKg: unknown }).weightKg) || 0;
        if (w > 0) {
          committedByMaterial.set(mat, (committedByMaterial.get(mat) ?? 0) + w);
        }
      }
    }
  };

  for (const h of pendingHandovers) addCommitted(h.materials);
  for (const dt of pendingDealerTx) addCommitted(dt.materials);

  const stock = physicalRows.map((row) => {
    const committedKg = Math.round(Math.min(row.weightKg, committedByMaterial.get(row.material) ?? 0) * 100) / 100;
    const availableKg = Math.max(0, Math.round((row.weightKg - committedKg) * 100) / 100);
    return {
      ...row,
      committedKg,
      availableKg,
    };
  });

  const totalPhysicalKg = Math.round(stock.reduce((s, r) => s + r.weightKg, 0) * 100) / 100;
  const totalAvailableKg = Math.round(stock.reduce((s, r) => s + r.availableKg, 0) * 100) / 100;
  const pendingHandoverKg = Math.round(pendingHandovers.reduce((s, h) => s + h.totalWeightKg, 0) * 100) / 100;
  const pendingDealerSaleKg = Math.round(pendingDealerTx.reduce((s, d) => s + d.totalWeightKg, 0) * 100) / 100;

  return {
    stock,
    totalPhysicalKg,
    totalAvailableKg,
    pendingHandoverKg,
    pendingDealerSaleKg,
    hasPendingHandover: pendingHandovers.length > 0,
    hasPendingDealerSale: pendingDealerTx.length > 0,
  };
}

/**
 * When a downstream material transfer (Pathway B handover or Pathway A recycler transfer)
 * is verified in a jurisdiction, increment matching ONGOING GovernmentProgram progress.
 */
export async function recordVerifiedTransferTowardPrograms(
  tx: Tx,
  cityCorporation: CityCorporation | null | undefined,
  serviceArea: string | null | undefined,
  weightKg: number,
) {
  if (!(weightKg > 0)) return;
  const ongoingPrograms = await tx.governmentProgram.findMany({
    where: {
      status: "ONGOING",
      ...(cityCorporation ? { OR: [{ cityCorporation }, { cityCorporation: null }] } : {}),
    },
    orderBy: { startDate: "desc" },
  });
  if (ongoingPrograms.length === 0) return;

  const normalizedArea = (serviceArea ?? "").trim().toLowerCase();
  const areaMatched = normalizedArea
    ? ongoingPrograms.find(
        (p) =>
          p.targetArea.toLowerCase().includes(normalizedArea) ||
          normalizedArea.includes(p.targetArea.toLowerCase()),
      )
    : undefined;
  const targetProgram = areaMatched ?? ongoingPrograms[0];
  if (!targetProgram) return;

  await tx.governmentProgram.update({
    where: { id: targetProgram.id },
    data: {
      collectedWeightKg: { increment: Math.round(weightKg * 100) / 100 },
    },
  });
}

