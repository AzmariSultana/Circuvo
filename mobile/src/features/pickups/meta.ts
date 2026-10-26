import {
  Cpu,
  GlassWater,
  Layers,
  Leaf,
  Magnet,
  Newspaper,
  Package,
  Recycle,
  type LucideIcon,
} from "lucide-react-native";

import type { PickupItem, PickupStatus, WasteCategory } from "@/api/pickups";
import type { StampTone } from "@/components/ui";
import type { Dictionary } from "@/i18n/en";

/** Labels live in the i18n dictionaries; this module holds tones, icons and order. */

export const PICKUP_STATUS_TONE: Record<PickupStatus, StampTone> = {
  PENDING: "warning",
  ASSIGNED: "info",
  EN_ROUTE: "info",
  ARRIVED: "info",
  VERIFYING_WEIGHTS: "accent",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export function pickupStatus(status: PickupStatus, t: Dictionary): { label: string; tone: StampTone } {
  return { label: t.pickupStatus[status], tone: PICKUP_STATUS_TONE[status] };
}

/** Statuses where the pickup is still in motion — shown under "Active". */
export const ACTIVE_STATUSES: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

/** Ordered progress steps for the timeline; labels come from `t.progress`. */
export const PROGRESS_STEPS = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS", "COMPLETED"] as const;

export const WASTE_CATEGORIES: { value: WasteCategory; icon: LucideIcon }[] = [
  { value: "PLASTIC", icon: Recycle },
  { value: "PAPER", icon: Newspaper },
  { value: "METAL", icon: Magnet },
  { value: "GLASS", icon: GlassWater },
  { value: "ELECTRONIC", icon: Cpu },
  { value: "ORGANIC", icon: Leaf },
  { value: "MIXED", icon: Layers },
  { value: "OTHER", icon: Package },
];

export function categoryLabel(category: string, t: Dictionary): string {
  return t.categories[category as WasteCategory]?.label ?? category;
}

/** "Plastic, Paper +2" */
export function summarizeCategories(items: PickupItem[], t: Dictionary, max = 2): string {
  const labels = items.map((item) => categoryLabel(item.category, t));
  if (labels.length <= max) return labels.join(", ");
  return `${labels.slice(0, max).join(", ")} +${labels.length - max}`;
}

/** Measured kg when weighed, otherwise the household's estimate. Mirrors web formatEstimatedWeightRange. */
export function describeWeight(items: PickupItem[], minKg: number | null, maxKg: number | null, t: Dictionary): string | null {
  const kg = (value: number) => t.common.kg(String(Number(value.toFixed(1))));
  const measured = items.filter((item) => item.exactWeightKg != null);
  if (measured.length > 0) return kg(measured.reduce((sum, item) => sum + (item.exactWeightKg ?? 0), 0));
  const estimate = items.reduce((sum, item) => (item.quantityUnit === "kg" && item.quantity ? sum + item.quantity : sum), 0);
  if (estimate > 0) return `~${kg(estimate)}`;
  if (minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
    return minKg === maxKg ? `~${kg(minKg)}` : t.common.kg(`${minKg}–${maxKg}`);
  }
  return null;
}
