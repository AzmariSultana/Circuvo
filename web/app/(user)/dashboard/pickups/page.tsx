"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Recycle } from "lucide-react";
import { useTranslations } from "next-intl";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { ActiveSalesSection } from "@/components/household/ActiveSalesSection";
import { PastSalesSection } from "@/components/household/PastSalesSection";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

type Tab = "active" | "past";

/** All of a household's sales in one place: ongoing tracking/offers and completed history. */
export default function MySalesPage() {
  const t = useTranslations("mySales");
  const [tab, setTab] = React.useState<Tab>("active");

  return (
    <HouseholdMain>
      <header className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-7 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-[#147D64] border border-[#C6E7D7] shadow-sm mb-2">
            <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </span>
          <h1 className={portalType.pageTitle}>
            {t("title")}
          </h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
        </div>

        <Link
          href="/dashboard/sell"
          className="relative z-10 inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 self-start rounded-full bg-[#147D64] px-6 text-body-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F6550] sm:self-center"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t("newSale")}</span>
        </Link>
      </header>

      <section className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label={t("title")}
          className="inline-flex self-start rounded-full border border-neutral-200 bg-white p-1 shadow-sm"
        >
          {(["active", "past"] as Tab[]).map((key) => (
            <button
              key={key}
              id={`sales-tab-${key}`}
              role="tab"
              type="button"
              aria-selected={tab === key}
              aria-controls="sales-panel"
              onClick={() => setTab(key)}
              className={cn(
                "min-h-[40px] rounded-full px-5 text-body-sm font-semibold transition-colors",
                tab === key ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>

        <div id="sales-panel" role="tabpanel" aria-labelledby={`sales-tab-${tab}`}>
          {tab === "active" ? <ActiveSalesSection /> : <PastSalesSection />}
        </div>
      </section>
    </HouseholdMain>
  );
}
