import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

export interface DashboardFeatureTileProps {
  icon: LucideIcon;
  label: string;
  description: string;
  href?: string;
  interactive?: boolean;
  badge?: React.ReactNode;
  iconClassName?: string;
  iconContainerClassName?: string;
  labelClassName?: string;
  descriptionClassName?: string;
  className?: string;
}

export function DashboardFeatureTile({
  icon,
  label,
  description,
  href,
  interactive,
  badge,
  iconClassName,
  iconContainerClassName,
  labelClassName,
  descriptionClassName,
  className,
}: DashboardFeatureTileProps) {
  const isInteractive = interactive ?? Boolean(href);

  const content = (
    <Card interactive={isInteractive} className={cn("group flex flex-col items-start gap-4 h-full", className)}>
      {iconContainerClassName ? (
        <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110", iconContainerClassName)}>
          <Icon icon={icon} size="lg" className={iconClassName} />
        </div>
      ) : (
        <Icon icon={icon} size="lg" className={cn("transition-transform duration-300 group-hover:scale-110", iconClassName)} />
      )}
      <div className="flex flex-col gap-1">
        {}
        <h2 className={cn("text-h4", labelClassName)}>{label}</h2>
        <p className={cn("text-body-sm", descriptionClassName)}>{description}</p>
      </div>
      {badge}
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block h-full focus-visible:outline-none focus-visible:shadow-focus"
      >
        {content}
      </Link>
    );
  }

  return content;
}
