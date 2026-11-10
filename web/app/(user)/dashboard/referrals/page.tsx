"use client";

import * as React from "react";
import { Gift } from "lucide-react";
import { useTranslations } from "next-intl";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { InviteSection } from "@/components/household/InviteSection";
import { BotanicalSproutSticker, ImpactHillsArtwork } from "@/components/illustrations/EcoIllustrations";

/** Dedicated Referrals workspace extracted cleanly out of the old Settings/Me page. */
export default function ReferralsPage() {
  const t = useTranslations("referralsPage");

  return (
    <HouseholdMain>
      {/* Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative z-10 min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-[#147D64] border border-[#C6E7D7] shadow-sm mb-2">
            <Gift className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Community Circular Economy Rewards</span>
          </span>
          <h1 className="font-heading text-h1 font-extrabold text-neutral-900 tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
        </div>
        <div className="relative z-10 flex items-center gap-3">
          <BotanicalSproutSticker className="h-14 w-16" />
          <div className="hidden lg:block w-[220px]">
            <ImpactHillsArtwork className="w-full" />
          </div>
        </div>
      </section>

      <InviteSection />
    </HouseholdMain>
  );
}
