"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Recycle } from "lucide-react";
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
      <header className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-7 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-[#147D64] border border-[#C6E7D7] shadow-sm mb-2">
            <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Doorstep Collection & Offer Tracking</span>
          </span>
          <h1 className="font-heading text-h1 font-extrabold text-neutral-900 tracking-tight leading-tight">
            {t("title")}
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600">{t("subtitle")}</p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label={t("title")}
            className="grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-[#C6E7D7] bg-white/90 p-1 shadow-sm"
          >
            {(["active", "past"] as Tab[]).map((key) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  "min-h-[44px] rounded-xl px-5 text-body-sm font-bold transition-all",
                  tab === key
                    ? "bg-[#147D64] text-white shadow-sm"
                    : "text-neutral-600 hover:text-neutral-900",
                )}
              >
                {t(`tabs.${key}`)}
              </button>
            ))}
          </div>
          <Link
            href="/dashboard/sell"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0F6E52] px-4 text-body-sm font-bold text-white shadow-sm hover:bg-[#0B5640] transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Sell Scrap</span>
          </Link>
        </div>
      </header>

      <div role="tabpanel">{tab === "active" ? <ActiveSalesSection /> : <PastSalesSection />}</div>
    </HouseholdMain>
  );
}
