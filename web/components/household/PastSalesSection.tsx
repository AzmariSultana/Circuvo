"use client";

import { itemKey, useItemLabel } from "@/lib/materials";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ClipboardList, FileText, RotateCcw, Star } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import { cn } from "@/lib/utils";

/** Finished sales as clean structured rows with amount, status badge, receipt & rating actions. */
export function PastSalesSection() {
  const t = useTranslations("pastSales");
  const tSell = useTranslations("sell");
  const itemLabel = useItemLabel((c) => tSell(`items.${c}`));
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    maximumFractionDigits: 0,
  });
  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const fetchPage = React.useCallback(
    (cursor: string | undefined) => listPickups({ cursor }),
    [],
  );
  const {
    items,
    isInitialLoading,
    isLoading,
    hasMore,
    loadMore,
    reload,
    error,
  } = useCursorPagination(fetchPage);
  const [receiptId, setReceiptId] = React.useState<string | null>(null);
  const [rateId, setRateId] = React.useState<string | null>(null);

  const finished = items
    .filter((p) => p.status === "COMPLETED" || p.status === "CANCELLED")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const amount = (p: PickupRequestSummary) =>
    p.items.reduce(
      (s, i) =>
        s + (i.exactWeightKg ?? 0) * (p.bidAmountsPerKg?.[itemKey(i)] ?? 0),
      0,
    );

  if (isInitialLoading) {
    return (
      <div
        role="status"
        aria-label={t("loading")}
        className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2 p-5 animate-pulse">
            <div className="h-4 w-24 rounded bg-neutral-200" />
            <div className="h-5 w-[192px] rounded bg-neutral-200" />
            <div className="h-4 w-[144px] rounded bg-neutral-100" />
          </div>
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm">
        <ErrorBanner>
          {resolveApiError(error, tErrors, tFields, t("loadError"))}
        </ErrorBanner>
        <button
          type="button"
          onClick={() => void reload()}
          className="min-h-[48px] self-start rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {finished.length === 0 && !hasMore ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF7F0] text-[#147D64]">
            <ClipboardList className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="max-w-md text-body-sm text-neutral-600">{t("empty")}</p>
        </div>
      ) : finished.length === 0 ? null : (
        // The first page can hold only ongoing sales; then just the Load more button shows, not an empty box.
        <ul className="flex flex-col divide-y divide-[#E8F2EC] overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          {finished.map((p) => {
            const done = p.status === "COMPLETED";
            const canRepeat =
              done && Boolean(p.collector?.id && p.collector.canRequestAgain);
            return (
              <li
                key={p.id}
                className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-[#F8FCFA] md:flex-row md:items-center md:justify-between md:gap-6"
              >
                {/* what was sold, with the order code and date underneath */}
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F2FAF6]",
                      !done && "opacity-60 grayscale",
                    )}
                  >
                    <MaterialCategorySticker
                      category={p.items[0]?.category ?? "OTHER"}
                      className="h-8 w-9"
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <p
                        className={cn(
                          "truncate text-body !font-semibold",
                          done ? "text-neutral-900" : "text-neutral-600",
                        )}
                      >
                        {p.items.map((i) => itemLabel(i)).join(", ")}
                      </p>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold",
                          done
                            ? "bg-success-50 text-success-700"
                            : "bg-neutral-100 text-neutral-600",
                        )}
                      >
                        {done ? t("done") : t("cancelled")}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-caption text-neutral-500">
                      {t("order", { number: orderNumber(p.id) })} ·{" "}
                      {formatDate(p.updatedAt)}
                    </p>
                  </div>
                </div>

                {/* amount, then the actions */}
                {done && (
                  <div className="flex flex-wrap items-center gap-3 md:shrink-0 md:justify-end">
                    <>
                      <span className="min-w-[72px] text-right font-data text-data-lg font-bold tabular-nums text-neutral-900">
                        ৳{nf.format(amount(p))}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReceiptId(p.id)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:border-primary-300 hover:text-primary-800 transition-colors"
                        >
                          <FileText
                            className="h-4 w-4 text-[#147D64]"
                            aria-hidden="true"
                          />
                          <span>{t("receipt")}</span>
                        </button>
                        {!p.hasRating && (
                          <button
                            type="button"
                            onClick={() => setRateId(p.id)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:border-primary-300 hover:text-primary-800 transition-colors"
                          >
                            <Star
                              className="h-4 w-4 text-warning-500"
                              aria-hidden="true"
                            />
                            <span>{t("rate")}</span>
                          </button>
                        )}
                        {canRepeat && p.collector?.id && (
                          <Link
                            href={`/dashboard/sell?collectorId=${encodeURIComponent(p.collector.id)}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white shadow-sm hover:bg-[#0F6550] transition-colors"
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            <span>{t("callAgain")}</span>
                          </Link>
                        )}
                      </div>
                    </>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <LoadMoreButton
            hasMore={hasMore}
            isLoading={isLoading}
            onClick={loadMore}
          />
        </div>
      )}

      {receiptId && (
        <ReceiptModal
          pickupId={receiptId}
          onClose={() => setReceiptId(null)}
          onRateCollector={() => {
            setRateId(receiptId);
            setReceiptId(null);
          }}
        />
      )}
      {rateId && (
        <CollectorRatingModal
          pickupId={rateId}
          onClose={() => setRateId(null)}
          onSuccess={() => {
            setRateId(null);
            void reload();
          }}
        />
      )}
    </div>
  );
}
