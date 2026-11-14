"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CircleDollarSign, MessageSquare, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { RecyclingHeroArtwork } from "@/components/illustrations/EcoIllustrations";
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

  const tabs: { id: SettingsTab; label: string; icon: typeof CircleDollarSign }[] = [
    { id: "prices", label: t("tabs.marketPrices"), icon: CircleDollarSign },
    { id: "categories", label: t("tabs.categories"), icon: Layers },
    { id: "government", label: t("tabs.government"), icon: Building2 },
    { id: "feedback", label: t("tabs.feedback"), icon: MessageSquare },
  ];

  const handleSelectTab = (tab: SettingsTab) => {
    router.replace(tab === "prices" ? "/admin/settings" : `/admin/settings?tab=${tab}`, { scroll: false });
  };

  return (
    <PageContainer className="py-6 lg:py-8 max-w-6xl space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-col gap-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between relative z-10">
          <div className="max-w-xl">
            <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />
          </div>
          <div className="hidden lg:block w-[220px] shrink-0 -my-3 pointer-events-none select-none">
            <RecyclingHeroArtwork className="w-full h-auto" />
          </div>
        </div>

        <div
          role="tablist"
          aria-label={t("title")}
          className="flex flex-wrap items-center gap-2 border-t border-[#D4ECE0]/80 pt-4 relative z-10"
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
                  "inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                  isActive
                    ? "border-role-admin-700 bg-role-admin-700 text-white shadow-sm"
                    : "border-[#D4ECE0] bg-white text-neutral-800 hover:bg-[#F2FAF6]",
                )}
              >
                <IconComponent className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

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
