"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banknote, Building2, MessageSquare, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { cn } from "@/lib/utils";
import { MarketPricesTab } from "./_components/MarketPricesTab";
import { CategoriesTab } from "./_components/CategoriesTab";
import { GovernmentTab } from "./_components/GovernmentTab";
import { FeedbackTab } from "./_components/FeedbackTab";

type SettingsTab = "prices" | "categories" | "government" | "feedback";

function parseTab(value: string | null): SettingsTab {
  if (value === "government" || value === "feedback" || value === "categories") return value;
  return "prices";
}

function AdminSettingsContent() {
  const { user, isLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminSettings");
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = parseTab(searchParams.get("tab"));

  if (isLoading || !user || user.role !== "ADMIN") {
    return null;
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof Banknote }[] = [
    { id: "prices", label: t("tabs.marketPrices"), icon: Banknote },
    { id: "categories", label: t("tabs.categories"), icon: Layers },
    { id: "government", label: t("tabs.government"), icon: Building2 },
    { id: "feedback", label: t("tabs.feedback"), icon: MessageSquare },
  ];

  const handleSelectTab = (tab: SettingsTab) => {
    router.replace(tab === "prices" ? "/admin/settings" : `/admin/settings?tab=${tab}`, { scroll: false });
  };

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl space-y-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{t("title")}</h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
        </div>
        <div
          role="tablist"
          aria-label={t("title")}
          className="relative z-10 mt-4 flex w-fit max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const IconComponent = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  isActive ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
                )}
              >
                <IconComponent className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div role="tabpanel">
        {activeTab === "prices" && <MarketPricesTab />}
        {activeTab === "categories" && <CategoriesTab />}
        {activeTab === "government" && <GovernmentTab />}
        {activeTab === "feedback" && <FeedbackTab />}
      </div>
    </PageContainer>
  );
}

export default function AdminSettingsPage() {
  const t = useTranslations("adminSettings");
  return (
    <React.Suspense
      fallback={
        <PageContainer className="py-8 max-w-6xl">
          <div className="p-8 text-body-sm text-neutral-600">{t("loading")}</div>
        </PageContainer>
      }
    >
      <AdminSettingsContent />
    </React.Suspense>
  );
}
