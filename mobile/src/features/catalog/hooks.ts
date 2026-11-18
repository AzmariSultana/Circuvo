import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { getCatalog } from "@/api/catalog";
import type { PickupItem, WasteCategory } from "@/api/pickups";
import { categoryLabel } from "@/features/pickups/meta";
import { queryKeys } from "@/features/queryKeys";
import { useI18n } from "@/i18n/I18nProvider";

/** Offer rates, weights and photos are keyed by the item's material (old items: the family). */
export function itemKey(item: Pick<PickupItem, "category" | "materialKey">): string {
  return item.materialKey || item.category;
}

export interface SellTile {
  key: string;
  category: WasteCategory;
  label: string;
  hint: string;
  price: { min: number; max: number } | null;
}

/** Families shown before the catalogue loads (same six as web). */
const FALLBACK: WasteCategory[] = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"];

/**
 * What a household can sell right now: same rules as web lib/sellTiles.ts (active, priced,
 * family open, never organic), so the app, the web sell page and the home page list the same things.
 */
export function useSellTiles(): SellTile[] {
  const { t, locale } = useI18n();
  const { data } = useQuery({ queryKey: queryKeys.catalog, queryFn: getCatalog, staleTime: 10 * 60 * 1000 });
  return useMemo(() => {
    const bn = locale === "bn";
    if (!data) return FALLBACK.map((c) => ({ key: c, category: c, label: categoryLabel(c, t), hint: t.categories[c].hint, price: null }));
    const open = new Set((data.categories ?? []).filter((c) => c.isActive && !c.isRestricted).map((c) => c.category));
    return data.materials
      .filter((m) => m.isActive && m.family !== "ORGANIC" && open.has(m.family) && m.pricePerKgMin != null && m.pricePerKgMax != null)
      .map((m) => ({
        key: m.key,
        category: m.family,
        label: m.key === m.family ? categoryLabel(m.family, t) : bn ? m.nameBn : m.nameEn,
        hint: (bn ? m.examplesBn : m.examplesEn) || t.categories[m.family].hint,
        price: { min: m.pricePerKgMin!, max: m.pricePerKgMax! },
      }));
  }, [data, locale, t]);
}

export function useMaterials() {
  return useQuery({ queryKey: queryKeys.catalog, queryFn: getCatalog, staleTime: 10 * 60 * 1000, select: (d) => d.materials });
}

/** "তামা" for a sub-material, the family label for a family default. */
export function useItemLabel() {
  const { t, locale } = useI18n();
  const { data: materials } = useMaterials();
  return useCallback(
    (item: Pick<PickupItem, "category" | "materialKey">) => {
      const key = itemKey(item);
      const m = key !== item.category ? materials?.find((x) => x.key === key) : undefined;
      return m ? (locale === "bn" ? m.nameBn : m.nameEn) : categoryLabel(item.category, t);
    },
    [materials, locale, t],
  );
}

/** Same rule as web lib/sellTiles.ts aiPicks: tick every detected material on sale, nothing when flagged or unsure. */
export function aiPicks(
  report: { suggestedCategory: string | null; confidence: number | null; needsAdminReview?: boolean | null; visionLabels?: unknown },
  tileKeys: string[],
): string[] {
  if (report.needsAdminReview || (report.confidence ?? 0) < 0.6) return [];
  const on = new Set(tileKeys);
  const detected = (report.visionLabels as { detectedMaterials?: unknown } | null)?.detectedMaterials;
  const keys = Array.isArray(detected) ? detected.filter((k): k is string => typeof k === "string") : report.suggestedCategory ? [report.suggestedCategory] : [];
  return [...new Set(keys.map((k) => (on.has(k) ? k : k.split("_")[0])).filter((k) => on.has(k)))];
}

/** Name for any material key ("METAL" or "METAL_COPPER"), e.g. collector stock and handovers. */
export function useMaterialName() {
  const label = useItemLabel();
  return useCallback((key: string) => label({ materialKey: key, category: key.split("_")[0] as WasteCategory }), [label]);
}
