"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { orderNumber } from "@/lib/orderNumber";
import {
  confirmCashPayment,
  isAwaitingCashConfirmation,
  listPaymentsHistory,
  rejectCashPayment,
  type PaymentRecord,
} from "@/lib/api/payments";

/** Money the household received, one plain row per sale. Cash claims ask "did you get it?" first. */
export function PaymentsSection() {
  const t = useTranslations("moneyList");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(iso));
  const { user } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const status = useSearchParams().get("status");

  const fetchPage = React.useCallback((cursor: string | undefined) => listPaymentsHistory({ cursor }), []);
  const { items, isInitialLoading, isLoading, hasMore, loadMore, error, reload } = useCursorPagination(fetchPage);
  const payments = user ? items.filter((p: PaymentRecord) => p.customerId === user.id) : [];
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState(false);
  const [receiptId, setReceiptId] = React.useState<string | null>(null);

  const answer = async (pickupId: string, received: boolean) => {
    setBusyId(pickupId);
    setActionError(false);
    try {
      await (received ? confirmCashPayment(pickupId) : rejectCashPayment(pickupId));
      reload();
    } catch {
      setActionError(true);
    } finally {
      setBusyId(null);
    }
  };

  const banner = status === "success" ? ["bg-primary-50 text-primary-900", t("onlineSuccess")] : status === "fail" || status === "error" ? ["bg-error-50 text-error-800", t("onlineFailed")] : status === "cancel" ? ["bg-warning-50 text-warning-800", t("onlineCancelled")] : null;

  if (!user) return null;
  if (isInitialLoading) return <p className="p-8 text-center text-[16px] text-neutral-600">{t("loading")}</p>;

  return (
    <div className="flex flex-col gap-3">
      {banner && <p className={`rounded-xl p-4 text-[16px] ${banner[0]}`}>{banner[1]}</p>}
      {error && <ErrorBanner>{t("loadError")}</ErrorBanner>}
      {actionError && <ErrorBanner>{t("actionFailed")}</ErrorBanner>}

      {payments.length === 0 && !hasMore ? (
        <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-[16px] text-neutral-700">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {payments.map((p) => {
            const awaiting = isAwaitingCashConfirmation(p);
            const online = p.paymentMethod === "SSLCOMMERZ" || p.paymentMethod === "CARD" || p.paymentMethod === "MOBILE_BANKING";
            const state = awaiting ? "awaiting" : p.status === "COMPLETED" ? "received" : p.status === "PENDING" ? "pending" : "failed";
            return (
              <li key={p.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] text-neutral-700">
                      {date(p.updatedAt)} · {p.pickupId ? orderNumber(p.pickupId) : ""}
                    </p>
                    <p className="text-[15px] text-neutral-700">
                      {t("from", { name: p.payer.fullName })} · {online ? t("online") : t("cash")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[20px] font-bold tabular-nums text-neutral-900">৳{nf.format(p.amount)}</p>
                    <p className={state === "received" ? "text-[15px] font-semibold text-primary-800" : state === "failed" ? "text-[15px] text-error-700" : "text-[15px] font-semibold text-warning-800"}>
                      {t(`state.${state}`)}
                    </p>
                  </div>
                </div>

                {awaiting && p.pickupId && (
                  <div className="flex flex-col gap-2 rounded-lg bg-warning-50 p-3">
                    <p className="text-[16px] text-neutral-900">{t("cashQuestion", { amount: `৳${nf.format(p.amount)}` })}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" disabled={busyId === p.pickupId} onClick={() => void answer(p.pickupId!, true)} className="min-h-[52px] rounded-lg bg-primary-700 text-[17px] font-semibold text-white disabled:opacity-60">
                        {t("yesGot")}
                      </button>
                      <button type="button" disabled={busyId === p.pickupId} onClick={() => void answer(p.pickupId!, false)} className="min-h-[52px] rounded-lg border-2 border-neutral-300 bg-white text-[17px] font-semibold text-neutral-800 disabled:opacity-60">
                        {t("noDidnt")}
                      </button>
                    </div>
                  </div>
                )}

                {state === "received" && p.pickupId && (
                  <button type="button" onClick={() => setReceiptId(p.pickupId)} className="min-h-[48px] self-start rounded-lg border-2 border-primary-600 px-4 text-[16px] font-semibold text-primary-800">
                    {t("receipt")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hasMore && (
        <div className="flex justify-center">
          <LoadMoreButton hasMore={hasMore} isLoading={isLoading} onClick={loadMore} />
        </div>
      )}
      {receiptId && <ReceiptModal pickupId={receiptId} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
