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

const QUEUE_TEXT_CLASSES: Record<InboxQueueKey, string> = {
  complaints: "text-info-700",
  cashDisputes: "text-error-700",
  wasteReviews: "text-violet-700",
  verifications: "text-[#147D64]",
  profileUpdates: "text-slate-700",
};

const SLA_TONE_CLASSES = {
  error: "bg-error-50 text-error-700",
  warning: "bg-warning-50 text-warning-700",
  neutral: "bg-neutral-100 text-neutral-600",
  success: "bg-[#EAF7F0] text-[#147D64]",
  info: "bg-info-50 text-info-700",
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
    <div className="flex flex-wrap items-center gap-2 text-caption">
      {showQueueLabel && <span className={cn("font-semibold", QUEUE_TEXT_CLASSES[queue])}>{t(`queues.${queue}`)}</span>}
      <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums", SLA_TONE_CLASSES[tone])}>
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{waitText}</span>
        {slaLabel && <span>· {slaLabel}</span>}
      </span>
    </div>
  );
}
