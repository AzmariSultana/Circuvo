import { z } from "zod";
import type { ScrapMaterial, WasteCategory } from "@prisma/client";
import { prisma } from "./prisma";
import { cached, invalidateCache } from "./cache";

/** Material keys: the family name ("METAL") or FAMILY_SUFFIX ("METAL_COPPER"). Used as JSON map keys. */
export const materialKeySchema = z.string().regex(/^[A-Z][A-Z0-9_]{1,47}$/, "Unknown material");

const MATERIALS_CACHE_KEY = "catalog:materials:v1";

export function getMaterials(): Promise<ScrapMaterial[]> {
  return cached(MATERIALS_CACHE_KEY, 300, () => prisma.scrapMaterial.findMany({ orderBy: [{ sortOrder: "asc" }, { key: "asc" }] }));
}

export async function invalidateMaterials() {
  await Promise.all([invalidateCache(MATERIALS_CACHE_KEY), invalidateCache("landing:market-prices")]);
}

/** The key rates/weights are stored under for a pickup item (old rows and old clients use the family). */
export function itemKey(item: { materialKey?: string | null; category: WasteCategory | string }): string {
  return item.materialKey || item.category;
}

/**
 * Resolve requested items to materials: each must exist, be on, and belong to the stated family.
 * Returns the material per item, or the first problem.
 */
export function resolveItemMaterials(
  items: { category: WasteCategory; materialKey?: string }[],
  materials: Pick<ScrapMaterial, "key" | "family" | "isActive">[],
): { ok: true; keys: string[] } | { ok: false; code: "MATERIAL_NOT_FOUND" | "MATERIAL_NOT_ACCEPTED" | "MATERIAL_FAMILY_MISMATCH"; key: string } {
  const byKey = new Map(materials.map((m) => [m.key, m]));
  const keys: string[] = [];
  for (const item of items) {
    const key = item.materialKey ?? item.category;
    const m = byKey.get(key);
    if (!m) return { ok: false, code: "MATERIAL_NOT_FOUND", key };
    if (m.family !== item.category) return { ok: false, code: "MATERIAL_FAMILY_MISMATCH", key };
    if (!m.isActive) return { ok: false, code: "MATERIAL_NOT_ACCEPTED", key };
    keys.push(key);
  }
  return { ok: true, keys };
}

/** Family of a material key: keys are FAMILY or FAMILY_SUFFIX and no family name has an underscore. */
export function familyOf(key: string): WasteCategory {
  return key.split("_")[0] as WasteCategory;
}
