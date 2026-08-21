import * as React from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-1 mb-8", className)}>
      <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm sm:text-base font-medium text-neutral-500 leading-tight">
          {subtitle}
        </p>
      )}
    </div>
  );
}
