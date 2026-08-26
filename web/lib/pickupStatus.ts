import * as React from "react";
import { useTranslations } from "next-intl";
import type { PickupStatus, PickupStopReason } from "@/lib/api/pickups";

export type PickupStatusTone = "warning" | "info" | "success" | "error";

export const PICKUP_STATUS_TONE: Record<PickupStatus, PickupStatusTone> = {
  PENDING: "warning",
  ASSIGNED: "info",
  EN_ROUTE: "info",
  ARRIVED: "info",
  VERIFYING_WEIGHTS: "info",
  COMPLETED: "success",
  CANCELLED: "error",
};

/** Whether a pickup's scheduled date has already passed (calendar day, local time). */
export function isPickupDateExpired(pickupDateIso: string): boolean {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return new Date(pickupDateIso) < startOfToday;
}

/** Locale-aware pickup status labels. Call inside a component; falls back to English if used outside next-intl's provider. */
export function usePickupStatusLabel(): Record<PickupStatus, string> {
  const t = useTranslations("pickupStatus");
  return React.useMemo(
    () => ({
      PENDING: t("PENDING"),
      ASSIGNED: t("ASSIGNED"),
      EN_ROUTE: t("EN_ROUTE"),
      ARRIVED: t("ARRIVED"),
      VERIFYING_WEIGHTS: t("VERIFYING_WEIGHTS"),
      COMPLETED: t("COMPLETED"),
      CANCELLED: t("CANCELLED"),
    }),
    [t]
  );
}

/** Locale-aware labels for why a collector stopped a pickup. Call inside a component. */
export function usePickupStopReasonLabel(): Record<PickupStopReason, string> {
  const t = useTranslations("pickupStopReason");
  return React.useMemo(
    () => ({
      UNABLE_TO_COMPLETE: t("UNABLE_TO_COMPLETE"),
      CUSTOMER_UNAVAILABLE: t("CUSTOMER_UNAVAILABLE"),
      VEHICLE_PROBLEM: t("VEHICLE_PROBLEM"),
      EMERGENCY: t("EMERGENCY"),
      ROUTE_SCHEDULING_ISSUE: t("ROUTE_SCHEDULING_ISSUE"),
      OTHER: t("OTHER"),
    }),
    [t]
  );
}

/** "<label>" or "<label>: <custom text>" for OTHER when a custom reason was given. */
export function formatPickupStopReason(
  stopReason: { reason: PickupStopReason; customReason: string | null } | null | undefined,
  labels: Record<PickupStopReason, string>,
): string | null {
  if (!stopReason) return null;
  const label = labels[stopReason.reason];
  if (stopReason.reason === "OTHER" && stopReason.customReason) {
    return `${label}: ${stopReason.customReason}`;
  }
  return label;
}
