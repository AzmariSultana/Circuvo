"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DashboardLayoutProps {
  children: React.ReactNode;
  sidebar?: React.ReactNode;
  header?: React.ReactNode;
  bgClassName?: string;
  /** Tablet (768-1023px) presentation: labeled sidebar ("expanded"), icon rail ("rail"), or bottom tab bar ("bottomBar"). */
  tabletSidebarMode?: "rail" | "expanded" | "bottomBar";
}

/**
 * A unified layout wrapper for all dashboard portals.
 * - Manages the global flex architecture.
 * - Ensures horizontal and vertical alignment between sidebar, header, and content.
 */
export function DashboardLayout({
  children,
  sidebar,
  header,
  bgClassName = "bg-neutral-50",
  tabletSidebarMode = "rail",
}: DashboardLayoutProps) {
  const sidebarOffsetClass = sidebar
    ? tabletSidebarMode === "expanded"
      ? "md:pl-[212px] lg:pl-sidebar"
      : tabletSidebarMode === "bottomBar"
        ? "lg:pl-sidebar"
        : "md:pl-rail lg:pl-sidebar"
    : "";

  const mainBottomPadClass =
    tabletSidebarMode === "bottomBar"
      ? "pb-28 lg:pb-8"
      : tabletSidebarMode === "expanded"
        ? "pb-24 md:pb-6"
        : "pb-24 md:pb-0";

  return (
    <div className={cn("relative flex min-h-screen w-full", bgClassName)}>
      {/* Sidebar is expected to use `fixed inset-y-0 left-0` internally. */}
      {sidebar}

      {/* Main content wrapper offset around the fixed sidebar/rail. */}
      <div className={cn("flex flex-1 flex-col min-w-0 transition-all duration-300", sidebarOffsetClass)}>
        {header && (
          <div className="sticky top-0 z-40 w-full">
            {header}
          </div>
        )}

        <main className={cn("flex-1 w-full relative", mainBottomPadClass)}>
          {children}
        </main>
      </div>
    </div>
  );
}
