"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ActiveSalesSection } from "@/components/household/ActiveSalesSection";
import { PastSalesSection } from "@/components/household/PastSalesSection";
import { cn } from "@/lib/utils";

type Tab = "active" | "past";

/** All of a household's sales in one place: what's happening now, and what's done. */
export default function MySalesPage() {
  const t = useTranslations("mySales");
  const [tab, setTab] = React.useState<Tab>("active");

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold text-neutral-900">{t("title")}</h1>
        <Link
          href="/dashboard/sell"
          className="flex min-h-[48px] items-center gap-1.5 rounded-lg bg-primary-700 px-4 text-[16px] font-semibold text-white hover:bg-primary-800"
        >
          <Icon icon={Plus} size="sm" aria-hidden />
          {t("newSale")}
        </Link>
      </header>

      <div role="tablist" aria-label={t("title")} className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
        {(["active", "past"] as Tab[]).map((key) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "min-h-[48px] rounded-lg text-[17px] font-semibold",
              tab === key ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            {t(`tabs.${key}`)}
          </button>
        ))}
      </div>

      <div role="tabpanel">{tab === "active" ? <ActiveSalesSection /> : <PastSalesSection />}</div>
    </main>
  );
}
