"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { RoutePlannerView } from "@/components/RoutePlannerView";
import { useRequireRole } from "@/lib/auth/AuthContext";

function RoutePageSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-8 w-56 rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-80 max-w-full rounded bg-neutral-100" />
        </div>
        <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" />
      </div>
    </CollectorMain>
  );
}

export default function CollectorRoutePage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const t = useTranslations("collectorRoute");

  if (isAuthLoading) {
    return <RoutePageSkeleton label={t("loading")} />;
  }

  if (!user) return null;

  return (
    <CollectorMain>
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-neutral-900 tracking-tight">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
      </section>

      <section className="flex w-full flex-col gap-4" aria-label={t("title")}>
        <RoutePlannerView />
      </section>
    </CollectorMain>
  );
}
