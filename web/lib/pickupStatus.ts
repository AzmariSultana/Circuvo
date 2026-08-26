import * as React from "react";
import { useTranslations } from "next-intl";
import type { PickupStatus } from "@/lib/api/pickups";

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
