"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { getCatalog, type ScrapMaterial } from "@/lib/api/launch";

/** The key an item's offer rate, weight, grade and scale photo are stored under (old items: the family). */
export function itemKey(item: { materialKey?: string | null; category: string }): string {
  return item.materialKey || item.category;
}

// One catalogue fetch per page load, shared by every component that labels items.
let catalogPromise: Promise<ScrapMaterial[]> | null = null;
function loadMaterials(): Promise<ScrapMaterial[]> {
  catalogPromise ??= getCatalog()
    .then((c) => c.materials)
    .catch(() => {
      catalogPromise = null;
      return [];
    });
  return catalogPromise;
}

export function useMaterials(): ScrapMaterial[] {
  const [list, setList] = React.useState<ScrapMaterial[]>([]);
  React.useEffect(() => {
    let alive = true;
    void loadMaterials().then((m) => alive && setList(m));
    return () => {
      alive = false;
    };
  }, []);
  return list;
}

/**
 * Item label: a sub-material shows its own name ("তামা"); a family default keeps
 * the screen's existing family label (passed in), so nothing changes for old pickups.
 */
export function useItemLabel(familyLabel: (category: string) => string) {
  const materials = useMaterials();
  const bn = useLocale() === "bn";
  return React.useCallback(
    (item: { materialKey?: string | null; category: string }) => {
      const key = itemKey(item);
      if (key === item.category) return familyLabel(item.category);
      const m = materials.find((x) => x.key === key);
      return m ? (bn ? m.nameBn : m.nameEn) : familyLabel(item.category);
    },
    [materials, bn, familyLabel],
  );
}

/** Family of a material key ("METAL_COPPER" -> "METAL"); no family name has an underscore. */
export function familyOf(key: string): string {
  return key.split("_")[0];
}

/**
 * Name for any material key, the one label used by every role: family keys get the shared
 * family name (wasteCategories), sub-types their catalogue name ("তামা" / "Copper").
 */
export function useMaterialName() {
  const t = useTranslations("wasteCategories");
  const familyLabel = React.useCallback((c: string) => (t.has(`${c}.label`) ? t(`${c}.label`) : c), [t]);
  const label = useItemLabel(familyLabel);
  return React.useCallback((key: string) => label({ materialKey: key, category: familyOf(key) }), [label]);
}

/** Dealer per-kg rate for a material key. Mirrors server dealers.ts dealerRateFor (the server prices the sale). */
export function dealerRate(rates: Record<string, number>, key: string, materials: ScrapMaterial[]): number {
  const family = familyOf(key);
  const subPrice = key !== family ? materials.find((m) => m.key === key)?.pricePerKgMax : undefined;
  return rates[key] ?? subPrice ?? rates[family] ?? 15;
}
