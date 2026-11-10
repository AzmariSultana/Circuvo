"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { InviteSection } from "@/components/household/InviteSection";

/** Dedicated Referrals workspace extracted cleanly out of the old Settings/Me page. */
export default function ReferralsPage() {
  const t = useTranslations("referralsPage");

  return (
    <HouseholdMain>
      {/* Header Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-neutral-900 tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-body-sm sm:text-body text-neutral-600 max-w-2xl">{t("subtitle")}</p>
      </section>

      <InviteSection />
    </HouseholdMain>
  );
}
