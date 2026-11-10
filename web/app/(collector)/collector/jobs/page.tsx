"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { AvailableJobsBoard } from "@/components/AvailableJobsBoard";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { useRequireRole } from "@/lib/auth/AuthContext";

function JobsPageSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-8 w-48 rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-72 max-w-full rounded bg-neutral-100" />
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="h-[220px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" />
        ))}
      </div>
    </CollectorMain>
  );
}

export default function CollectorJobsPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const t = useTranslations("collectorJobs");

  if (isAuthLoading) {
    return <JobsPageSkeleton label={t("loading")} />;
  }

  if (!user) return null;

  return (
    <CollectorMain>
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-neutral-900 tracking-tight">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
      </section>

      <section className="w-full" aria-label={t("title")}>
        <AvailableJobsBoard />
      </section>
    </CollectorMain>
  );
}
