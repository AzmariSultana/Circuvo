import { request } from "./client";
import type { WasteCategory } from "./pickups";

/** A sellable material type (server ScrapMaterial). key = "METAL" (family default) or "METAL_COPPER". */
export interface Material {
  key: string;
  family: WasteCategory;
  nameBn: string;
  nameEn: string;
  examplesBn?: string | null;
  examplesEn?: string | null;
  pricePerKgMin: number | null;
  pricePerKgMax: number | null;
  isActive: boolean;
}

/** Admin switch per family: off or restricted families can't be sold. */
export interface CategorySetting {
  category: WasteCategory;
  isActive: boolean;
  isRestricted: boolean;
}

export const getCatalog = () => request<{ materials: Material[]; categories: CategorySetting[] }>("/catalog");
