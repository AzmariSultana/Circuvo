"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DashboardLayoutProps {
  children: React.ReactNode;
  sidebar?: React.ReactNode;
  header?: React.ReactNode;
  bgClassName?: string;
}

/**
 * A unified professional layout wrapper for all dashboard portals.
 * - Manages the global CSS grid/flex architecture.
 * - Ensures perfect horizontal and vertical alignment between sidebar, header, and content.
 */
export function DashboardLayout({ children, sidebar, header, bgClassName = "bg-neutral-50" }: DashboardLayoutProps) {
  return (
    <div className={cn("relative flex min-h-screen w-full", bgClassName)}>
      {/* Sidebar is rendered here. It is expected to use `fixed inset-y-0 left-0` internally. */}
      {sidebar}
      
      {/* 
        Main content wrapper.
        Provides the left padding to avoid the sidebar, acting as the structural container for the entire screen.
      */}
      <div className={cn(
        "flex flex-1 flex-col min-w-0 transition-all duration-300",
        sidebar ? "md:pl-rail lg:pl-sidebar" : ""
      )}>
        
        {/* The top navigation bar, if provided, sits at the top of the flex-col container. */}
        {header && (
          <div className="sticky top-0 z-40 w-full">
            {header}
          </div>
        )}

        {/* The scrollable page content. */}
        <main className="flex-1 w-full pb-16 md:pb-0 relative">
          {children}
        </main>
      </div>
    </div>
  );
}
