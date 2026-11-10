"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { PaymentsSection } from "@/components/household/PaymentsSection";
import { RewardsSection } from "@/components/household/RewardsSection";

/** Money in one place: payments from collectors, then points & rewards. */
export default function MoneyPage() {
  const t = useTranslations("moneyPage");

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-8 px-4 pb-28 pt-6">
      <h1 className="text-[26px] font-bold text-neutral-900">{t("title")}</h1>

      <section aria-labelledby="money-payments" className="flex flex-col gap-3">
        <h2 id="money-payments" className="text-[20px] font-semibold text-neutral-900">{t("payments")}</h2>
        {/* PaymentsSection reads ?status= from the payment gateway's return URL. */}
        <React.Suspense fallback={null}>
          <PaymentsSection />
        </React.Suspense>
      </section>

      <section id="rewards" aria-labelledby="money-rewards" className="flex flex-col gap-3">
        <h2 id="money-rewards" className="text-[20px] font-semibold text-neutral-900">{t("rewards")}</h2>
        <RewardsSection />
      </section>
    </main>
  );
}
