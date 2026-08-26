"use client";

import * as React from "react";
import { X, Award, Diamond } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from 'next-intl';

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
  const t = useTranslations('notifications.membership');
  const [isVisible, setIsVisible] = React.useState(true);

  if (!isVisible) return null;

  const strong = (chunks: React.ReactNode) => <strong>{chunks}</strong>;

  let content: React.ReactNode = null;
  let bgColor = "";
  let icon: React.ReactNode = null;

  switch (level) {
    case "BRONZE":
      icon = <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-600 shrink-0"><Award className="w-5 h-5" /></div>;
      bgColor = "bg-orange-50 border-orange-200 text-orange-900";
      content = t.rich('bronze', { strong });
      break;
    case "SILVER":
      icon = <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-700 shrink-0"><Award className="w-5 h-5" /></div>;
      bgColor = "bg-slate-100 border-slate-300 text-slate-900";
      content = t.rich('silver', { strong });
      break;
    case "GOLD":
      icon = <div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-200 text-yellow-700 shrink-0"><Award className="w-5 h-5" /></div>;
      bgColor = "bg-yellow-50 border-yellow-200 text-yellow-900";
      if (goldEligible ) {
        content = t.rich('goldEligible', { strong });
      } else if (goldNextDate ) {
        const formattedDate = new Date(goldNextDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        content = t.rich('goldNextDate', { strong, date: formattedDate });
      } else {
        content = t.rich('gold', { strong });
      }
      break;
    case "PLATINUM":
      icon = <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-200 text-purple-700 shrink-0"><Diamond className="w-5 h-5" /></div>;
      bgColor = "bg-purple-50 border-purple-200 text-purple-900";
      if (platinumEligible) {
        content = t.rich('platinumEligible', { strong });
      } else if (platinumNextDate) {
        const formattedDate = new Date(platinumNextDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        content = t.rich('platinumNextDate', { strong, date: formattedDate });
      } else {
        content = t.rich('platinum', { strong });
      }
      break;
  }

  return (
    <div className={cn("relative flex items-center gap-4 p-4 rounded-xl border animate-fade-in shadow-sm", bgColor)}>
      {icon}
      <div className="flex-1 text-sm md:text-base leading-relaxed pr-6">{content}</div>
      <button
        onClick={() => setIsVisible(false)}
        className="absolute top-3 right-3 p-1 rounded-full hover:bg-black/5 transition-colors"
        aria-label={t('dismiss')}
      >
        <X className="w-5 h-5 opacity-60 hover:opacity-100" />
      </button>
    </div>
  );
}
