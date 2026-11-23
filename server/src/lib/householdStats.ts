import type { WasteCategory } from "@prisma/client";
import { DHAKA_OFFSET_MS } from "./dhakaTime";
import { estimateItemKg, type EstimableItem } from "./weightEstimate";

/**
 * Household totals counted on the server so they cover every record (the browser only sees one page).
 * Kg follows the same rule as the household screens (web/lib/estimate.ts `itemKg`): the weighed kg when
 * there is one, else the middle of the unit estimate ("2 bags" ≈ 11 kg).
 */

/** Kg for one item: weighed kg, else the midpoint of its estimate. */
export function itemKgMidpoint(item: EstimableItem): number {
  const { min, max } = estimateItemKg(item);
  return (min + max) / 2;
}

/** Midpoint kg per one unit of quantity (estimates are linear in quantity). */
export function estimatedKgPerUnit(category: WasteCategory, quantityUnit: string | null): number {
  return itemKgMidpoint({ category, quantity: 1, quantityUnit });
}

export interface ExactKgGroup {
  category: WasteCategory;
  exactKg: number | null;
}

export interface EstimatedQuantityGroup {
  category: WasteCategory;
  quantityUnit: string | null;
  quantity: number | null;
}

/**
 * Per-category kg from two DB groupings: items with a weighed kg (summed directly) and items
 * without one (quantity summed per unit, then turned into kg with the per-unit midpoint).
 */
export function categoryKgFromGroups(
  exactGroups: ExactKgGroup[],
  estimatedGroups: EstimatedQuantityGroup[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const g of exactGroups) {
    totals[g.category] = (totals[g.category] ?? 0) + (g.exactKg ?? 0);
  }
  for (const g of estimatedGroups) {
    const kg = (g.quantity ?? 0) * estimatedKgPerUnit(g.category, g.quantityUnit);
    totals[g.category] = (totals[g.category] ?? 0) + kg;
  }
  return totals;
}

/** Dhaka calendar month ("YYYY-MM") for an instant. */
export function dhakaMonthKey(date: Date): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 7);
}

/** Start (UTC instant) of the Dhaka month `monthsBack` months before the current one. */
export function startOfDhakaMonthsAgo(monthsBack: number, nowMs: number = Date.now()): Date {
  const wall = new Date(nowMs + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth() - monthsBack, 1) - DHAKA_OFFSET_MS);
}

/** The last `count` Dhaka month keys, oldest first, ending with the current month. */
export function lastDhakaMonthKeys(count: number, nowMs: number = Date.now()): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) keys.push(dhakaMonthKey(startOfDhakaMonthsAgo(i, nowMs)));
  return keys;
}

export interface DatedPickup {
  pickupDate: Date;
  items: EstimableItem[];
}

/** Kg per Dhaka month (by pickup date) for the given month keys; months with nothing are 0. */
export function monthlyKg(pickups: DatedPickup[], monthKeys: string[]): { month: string; kg: number }[] {
  const byMonth = new Map(monthKeys.map((k) => [k, 0]));
  for (const p of pickups) {
    const key = dhakaMonthKey(p.pickupDate);
    const current = byMonth.get(key);
    if (current === undefined) continue;
    byMonth.set(key, current + p.items.reduce((sum, item) => sum + itemKgMidpoint(item), 0));
  }
  return monthKeys.map((month) => ({ month, kg: roundKg(byMonth.get(month) ?? 0) }));
}

export function roundKg(kg: number): number {
  return Math.round(kg * 100) / 100;
}
