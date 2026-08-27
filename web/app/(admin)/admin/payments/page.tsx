"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { listPaymentsHistory } from "@/lib/api/payments";
import { PaymentHistoryTable } from "@/components/PaymentHistoryTable";
import { PaymentHistorySkeleton } from "@/components/PaymentHistorySkeleton";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

export default function AdminPaymentHistoryPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], { loginRedirectTo: "/admin/login", forbiddenRedirectTo: "/admin/login" });
  const t = useTranslations("adminPayments");

  const searchParams = useSearchParams();
  const status = searchParams.get("status");

  // Admin sees all payments, no filtering needed based on role ID
  const fetchPage = React.useCallback((cursor: string | undefined) => listPaymentsHistory({ cursor }), []);
  const { items: payments, isInitialLoading, isLoading: isLoadingMore, hasMore, loadMore, error } =
    useCursorPagination(fetchPage, { pollIntervalMs: 30000 });
  const isLoading = isInitialLoading;
  const errorMsg = error ? error.message || t("loadError") : null;

  if (isAuthLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <PaymentHistorySkeleton />
      </PageContainer>
    );
  }

  if (!user || user.role !== "ADMIN") return null;

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader
        title={t("pageTitle")}
        subtitle={t("pageSubtitle")}
      />
      <div className="flex flex-col gap-6">

        {status === "success" && (
          <div className="bg-emerald-50 text-emerald-800 p-4 rounded-xl border border-emerald-200">
            {t("statusBanners.success")}
          </div>
        )}
        {status === "fail" && (
          <div className="bg-red-50 text-red-800 p-4 rounded-xl border border-red-200">
            {t("statusBanners.fail")}
          </div>
        )}
        {status === "cancel" && (
          <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200">
            {t("statusBanners.cancel")}
          </div>
        )}

        {errorMsg && <ErrorBanner>{errorMsg}</ErrorBanner>}

        {isLoading ? (
          <PaymentHistorySkeleton />
        ) : (
          <>
            <PaymentHistoryTable payments={payments} type="received" />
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
