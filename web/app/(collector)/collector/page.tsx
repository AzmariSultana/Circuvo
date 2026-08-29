"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCollectorProfile } from "@/lib/collector/CollectorProfileContext";
import { ActiveJobTracker } from "@/components/ActiveJobTracker";
import { CollectorStatsChart } from "@/components/CollectorStatsChart";
import { CollectorCircularContribution } from "@/components/CollectorCircularContribution";
import { CollectorTopMetrics } from "@/components/CollectorTopMetrics";
import { CollectorRecentFeedback } from "@/components/CollectorRecentFeedback";
import { listAssignedPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { useTranslations } from "next-intl";

export default function CollectorDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const t = useTranslations("collectorDashboard");
  const { profile } = useCollectorProfile();

  if (isAuthLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  const firstName = profile?.fullName?.trim().split(" ")[0] || t("defaultName");
  const hour = new Date().getHours();
  let greeting = t("greeting.evening");
  if (hour >= 5 && hour < 12) {
    greeting = t("greeting.morning");
  } else if (hour >= 12 && hour < 17) {
    greeting = t("greeting.afternoon");
  }

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {greeting}, {firstName}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("greeting.subtitle")}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 w-full">
        {/* Top Row: Key Metrics + Circular Contribution */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full">
          <CollectorTopMetrics
            averageRating={profile?.collectorProfile?.averageRating ?? null}
            totalRatings={profile?.collectorProfile?.totalRatings ?? 0}
          />
          <CollectorCircularContribution />
        </div>

        {/* Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
          <CollectorStatsChart />
        </div>

        {/* Recent Household Feedback */}
        <CollectorRecentFeedback />
      </div>
    </PageContainer>
  );
}
