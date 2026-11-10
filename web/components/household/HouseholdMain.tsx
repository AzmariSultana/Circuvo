import * as React from "react";
import { cn } from "@/lib/utils";

export interface HouseholdMainProps {
  children: React.ReactNode;
  as?: "div" | "main";
  variant?: "wide" | "narrow";
  gapClassName?: string;
  bottomPadClassName?: string;
  className?: string;
}

/**
 * Shared layout primitive for every household portal screen.
 * - `wide` (default): matches top NavBar (`max-w-6xl px-4 md:px-6 lg:px-8`) so
 *   headers, KPI strips, and multi-column desktop grids fit the browser viewport cleanly.
 * - `narrow`: `max-w-[640px]` centered container reserved for compact single-document
 *   screens like printable receipts.
 */
export function HouseholdMain({
  children,
  as: Component = "div",
  variant = "wide",
  gapClassName = "gap-6",
  bottomPadClassName,
  className,
}: HouseholdMainProps) {
  const resolvedPad =
    bottomPadClassName ?? (variant === "wide" ? "py-6 lg:py-8" : "pb-8 pt-6");

  return (
    <Component
      className={cn(
        "mx-auto flex w-full flex-col",
        variant === "wide"
          ? "max-w-6xl px-4 md:px-6 lg:px-8"
          : "max-w-[640px] px-4",
        gapClassName,
        resolvedPad,
        className,
      )}
    >
      {children}
    </Component>
  );
}
