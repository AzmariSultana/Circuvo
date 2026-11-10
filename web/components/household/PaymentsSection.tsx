"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Banknote, Globe, ReceiptText, Wallet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { orderNumber } from "@/lib/orderNumber";
import {
  confirmCashPayment,
  isAwaitingCashConfirmation,
  listPaymentsHistory,
  rejectCashPayment,
  type PaymentRecord,
} from "@/lib/api/payments";
import { cn } from "@/lib/utils";

interface PaymentsSectionProps {
  onPaymentUpdated?: () => void;
}

const STATE_BADGE_STYLES: Record<"received" | "awaiting" | "pending" | "failed", string> = {
  received: "border-success-500/30 bg-success-50 text-success-700",
  awaiting: "border-warning-500/40 bg-warning-50 text-warning-700",
  pending: "border-info-500/30 bg-info-50 text-info-700",
  failed: "border-error-500/30 bg-error-50 text-error-700",
};

/** Money the household received, one clear row per sale. Cash claims ask for confirmation first. */
export function PaymentsSection({ onPaymentUpdated }: PaymentsSectionProps = {}) {
  const t = useTranslations("moneyList");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));
  const { user } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const status = useSearchParams().get("status");

  const fetchPage = React.useCallback((cursor: string | undefined) => listPaymentsHistory({ cursor }), []);
  const { items, isInitialLoading, isLoading, hasMore, loadMore, error, reload } = useCursorPagination(fetchPage);
  const payments = user ? items.filter((p: PaymentRecord) => p.customerId === user.id) : [];
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [receiptId, setReceiptId] = React.useState<string | null>(null);

  const answer = async (pickupId: string, received: boolean) => {
    setBusyId(pickupId);
    setActionError(null);
    try {
      await (received ? confirmCashPayment(pickupId) : rejectCashPayment(pickupId));
      reload();
      onPaymentUpdated?.();
    } catch (err) {
      setActionError(resolveApiError(err, tErrors, tFields, t("actionFailed")));
    } finally {
      setBusyId(null);
    }
  };

  const banner =
    status === "success"
      ? ["border-success-500/30 bg-success-50 text-success-700", t("onlineSuccess")]
      : status === "fail" || status === "error"
        ? ["border-error-500/30 bg-error-50 text-error-700", t("onlineFailed")]
        : status === "cancel"
          ? ["border-warning-500/30 bg-warning-50 text-warning-700", t("onlineCancelled")]
          : null;

  if (!user) return null;
  if (isInitialLoading) {
    return (
      <div
        role="status"
        aria-label={t("loading")}
        className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-start justify-between gap-3 p-5 animate-pulse">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="h-4 w-[144px] rounded bg-neutral-200" />
              <div className="h-4 w-[192px] rounded bg-neutral-100" />
              <div className="h-10 w-[112px] rounded-xl bg-neutral-100 mt-1" />
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="h-6 w-20 rounded bg-neutral-200" />
              <div className="h-5 w-16 rounded-full bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {banner && (
        <p className={cn("rounded-2xl border p-4 text-body-sm font-medium", banner[0])}>
          {banner[1]}
        </p>
      )}

      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm">
          <ErrorBanner>{resolveApiError(error, tErrors, tFields, t("loadError"))}</ErrorBanner>
          <button
            type="button"
            onClick={() => void reload()}
            className="min-h-[48px] self-start rounded-xl border-2 border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

      {payments.length === 0 && !hasMore && !error ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
            <Wallet className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-body-sm text-neutral-600 max-w-sm">{t("empty")}</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {payments.map((p) => {
            const awaiting = isAwaitingCashConfirmation(p);
            const online =
              p.paymentMethod === "SSLCOMMERZ" ||
              p.paymentMethod === "CARD" ||
              p.paymentMethod === "MOBILE_BANKING";
            const state = awaiting
              ? "awaiting"
              : p.status === "COMPLETED"
                ? "received"
                : p.status === "PENDING"
                  ? "pending"
                  : "failed";

            return (
              <li key={p.id} className="flex flex-col gap-3 p-5 transition-colors hover:bg-neutral-50/70">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.pickupId && (
                        <span className="inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 font-data text-caption font-semibold text-neutral-700">
                          {orderNumber(p.pickupId)}
                        </span>
                      )}
                      <span className="text-body-sm text-neutral-500">{date(p.updatedAt)}</span>
                    </div>
                    <p className="mt-2 truncate font-heading text-body font-semibold text-neutral-900">
                      {t("from", { name: p.payer.fullName })}
                    </p>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-1 text-caption font-medium text-neutral-700">
                      {online ? (
                        <Globe className="h-3 w-3 text-info-700" aria-hidden="true" />
                      ) : (
                        <Banknote className="h-3 w-3 text-primary-700" aria-hidden="true" />
                      )}
                      <span>{online ? t("online") : t("cash")}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0 text-right">
                    <p className="font-data text-data-lg font-bold tabular-nums text-neutral-900">
                      ৳{nf.format(p.amount)}
                    </p>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                        STATE_BADGE_STYLES[state],
                      )}
                    >
                      {t(`state.${state}`)}
                    </span>
                  </div>
                </div>

                {awaiting && p.pickupId && (
                  <div className="flex flex-col gap-3 rounded-xl border border-warning-500/30 bg-warning-50 p-4">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-5 w-5 text-warning-700 shrink-0 mt-1" aria-hidden="true" />
                      <p className="text-body-sm font-semibold text-neutral-900">
                        {t("cashQuestion", { amount: `৳${nf.format(p.amount)}` })}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busyId === p.pickupId}
                        onClick={() => void answer(p.pickupId!, true)}
                        className="min-h-[48px] rounded-xl bg-primary-700 px-4 text-body-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-60 transition-colors"
                      >
                        {t("yesGot")}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.pickupId}
                        onClick={() => void answer(p.pickupId!, false)}
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60 transition-colors"
                      >
                        {t("noDidnt")}
                      </button>
                    </div>
                  </div>
                )}

                {state === "received" && p.pickupId && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setReceiptId(p.pickupId)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-primary-200 bg-primary-50/60 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-100 transition-colors"
                    >
                      <ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("receipt")}</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center pt-1">
          <LoadMoreButton hasMore={hasMore} isLoading={isLoading} onClick={loadMore} />
        </div>
      )}

      {receiptId && <ReceiptModal pickupId={receiptId} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
