import type { WasteCategory } from "@prisma/client";

export interface EstimableItem {
  category: WasteCategory;
  /** Rates are keyed by material (falls back to the family for old rows). */
  materialKey?: string | null;
  exactWeightKg?: number | null;
  quantity?: number | null;
  quantityUnit?: string | null;
}

/** Typical kg range for what a household describes (bags, boxes, pieces…). */
export function estimateItemKg(item: EstimableItem): { min: number; max: number } {
  const q = item.quantity ?? 0;
  if (item.exactWeightKg) return { min: item.exactWeightKg, max: item.exactWeightKg };
  if (!q) return { min: 0, max: 0 };
  switch (item.quantityUnit) {
    case "kg":
      return { min: q, max: q };
    case "bags":
      return { min: q * 3, max: q * 8 };
    case "boxes":
      return { min: q * 5, max: q * 15 };
    case "pieces":
      if (item.category === "ELECTRONIC") return { min: q * 2, max: q * 10 };
      if (item.category === "METAL") return { min: q, max: q * 5 };
      if (item.category === "PLASTIC" || item.category === "PAPER" || item.category === "GLASS") return { min: q * 0.5, max: q * 2 };
      return { min: q, max: q * 3 };
    default:
      return { min: 0, max: 0 };
  }
}

export function estimateTotalKg(items: EstimableItem[]): { minKg: number; maxKg: number } {
  return items.reduce(
    (sum, item) => {
      const { min, max } = estimateItemKg(item);
      return { minKg: sum.minKg + min, maxKg: sum.maxKg + max };
    },
    { minKg: 0, maxKg: 0 },
  );
}

/**
 * What an offer is likely worth to the household: each item's estimated kg
 * (midpoint of its range) × the collector's rate for that category, rounded
 * to the taka. Computed on the server so a collector can't advertise a
 * headline total that doesn't match their per-kg rates.
 */
export function estimateOfferTotal(items: EstimableItem[], ratesPerKg: Record<string, number>): number {
  const total = items.reduce((sum, item) => {
    const { min, max } = estimateItemKg(item);
    return sum + ((min + max) / 2) * (ratesPerKg[item.materialKey || item.category] ?? 0);
  }, 0);
  return Math.round(total);
}

/** Low–high value of an offer for the household (each item's own kg range × its rate). */
export function estimateOfferRange(items: EstimableItem[], ratesPerKg: Record<string, number>): { min: number; max: number } {
  return items.reduce(
    (acc, item) => {
      const { min, max } = estimateItemKg(item);
      const rate = ratesPerKg[item.materialKey || item.category] ?? 0;
      return { min: Math.round(acc.min + min * rate), max: Math.round(acc.max + max * rate) };
    },
    { min: 0, max: 0 },
  );
}
