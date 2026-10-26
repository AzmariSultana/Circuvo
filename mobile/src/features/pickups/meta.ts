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

import type { PickupItem, PickupStatus, PickupStopReason, WasteCategory } from "@/api/pickups";
import type { StampTone } from "@/components/ui";

export const PICKUP_STATUS: Record<PickupStatus, { label: string; tone: StampTone }> = {
  PENDING: { label: "Awaiting offers", tone: "warning" },
  ASSIGNED: { label: "Collector assigned", tone: "info" },
  EN_ROUTE: { label: "On the way", tone: "info" },
  ARRIVED: { label: "Collector arrived", tone: "info" },
  VERIFYING_WEIGHTS: { label: "Confirm weights", tone: "accent" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

/** Statuses where the pickup is still in motion — shown under "Active". */
export const ACTIVE_STATUSES: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

/** Ordered progress steps for the timeline. */
export const PROGRESS_STEPS: { status: PickupStatus; label: string }[] = [
  { status: "PENDING", label: "Requested" },
  { status: "ASSIGNED", label: "Offer accepted" },
  { status: "EN_ROUTE", label: "Collector on the way" },
  { status: "ARRIVED", label: "Collector arrived" },
  { status: "VERIFYING_WEIGHTS", label: "Weights checked" },
  { status: "COMPLETED", label: "Completed" },
];

export const WASTE_CATEGORIES: { value: WasteCategory; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "PLASTIC", label: "Plastic", hint: "Bottles, containers", icon: Recycle },
  { value: "PAPER", label: "Paper", hint: "Cardboard, newsprint", icon: Newspaper },
  { value: "METAL", label: "Metal", hint: "Cans, scrap", icon: Magnet },
  { value: "GLASS", label: "Glass", hint: "Bottles, jars", icon: GlassWater },
  { value: "ELECTRONIC", label: "E-waste", hint: "Cables, devices", icon: Cpu },
  { value: "ORGANIC", label: "Organic", hint: "Food, garden", icon: Leaf },
  { value: "MIXED", label: "Mixed", hint: "Sorted later", icon: Layers },
  { value: "OTHER", label: "Other", hint: "Anything else", icon: Package },
];

export const CATEGORY_BY_VALUE = Object.fromEntries(WASTE_CATEGORIES.map((c) => [c.value, c])) as Record<
  WasteCategory,
  (typeof WASTE_CATEGORIES)[number]
>;

export const STOP_REASONS: Record<PickupStopReason, string> = {
  UNABLE_TO_COMPLETE: "Unable to complete",
  CUSTOMER_UNAVAILABLE: "Household unavailable",
  VEHICLE_PROBLEM: "Vehicle problem",
  EMERGENCY: "Emergency",
  ROUTE_SCHEDULING_ISSUE: "Route or scheduling issue",
  OTHER: "Other",
};

export const VEHICLE_LABELS = {
  BICYCLE_VAN: "Bicycle van",
  MOTORCYCLE_VAN: "Motorcycle van",
  PICKUP_TRUCK: "Pickup truck",
  TRUCK: "Truck",
} as const;

/** "Plastic, Paper +2" */
export function summarizeCategories(items: PickupItem[], max = 2): string {
  const labels = items.map((item) => CATEGORY_BY_VALUE[item.category]?.label ?? item.category);
  if (labels.length <= max) return labels.join(", ");
  return `${labels.slice(0, max).join(", ")} +${labels.length - max}`;
}

/** Measured kg when weighed, otherwise the household's estimate. Mirrors web formatEstimatedWeightRange. */
export function describeWeight(items: PickupItem[], minKg: number | null, maxKg: number | null): string | null {
  const measured = items.filter((item) => item.exactWeightKg != null);
  if (measured.length > 0) {
    const total = measured.reduce((sum, item) => sum + (item.exactWeightKg ?? 0), 0);
    return `${Number(total.toFixed(1))} kg`;
  }
  const kgEstimate = items.reduce((sum, item) => (item.quantityUnit === "kg" && item.quantity ? sum + item.quantity : sum), 0);
  if (kgEstimate > 0) return `~${Number(kgEstimate.toFixed(1))} kg`;
  if (minKg != null && maxKg != null && (minKg > 0 || maxKg > 0)) {
    return minKg === maxKg ? `~${minKg} kg` : `${minKg}–${maxKg} kg`;
  }
  return null;
}
