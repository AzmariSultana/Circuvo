export type WasteCategory =
  | "PLASTIC"
  | "PAPER"
  | "ORGANIC"
  | "GLASS"
  | "METAL"
  | "ELECTRONIC"
  | "MIXED"
  | "OTHER";

export const WASTE_CATEGORIES: readonly WasteCategory[] = [
  "PLASTIC",
  "PAPER",
  "ORGANIC",
  "GLASS",
  "METAL",
  "ELECTRONIC",
  "MIXED",
  "OTHER",
];

const WASTE_CATEGORY_SET = new Set<string>(WASTE_CATEGORIES);

export function isWasteCategory(value: string): value is WasteCategory {
  return WASTE_CATEGORY_SET.has(value);
}
