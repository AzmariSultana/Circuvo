"use client";

import * as React from "react";
import { Banknote, CreditCard, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorBanner } from "@/components/ErrorBanner";
import { authFetch } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";

interface MakePaymentModalProps {
  pickupId?: string;
  amount: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function MakePaymentModal({ pickupId, amount, onClose, onSuccess }: MakePaymentModalProps) {
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const t = useTranslations("makePaymentModal");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    maximumFractionDigits: 2,
  });

  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = React.useState<"SSLCOMMERZ" | "COD" | null>(null);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isLoading) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLoading, onClose]);

  const handleProceed = async () => {
    if (!selectedMethod) return;
    setIsLoading(true);
    setError(null);

    if (selectedMethod === "SSLCOMMERZ") {
      try {
        const res = await authFetch<{ gatewayUrl?: string }>("/payments/initiate", {
          method: "POST",
          body: JSON.stringify({ pickupId }),
        });

        if (!res?.gatewayUrl) {
          setError(tErrors("PAYMENT_INIT_FAILED"));
          setIsLoading(false);
          return;
        }

        window.location.href = res.gatewayUrl;
      } catch (err: unknown) {
        setError(resolveApiError(err, tErrors, tFields, tErrors("PAYMENT_INIT_FAILED")));
        setIsLoading(false);
      }
    } else if (selectedMethod === "COD") {
      try {
        await authFetch("/payments/cod", {
          method: "POST",
          body: JSON.stringify({ pickupId }),
        });
        onSuccess();
      } catch (err: unknown) {
        setError(resolveApiError(err, tErrors, tFields, t("codFailed")));
        setIsLoading(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("title")}
      onClick={() => !isLoading && onClose()}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-900/60 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <h2 className="font-heading text-h4 font-bold text-neutral-900">{t("title")}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="flex h-12 w-12 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-neutral-100"
            aria-label={t("close")}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 text-center">
            <p className="text-body-sm font-medium text-neutral-600">{t("amountToPay")}</p>
            <p className="mt-1 font-data text-h1 font-bold tabular-nums text-neutral-900">
              ৳{nf.format(amount)}
            </p>
          </div>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setSelectedMethod("SSLCOMMERZ")}
              disabled={isLoading}
              className={cn(
                "flex min-h-[64px] w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left transition-all",
                selectedMethod === "SSLCOMMERZ"
                  ? "border-role-collector-700 bg-role-collector-50 text-role-collector-900"
                  : "border-neutral-200 bg-white text-neutral-800 hover:border-role-collector-500/40 hover:bg-neutral-50",
                isLoading ? "cursor-not-allowed opacity-50" : "cursor-pointer",
              )}
            >
              <CreditCard
                className={cn(
                  "h-6 w-6 shrink-0",
                  selectedMethod === "SSLCOMMERZ" ? "text-role-collector-700" : "text-neutral-500",
                )}
                aria-hidden="true"
              />
              <div className="flex flex-col">
                <span className="text-body font-semibold">{t("payOnline")}</span>
                <span className="mt-1 text-caption text-neutral-600">{t("payOnlineHint")}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedMethod("COD")}
              disabled={isLoading}
              className={cn(
                "flex min-h-[64px] w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left transition-all",
                selectedMethod === "COD"
                  ? "border-role-collector-700 bg-role-collector-50 text-role-collector-900"
                  : "border-neutral-200 bg-white text-neutral-800 hover:border-role-collector-500/40 hover:bg-neutral-50",
                isLoading ? "cursor-not-allowed opacity-50" : "cursor-pointer",
              )}
            >
              <Banknote
                className={cn(
                  "h-6 w-6 shrink-0",
                  selectedMethod === "COD" ? "text-role-collector-700" : "text-neutral-500",
                )}
                aria-hidden="true"
              />
              <div className="flex flex-col">
                <span className="text-body font-semibold">{t("cashOnDelivery")}</span>
                <span className="mt-1 text-caption text-neutral-600">{t("cashOnDeliveryHint")}</span>
              </div>
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-neutral-200 bg-neutral-50/70 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-50"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => void handleProceed()}
            disabled={isLoading || !selectedMethod}
            className="min-h-[48px] rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
          >
            {isLoading ? t("processing") : t("proceed")}
          </button>
        </div>
      </div>
    </div>
  );
}
