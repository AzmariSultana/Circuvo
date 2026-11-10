import * as React from "react";
import { Icon } from "@/components/Icon";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CollectorEmptyStateTone = "primary" | "amber";

const toneClasses: Record<CollectorEmptyStateTone, string> = {
  primary: "bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20",
  amber: "bg-warning-50 text-warning-700 border border-warning-500/30",
};

export interface CollectorEmptyStateProps {
  icon: LucideIcon;
  tone?: CollectorEmptyStateTone;
  title: string;
  description: string;
  children?: React.ReactNode;
  className?: string;
}

/** Shared empty/blocking state surface for collector screens, styled cleanly to match the User Portal. */
export function CollectorEmptyState({
  icon,
  tone = "primary",
  title,
  description,
  children,
  className,
}: CollectorEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm",
        className,
      )}
    >
      <div className={cn("inline-flex h-16 w-16 items-center justify-center rounded-2xl", toneClasses[tone])}>
        <Icon icon={icon} size="lg" aria-hidden />
      </div>
      <div className="max-w-md">
        <h2 className="font-heading text-h3 font-bold text-neutral-900">{title}</h2>
        <p className="mt-2 text-body-sm text-neutral-600 leading-relaxed">{description}</p>
      </div>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
