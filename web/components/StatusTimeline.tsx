"use client";

import * as React from "react";
import { UserCheck, Truck, MapPin, CheckCircle2, type LucideIcon } from "lucide-react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { usePickupStatusLabel } from "@/lib/pickupStatus";

export type PickupTrackingStatus = "ASSIGNED" | "EN_ROUTE" | "ARRIVED" | "COMPLETED";

export interface StatusTimelineProps {
  currentStatus: PickupTrackingStatus;
  className?: string;
}

interface Stage {
  status: PickupTrackingStatus;
  icon: LucideIcon;
}

const STAGES: Stage[] = [
  { status: "ASSIGNED", icon: UserCheck },
  { status: "EN_ROUTE", icon: Truck },
  { status: "ARRIVED", icon: MapPin },
  { status: "COMPLETED", icon: CheckCircle2 },
];

type StageState = "completed" | "current" | "upcoming";

const circleClasses: Record<StageState, string> = {
  completed: "border-primary-600 bg-primary-600",
  current: "border-2 border-primary-600 bg-primary-50",
  upcoming: "border border-neutral-300 bg-neutral-0",
};

const iconClasses: Record<StageState, string> = {
  completed: "text-neutral-0",
  current: "text-primary-600",
  upcoming: "text-neutral-400",
};

const labelClasses: Record<StageState, string> = {
  completed: "text-neutral-600",
  current: "text-primary-700",
  upcoming: "text-neutral-500",
};

const connectorClasses: Record<"filled" | "upcoming", string> = {
  filled: "border-primary-600",
  upcoming: "border-neutral-200",
};

export function StatusTimeline({ currentStatus, className }: StatusTimelineProps) {
  const t = useTranslations("statusTimeline");
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const stageStateLabel: Record<StageState, string> = {
    completed: t("stageState.completed"),
    current: t("stageState.current"),
    upcoming: t("stageState.upcoming"),
  };
  const currentIndex = STAGES.findIndex((stage) => stage.status === currentStatus);

  return (
    <ol aria-label={t("ariaLabel")} className={cn("flex w-full items-start", className)}>
      {STAGES.map((stage, index) => {
        const stageState: StageState = index < currentIndex ? "completed" : index === currentIndex ? "current" : "upcoming";
        const isLast = index === STAGES.length - 1;
        const connectorState = index < currentIndex ? "filled" : "upcoming";

        return (
          <li
            key={stage.status}
            aria-current={stageState === "current" ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center gap-2"
          >
            {!isLast && (
              <div
                aria-hidden="true"
                className={cn("absolute left-1/2 top-5 h-0 w-full border-t", connectorClasses[connectorState])}
              />
            )}

            <div
              className={cn(
                "relative z-10 flex h-10 w-10 items-center justify-center rounded-full",
                circleClasses[stageState]
              )}
            >
              <Icon icon={stage.icon} size="md" className={iconClasses[stageState]} aria-hidden />
            </div>

            <p className={cn("text-center text-label", labelClasses[stageState])}>
              {PICKUP_STATUS_LABEL[stage.status]}
              <span className="sr-only"> — {stageStateLabel[stageState]}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
