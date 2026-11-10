"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CircleDollarSign, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { MarketPricesTab } from "./_components/MarketPricesTab";
import { GovernmentTab } from "./_components/GovernmentTab";
import { FeedbackTab } from "./_components/FeedbackTab";

type SettingsTab = "prices" | "government" | "feedback";

function parseTab(value: string | null): SettingsTab {
  if (value === "government" || value === "feedback") return value;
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
    { id: "government", label: t("tabs.government"), icon: Building2 },
    { id: "feedback", label: t("tabs.feedback"), icon: MessageSquare },
  ];

  const handleSelectTab = (tab: SettingsTab) => {
    router.replace(tab === "prices" ? "/admin/settings" : `/admin/settings?tab=${tab}`, { scroll: false });
  };

  return (
    <PageContainer className="py-6 lg:py-8 max-w-6xl space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />

      <div
        role="tablist"
        aria-label={t("title")}
        className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-4"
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
                "inline-flex min-h-[48px] items-center gap-2 rounded-lg border px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
                isActive
                  ? "border-role-admin-700 bg-role-admin-700 text-white"
                  : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
              )}
            >
              <IconComponent className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {activeTab === "prices" && <MarketPricesTab />}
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
