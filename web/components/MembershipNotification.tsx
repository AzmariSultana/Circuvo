"use client";

import * as React from "react";
import { X, Award, Diamond } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

interface MembershipNotificationProps {
  level: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
  goldEligible?: boolean;
  goldNextDate?: string | null;
  platinumEligible?: boolean;
  platinumNextDate?: string | null;
}

export function MembershipNotification({
  level,
  goldEligible,
  goldNextDate,
  platinumEligible,
  platinumNextDate,
}: MembershipNotificationProps) {
  const t = useTranslations("notifications.membership");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const [isVisible, setIsVisible] = React.useState(true);

  if (!isVisible) return null;

  const strong = (chunks: React.ReactNode) => <strong>{chunks}</strong>;

  let content: React.ReactNode = null;
  let bgColor = "";
  let icon: React.ReactNode = null;

  switch (level) {
    case "BRONZE":
      icon = (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-warning-500/30 text-warning-700 shrink-0 shadow-sm">
          <Award className="w-5 h-5" />
        </div>
      );
      bgColor = "bg-warning-50 border-warning-500/30 text-neutral-900";
      content = t.rich("bronze", { strong });
      break;
    case "SILVER":
      icon = (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-neutral-300 text-neutral-800 shrink-0 shadow-sm">
          <Award className="w-5 h-5" />
        </div>
      );
      bgColor = "bg-neutral-100 border-neutral-300 text-neutral-900";
      content = t.rich("silver", { strong });
      break;
    case "GOLD":
      icon = (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-warning-500/40 text-warning-700 shrink-0 shadow-sm">
          <Award className="w-5 h-5" />
        </div>
      );
      bgColor = "bg-warning-50 border-warning-500/40 text-neutral-900";
      if (goldEligible) {
        content = t.rich("goldEligible", { strong });
      } else if (goldNextDate) {
        const formattedDate = new Date(goldNextDate).toLocaleDateString(intlLocale, {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Dhaka",
        });
        content = t.rich("goldNextDate", { strong, date: formattedDate });
      } else {
        content = t.rich("gold", { strong });
      }
      break;
    case "PLATINUM":
      icon = (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white shrink-0 shadow-sm">
          <Diamond className="w-5 h-5" />
        </div>
      );
      bgColor = "bg-primary-50 border-primary-500/40 text-neutral-900";
      if (platinumEligible) {
        content = t.rich("platinumEligible", { strong });
      } else if (platinumNextDate) {
        const formattedDate = new Date(platinumNextDate).toLocaleDateString(intlLocale, {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Dhaka",
        });
        content = t.rich("platinumNextDate", { strong, date: formattedDate });
      } else {
        content = t.rich("platinum", { strong });
      }
      break;
  }

  return (
    <div className={cn("relative flex items-start gap-3 p-4 sm:p-5 rounded-2xl border shadow-sm", bgColor)}>
      {icon}
      <div className="flex-1 text-body-sm sm:text-body leading-relaxed pr-12">{content}</div>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        className="absolute top-2 right-2 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-neutral-700 hover:bg-black/5 transition-colors"
        aria-label={t("dismiss")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
