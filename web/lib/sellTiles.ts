import type { CatalogResponse } from "@/lib/api/launch";

/**
 * What households can sell right now, with today's price: the one list behind the
 * landing page, the household home and the sell page, so they never disagree.
 * Family defaults use the fixed family name; sub-materials use their catalogue name.
 */
export interface SellTile {
  key: string;
  category: CatalogResponse["materials"][number]["family"];
  nameBn: string;
  nameEn: string;
  examplesBn: string | null;
  examplesEn: string | null;
  pricePerKgMin: number;
  pricePerKgMax: number;
  /** When an admin last changed this kind (for "rates last updated"). */
  updatedAt?: string;
}

export function sellTiles(catalog: Pick<CatalogResponse, "materials" | "categories">): SellTile[] {
  const open = new Set(catalog.categories.filter((c) => c.isActive && !c.isRestricted).map((c) => c.category));
  return catalog.materials
    .filter((m) => m.isActive && m.family !== "ORGANIC" && open.has(m.family) && m.pricePerKgMin != null && m.pricePerKgMax != null)
    .map((m) => ({
      key: m.key,
      category: m.family,
      nameBn: m.nameBn,
      nameEn: m.nameEn,
      examplesBn: m.examplesBn,
      examplesEn: m.examplesEn,
      pricePerKgMin: m.pricePerKgMin!,
      pricePerKgMax: m.pricePerKgMax!,
      updatedAt: m.updatedAt,
    }));
}

/** Display name: family defaults use the shared family label, sub-materials their own name. */
export function tileName(tile: Pick<SellTile, "key" | "category" | "nameBn" | "nameEn">, familyLabel: (category: string) => string, bn: boolean): string {
  return tile.key === tile.category ? familyLabel(tile.category) : bn ? tile.nameBn : tile.nameEn;
}

export function tileExamples(tile: Pick<SellTile, "examplesBn" | "examplesEn">, bn: boolean): string | null {
  return (bn ? tile.examplesBn : tile.examplesEn) || null;
}

/** Below this the AI is guessing; we let the household choose instead of ticking for them. */
export const AI_MIN_CONFIDENCE = 0.6;

/**
 * Which sell tiles a photo scan should tick: every detected material that is on sale today,
 * or nothing when the AI flagged the photo (not scrap, a drawing, a person) or is unsure.
 * Older scans without detectedMaterials fall back to the single family suggestion.
 */
export function aiPicks(
  report: { suggestedCategory: string | null; confidence: number | null; needsAdminReview?: boolean | null; visionLabels?: unknown },
  tileKeys: string[],
): string[] {
  if (report.needsAdminReview || (report.confidence ?? 0) < AI_MIN_CONFIDENCE) return [];
  const on = new Set(tileKeys);
  const detected = (report.visionLabels as { detectedMaterials?: unknown } | null)?.detectedMaterials;
  const keys = Array.isArray(detected) ? detected.filter((k): k is string => typeof k === "string") : report.suggestedCategory ? [report.suggestedCategory] : [];
  // A sub-type that's switched off falls back to its family tile ("METAL_COPPER" -> "METAL").
  return [...new Set(keys.map((k) => (on.has(k) ? k : k.split("_")[0])).filter((k) => on.has(k)))];
}

/**
 * Tiles grouped by family, in catalogue order: one tile per family on screen, and a family with
 * sub-types ("Copper", "Brass") asks "which kind?" when tapped. Used by every screen that lists them.
 */
export function groupTiles<T extends { key: string; category: string }>(tiles: T[]): { category: string; tiles: T[] }[] {
  const groups: { category: string; tiles: T[] }[] = [];
  for (const tile of tiles) {
    const g = groups.find((x) => x.category === tile.category);
    if (g) g.tiles.push(tile);
    else groups.push({ category: tile.category, tiles: [tile] });
  }
  return groups;
}

/** Lowest and highest per-kg price across a group's tiles. */
export function groupPrice(tiles: { pricePerKgMin: number; pricePerKgMax: number }[]): { min: number; max: number } | null {
  if (tiles.length === 0) return null;
  return { min: Math.min(...tiles.map((t) => t.pricePerKgMin)), max: Math.max(...tiles.map((t) => t.pricePerKgMax)) };
}

/** Rough amounts a household picks; the same on the sell page and in call-center phone orders. */
export type Amount = "SMALL" | "MEDIUM" | "LARGE";
export const AMOUNT_QTY: Record<Amount, number> = { SMALL: 1, MEDIUM: 3, LARGE: 6 };
/** Electronics are counted in pieces, everything else in bags. */
export const unitFor = (category: string) => (category === "ELECTRONIC" ? "pieces" : "bags");
