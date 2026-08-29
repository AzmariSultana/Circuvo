"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { listPaymentsHistory, PaymentRecord } from "@/lib/api/payments";
import { PaymentHistoryTable } from "@/components/PaymentHistoryTable";
import { PaymentHistorySkeleton } from "@/components/PaymentHistorySkeleton";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

export default function CollectorPaymentHistoryPage() {
  const t = useTranslations("collectorPaymentHistory");
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);

  const fetchPage = React.useCallback((cursor: string | undefined) => listPaymentsHistory({ cursor }), []);
  const { items: rawPayments, isInitialLoading, isLoading: isLoadingMore, hasMore, loadMore, error } =
    useCursorPagination(fetchPage);
  const isLoading = isInitialLoading;
  const errorMsg = error ? error.message || t("loadError") : null;
  const payments = React.useMemo(
    () => (user ? rawPayments.filter((p: PaymentRecord) => p.payerId === user.id && p.pickupId != null) : []),
    [rawPayments, user],
  );

  if (isAuthLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-6">

        {errorMsg && <ErrorBanner>{errorMsg}</ErrorBanner>}

        {isLoading ? (
          <PaymentHistorySkeleton />
        ) : (
          <>
            <PaymentHistoryTable payments={payments} type="made" variant="collector" />
            {hasMore && (
              <div className="flex justify-center">
                <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
              </div>
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
}
