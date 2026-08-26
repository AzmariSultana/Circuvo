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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <div className="flex flex-col gap-6">

        {errorMsg && <ErrorBanner>{errorMsg}</ErrorBanner>}

        {isLoading ? (
          <PaymentHistorySkeleton />
        ) : (
          <>
            <PaymentHistoryTable payments={payments} type="made" />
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
