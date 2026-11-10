import * as React from "react";
import { cn } from "@/lib/utils";

export interface CollectorMainProps {
  children: React.ReactNode;
  as?: "div" | "main";
  variant?: "wide" | "narrow";
  gapClassName?: string;
  bottomPadClassName?: string;
  className?: string;
}

/**
 * Shared layout primitive for every collector portal screen.
 * Mirrors HouseholdMain so top NavBar, KPI cards, and multi-column layouts
 * stay aligned to the same `max-w-6xl px-4 md:px-6 lg:px-8` rhythm.
 */
export function CollectorMain({
  children,
  as: Component = "div",
  variant = "wide",
  gapClassName = "gap-6",
  bottomPadClassName,
  className,
}: CollectorMainProps) {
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
