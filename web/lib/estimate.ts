/**
 * Expected kg / taka ranges for display. Mirrors server/src/lib/weightEstimate.ts
 * (the server is the source of truth for offer totals); keep the two in sync.
 */
interface EstimableItem {
  category: string;
  materialKey?: string | null;
  exactWeightKg?: number | null;
  quantity?: number | null;
  quantityUnit?: string | null;
}

function itemKgRange(item: EstimableItem): { min: number; max: number } {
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
      if (["PLASTIC", "PAPER", "GLASS"].includes(item.category)) return { min: q * 0.5, max: q * 2 };
      return { min: q, max: q * 3 };
    default:
      return { min: 0, max: 0 };
  }
}

/** Best single kg figure for an item: weighed kg, else the middle of the unit estimate (never "3 bags" = 3 kg). */
export function itemKg(item: EstimableItem): number {
  const { min, max } = itemKgRange(item);
  return (min + max) / 2;
}

/** Low–high taka for these items at the agreed per-kg rates. */
export function expectedTaka(items: EstimableItem[], ratesPerKg: Record<string, number>): { min: number; max: number } {
  return items.reduce(
    (acc, item) => {
      const { min, max } = itemKgRange(item);
      const rate = ratesPerKg[item.materialKey || item.category] ?? 0;
      return { min: acc.min + min * rate, max: acc.max + max * rate };
    },
    { min: 0, max: 0 },
  );
}

// English needs the singular for exactly 1 ("1 bag"); Bangla uses the same word.
const UNIT_NAMES: Record<string, { bn: string; en: string; enOne: string }> = {
  kg: { bn: "কেজি", en: "kg", enOne: "kg" },
  bags: { bn: "বস্তা", en: "bags", enOne: "bag" },
  boxes: { bn: "বাক্স", en: "boxes", enOne: "box" },
  pieces: { bn: "টি", en: "pieces", enOne: "piece" },
};

/**
 * One way to show an item's amount on every screen (household, collector, admin):
 * the weighed kg, else what the household chose with its kg estimate ("3 বস্তা (প্রায় 9-24 কেজি)"),
 * else null for "to be weighed".
 */
export function formatItemAmount(item: EstimableItem, bn: boolean): string | null {
  const nf = new Intl.NumberFormat(bn ? "bn-BD" : "en-BD", { maximumFractionDigits: 1 });
  const kg = bn ? "কেজি" : "kg";
  if (item.exactWeightKg) return `${nf.format(item.exactWeightKg)} ${kg}`;
  if (!item.quantity || !item.quantityUnit) return null;
  const names = UNIT_NAMES[item.quantityUnit];
  const unit = names ? (bn ? names.bn : item.quantity === 1 ? names.enOne : names.en) : item.quantityUnit;
  if (item.quantityUnit === "kg") return `${nf.format(item.quantity)} ${kg}`;
  const { min, max } = itemKgRange(item);
  const about = max > 0 ? ` (${bn ? "প্রায়" : "about"} ${nf.format(min)}-${nf.format(max)} ${kg})` : "";
  return `${nf.format(item.quantity)} ${unit}${about}`;
}
