import * as React from "react";
import { useTranslations } from "next-intl";
import { WasteCategoryChip } from "@/components/WasteCategoryChip";
import type { WasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";

export interface CategoryQuantityRowProps {
  category: WasteCategory;
  quantityLabel?: string | null;
  placeholder?: string;
  className?: string;
}

export function CategoryQuantityRow({
  category,
  quantityLabel,
  placeholder,
  className,
}: CategoryQuantityRowProps) {
  const tCommon = useTranslations("common");
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <WasteCategoryChip category={category} />
      <span className="text-body-sm text-neutral-700">
        {quantityLabel ?? placeholder ?? tCommon("notSelectedYet")}
      </span>
    </div>
  );
}
