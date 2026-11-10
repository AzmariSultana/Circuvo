"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";

/** Finished sales as plain rows: what, when, how much, and the receipt. */
export function PastSalesSection() {
  const t = useTranslations("pastSales");
  const tSell = useTranslations("sell");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 0 });
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(iso));

  const fetchPage = React.useCallback((cursor: string | undefined) => listPickups({ cursor }), []);
  const { items, isInitialLoading, isLoading, hasMore, loadMore, reload, error } = useCursorPagination(fetchPage);
  const [receiptId, setReceiptId] = React.useState<string | null>(null);
  const [rateId, setRateId] = React.useState<string | null>(null);

  const finished = items
    .filter((p) => p.status === "COMPLETED" || p.status === "CANCELLED")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const amount = (p: PickupRequestSummary) =>
    p.items.reduce((s, i) => s + (i.exactWeightKg ?? 0) * (p.bidAmountsPerKg?.[i.category] ?? 0), 0);

  if (isInitialLoading) return <p className="p-8 text-center text-[16px] text-neutral-600">{t("loading")}</p>;
  if (error) return <ErrorBanner>{t("loadError")}</ErrorBanner>;

  return (
    <div className="flex flex-col gap-3">
      {finished.length === 0 && !hasMore ? (
        <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-[16px] text-neutral-700">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {finished.map((p) => {
            const done = p.status === "COMPLETED";
            return (
              <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[17px] font-semibold text-neutral-900">{p.items.map((i) => tSell(`items.${i.category}`)).join(", ")}</p>
                  <p className="text-[15px] text-neutral-700">
                    {date(p.updatedAt)} ·{" "}
                    <span className={done ? "font-semibold text-primary-800" : "text-neutral-600"}>{done ? t("done") : t("cancelled")}</span>
                  </p>
                </div>
                {done && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-2 text-[20px] font-bold text-neutral-900 tabular-nums">৳{nf.format(amount(p))}</span>
                    <button type="button" onClick={() => setReceiptId(p.id)} className="min-h-[48px] rounded-lg border-2 border-primary-600 px-4 text-[16px] font-semibold text-primary-800">
                      {t("receipt")}
                    </button>
                    {!p.hasRating && (
                      <button type="button" onClick={() => setRateId(p.id)} className="min-h-[48px] rounded-lg border-2 border-neutral-300 px-4 text-[16px] font-semibold text-neutral-800">
                        {t("rate")}
                      </button>
                    )}
                  </div>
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
