"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { InboxQueueKey, InboxSlaStatus } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import {
  breakdownAgeMinutes,
  formatAdminNumber,
  slaStatusTone,
} from "../../_lib/format";

const QUEUE_BADGE_CLASSES: Record<InboxQueueKey, string> = {
  complaints: "border-info-500 bg-info-50 text-info-700",
  cashDisputes: "border-error-500 bg-error-50 text-error-700",
  wasteReviews: "border-violet-500 bg-violet-50 text-violet-700",
  verifications: "border-role-collector-500 bg-role-collector-50 text-role-collector-700",
  profileUpdates: "border-slate-500 bg-slate-50 text-slate-700",
};

const SLA_TONE_CLASSES = {
  error: "border-error-500 bg-error-50 text-error-700",
  warning: "border-warning-500 bg-warning-50 text-warning-700",
  neutral: "border-neutral-200 bg-neutral-50 text-neutral-700",
  success: "border-success-500 bg-success-50 text-success-700",
  info: "border-info-500 bg-info-50 text-info-700",
} as const;

export function SlaBadge({
  queue,
  ageMinutes,
  slaStatus,
  showQueueLabel = true,
}: {
  queue: InboxQueueKey;
  ageMinutes: number;
  slaStatus: InboxSlaStatus;
  showQueueLabel?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("adminInbox");
  const { days, hours, minutes } = breakdownAgeMinutes(ageMinutes);

  let waitText: string;
  if (days >= 1) {
    waitText = t("sla.waitingDaysHours", {
      days: formatAdminNumber(days, locale),
      hours: formatAdminNumber(hours, locale),
    });
  } else if (hours >= 1) {
    waitText = t("sla.waitingHoursMinutes", {
      hours: formatAdminNumber(hours, locale),
      minutes: formatAdminNumber(minutes, locale),
    });
  } else if (minutes >= 1) {
    waitText = t("sla.waitingMinutes", {
      minutes: formatAdminNumber(minutes, locale),
    });
  } else {
    waitText = t("sla.waitingJustNow");
  }

  const tone = slaStatusTone(slaStatus);
  const slaLabel =
    slaStatus === "BREACH"
      ? t("sla.breachTag")
      : slaStatus === "WARN"
        ? t("sla.warnTag")
        : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showQueueLabel && (
        <span
          className={cn(
            "inline-flex items-center rounded-md border px-2 py-1 text-caption font-semibold",
            QUEUE_BADGE_CLASSES[queue],
          )}
        >
          {t(`queues.${queue}`)}
        </span>
      )}
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-1 font-data tabular-nums text-caption font-semibold",
          SLA_TONE_CLASSES[tone],
        )}
      >
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{waitText}</span>
        {slaLabel && <span className="font-body font-bold">({slaLabel})</span>}
      </span>
    </div>
  );
}
