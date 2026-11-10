"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { ActiveSalesSection } from "@/components/household/ActiveSalesSection";
import { PastSalesSection } from "@/components/household/PastSalesSection";
import { cn } from "@/lib/utils";

type Tab = "active" | "past";

/** All of a household's sales in one place: ongoing tracking/offers and completed history. */
export default function MySalesPage() {
  const t = useTranslations("mySales");
  const [tab, setTab] = React.useState<Tab>("active");

  return (
    <HouseholdMain>
      <header className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-h1 font-bold text-neutral-900 tracking-tight leading-tight">
            {t("title")}
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600">{t("subtitle")}</p>
        </div>

        <div
          role="tablist"
          aria-label={t("title")}
          className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1"
        >
          {(["active", "past"] as Tab[]).map((key) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "min-h-[48px] rounded-lg px-5 text-body-sm font-semibold transition-all",
                tab === key
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>
      </header>

      <div role="tabpanel">{tab === "active" ? <ActiveSalesSection /> : <PastSalesSection />}</div>
    </HouseholdMain>
  );
}
