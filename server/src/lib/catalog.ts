import { WasteCategory, type MaterialGrade } from "@prisma/client";
import { prisma } from "./prisma";
import { cached, invalidateCache } from "./cache";

/** Default grading guide: A clean & sorted, B normal, C dirty/mixed. Multipliers are suggestions only. */
export const DEFAULT_GRADE_GUIDE: Record<MaterialGrade, { bn: string; en: string; multiplier: number }> = {
  A: { bn: "পরিষ্কার ও আলাদা করা", en: "Clean and sorted", multiplier: 1 },
  B: { bn: "সাধারণ", en: "Normal / slightly mixed", multiplier: 0.85 },
  C: { bn: "ময়লা বা মিশ্র", en: "Dirty or mixed", multiplier: 0.6 },
};

/** Organic waste and e-waste need licensed partners (Hazardous Waste (E-waste) Rules 2021): off by default. */
const DEFAULT_RESTRICTED: Partial<Record<WasteCategory, string>> = {
  ORGANIC: "Food/organic waste is not bought as scrap.",
};

export interface CategorySettingView {
  category: WasteCategory;
  isActive: boolean;
  isRestricted: boolean;
  restrictionNote: string | null;
  gradeGuide: typeof DEFAULT_GRADE_GUIDE;
  sortOrder: number;
  updatedAt: string | null;
}

const CATEGORY_CACHE_KEY = "catalog:categories:v1";
const FEES_CACHE_KEY = "catalog:fees:v1";

/** Every supported category with its admin settings (defaults when never edited). */
export function getCategorySettings(): Promise<CategorySettingView[]> {
  return cached(CATEGORY_CACHE_KEY, 300, async () => {
    const rows = await prisma.scrapCategorySetting.findMany();
    const byCat = new Map(rows.map((r) => [r.category, r]));
    return Object.values(WasteCategory).map((category, i) => {
      const r = byCat.get(category);
      return {
        category,
        isActive: r ? r.isActive : category !== "ORGANIC",
        isRestricted: r ? r.isRestricted : Boolean(DEFAULT_RESTRICTED[category]),
        restrictionNote: r ? r.restrictionNote : (DEFAULT_RESTRICTED[category] ?? null),
        gradeGuide: { ...DEFAULT_GRADE_GUIDE, ...((r?.gradeGuide as object | null) ?? {}) },
        sortOrder: r?.sortOrder ?? i,
        updatedAt: r?.updatedAt.toISOString() ?? null,
      };
    }).sort((a, b) => a.sortOrder - b.sortOrder);
  });
}

/** Categories households may currently sell (active and not restricted). */
export async function getSellableCategories(): Promise<Set<WasteCategory>> {
  const all = await getCategorySettings();
  return new Set(all.filter((c) => c.isActive && !c.isRestricted).map((c) => c.category));
}

export async function invalidateCatalogCache() {
  await Promise.all([invalidateCache(CATEGORY_CACHE_KEY), invalidateCache(FEES_CACHE_KEY), invalidateCache("landing:market-prices")]);
}

export function getPlatformFees(): Promise<{ householdFeePercent: number; dealerFeePercent: number; updatedAt: string | null }> {
  return cached(FEES_CACHE_KEY, 300, async () => {
    const row = await prisma.platformSettings.findUnique({ where: { id: "default" } });
    return {
      householdFeePercent: row?.householdFeePercent ?? 0,
      dealerFeePercent: row?.dealerFeePercent ?? 0,
      updatedAt: row?.updatedAt.toISOString() ?? null,
    };
  });
}

/** Commission in BDT, rounded to paisa; never negative. */
export function feeFor(amountBdt: number, percent: number): number {
  if (!(amountBdt > 0) || !(percent > 0)) return 0;
  return Math.round(amountBdt * percent) / 100;
}
