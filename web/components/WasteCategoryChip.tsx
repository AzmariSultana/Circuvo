import * as React from "react";
import type { WasteCategory } from "@/lib/wasteCategories";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

const categoryChipClasses: Record<WasteCategory, string> = {
  PLASTIC: "bg-category-plastic-bg text-category-plastic-text border-category-plastic-text/30",
  PAPER: "bg-category-paper-bg text-category-paper-text border-category-paper-text/30",
  ORGANIC: "bg-category-organic-bg text-category-organic-text border-category-organic-text/30",
  GLASS: "bg-category-glass-bg text-category-glass-text border-category-glass-text/30",
  METAL: "bg-category-metal-bg text-category-metal-text border-category-metal-text/30",
  ELECTRONIC: "bg-category-ewaste-bg text-category-ewaste-text border-category-ewaste-text/30",
  MIXED: "bg-neutral-100 text-neutral-800 border-neutral-300",
  OTHER: "bg-neutral-100 text-neutral-800 border-neutral-300",
};

export interface WasteCategoryChipProps {
  category: WasteCategory;
  className?: string;
}

export function WasteCategoryChip({ category, className }: WasteCategoryChipProps) {
  const t = useTranslations("wasteCategories");
  const label = t(`${category}.label`);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[14px] font-bold shadow-sm",
        categoryChipClasses[category],
        className,
      )}
    >
      <MaterialCategorySticker category={category} className="h-6 w-7 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
