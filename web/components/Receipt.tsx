"use client";

import { itemKey, useItemLabel } from "@/lib/materials";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock, Leaf, Printer, Sparkles, Star } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { authFetch, AuthApiError } from "@/lib/api/auth";
import { getPickupDetail, getPickupTracking, type PickupRequestDetail, type PickupTracking } from "@/lib/api/pickups";
import { cn } from "@/lib/utils";
import { orderNumber } from "@/lib/orderNumber";

interface PaymentReceipt {
  amount: number;
  paymentMethod: string;
  transactionId: string | null;
  updatedAt: string;
  customer: { fullName: string };
  payer: { fullName: string };
}

/**
 * The one receipt, shown the same way to the household and the collector (in
 * a pop-up or as a printable page): what was sold, kg × rate, the total, how it
 * was paid, and points earned.
 */
export function ReceiptContent({ pickupId, onRateCollector }: { pickupId: string; onRateCollector?: () => void }) {
  const t = useTranslations("receiptV2");
  const tCommon = useTranslations("common");
  const tSell = useTranslations("sell");
  const itemLabel = useItemLabel((c) => tSell(`items.${c}`));
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  const taka = (n: number) => `৳${nf.format(Math.round(n * 100) / 100)}`;
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const [loaded, setLoaded] = React.useState<{
    forId: string;
    detail: PickupRequestDetail;
    tracking: PickupTracking;
    payment: PaymentReceipt | null;
  } | null>(null);
  const [failedForId, setFailedForId] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getPickupDetail(pickupId),
      getPickupTracking(pickupId),
      // 404 simply means "not paid yet".
      authFetch<PaymentReceipt>(`/payments/receipt/${encodeURIComponent(pickupId)}`).catch((err) => {
        if (err instanceof AuthApiError && err.status === 404) return null;
        throw err;
      }),
    ])
      .then(([d, tr, payment]) => {
        if (!active) return;
        setFailedForId(null);
        setLoaded({ forId: pickupId, detail: d.pickup, tracking: tr, payment });
      })
      .catch(() => {
        if (!active) return;
        setFailedForId(pickupId);
      });
    return () => {
      active = false;
    };
  }, [pickupId, retryKey]);

  const data = loaded?.forId === pickupId ? loaded : null;
  const failed = failedForId === pickupId && !data;

  if (failed) {
    return (
      <div className="flex flex-col gap-3 bg-white p-6">
        <ErrorBanner>{t("loadError")}</ErrorBanner>
        <button
          type="button"
          onClick={() => {
            setFailedForId(null);
            setRetryKey((k) => k + 1);
          }}
          className="min-h-[48px] self-start rounded-xl border-2 border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50"
        >
          {tCommon("retry")}
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div
        role="status"
        aria-label={t("loading")}
        className="flex flex-col gap-4 bg-white p-6 animate-pulse"
      >
        <div className="h-7 w-36 rounded-lg bg-neutral-200" />
        <div className="h-4 w-48 rounded bg-neutral-100" />
        <div className="h-28 w-full rounded-2xl bg-neutral-100" />
        <div className="h-14 w-full rounded-xl bg-neutral-200" />
      </div>
    );
  }

  const { detail, tracking, payment } = data;
  const rates = detail.bidAmountsPerKg ?? {};
  const lines = detail.items.map((i) => ({
    id: i.id,
    category: i.category,
    name: i.grade ? `${itemLabel(i)} · ${t("grade", { grade: i.grade })}` : itemLabel(i),
    kg: i.exactWeightKg ?? 0,
    rate: rates[itemKey(i)] ?? 0,
  }));
  const total = lines.reduce((s, l) => s + l.kg * l.rate, 0);
  const method = payment ? (payment.paymentMethod === "SSLCOMMERZ" ? t("online") : t("cash")) : null;

  return (
    <div className="flex flex-col bg-white text-neutral-900">
      {/* Mint-to-Emerald Receipt Header */}
      <header className="flex items-start justify-between gap-4 border-b border-[#CBEAD9] bg-gradient-to-br from-[#EFF9F4] via-[#F5FBF8] to-[#DCF2E7] px-5 py-5 pr-16 print:pr-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#147D64] border border-[#CBEAD9] shadow-xs mb-1.5">
            <Leaf className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
            <span>{t("verifiedReceipt")}</span>
          </span>
          <p className="font-heading text-h3 font-extrabold text-neutral-900 leading-tight">{t("title")}</p>
        </div>
        <div className="text-right text-body-sm shrink-0">
          <p className="inline-block rounded-lg bg-white px-2.5 py-0.5 font-data font-bold text-[#147D64] border border-[#CBEAD9]">
            {orderNumber(detail.id)}
          </p>
          <p className="mt-1 text-caption font-medium text-neutral-600">
            {date(payment?.updatedAt ?? detail.updatedAt)}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Parties Card */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-[#DFECE5] bg-[#F7FCF9] p-4 text-body-sm">
          <div>
            <dt className="text-caption font-semibold uppercase tracking-wider text-neutral-500">{t("household")}</dt>
            <dd className="mt-0.5 font-heading font-bold text-neutral-900">
              {payment?.customer.fullName ?? detail.requester?.fullName ?? "-"}
            </dd>
          </div>
          <div>
            <dt className="text-caption font-semibold uppercase tracking-wider text-neutral-500">{t("collector")}</dt>
            <dd className="mt-0.5 font-heading font-bold text-neutral-900">
              {tracking.collector?.fullName ?? payment?.payer.fullName ?? detail.collector?.fullName ?? "-"}
            </dd>
          </div>
        </dl>

        {/* Verified Line Items Table with MaterialCategorySticker */}
        <div className="overflow-hidden rounded-2xl border border-[#DFECE5]">
          <table className="w-full border-collapse text-body-sm">
            <thead>
              <tr className="border-b border-[#DFECE5] bg-[#F2FAF6] text-left text-caption font-bold uppercase tracking-wider text-neutral-600">
                <th className="px-4 py-2.5">{t("item")}</th>
                <th className="px-4 py-2.5 text-right">{t("weightRate")}</th>
                <th className="px-4 py-2.5 text-right">{t("amount")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {lines.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <MaterialCategorySticker category={l.category} className="h-7 w-8 shrink-0" />
                      <span className="font-semibold text-neutral-900">{l.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-data text-neutral-700 tabular-nums">
                    {t("kgAt", { kg: l.kg, rate: taka(l.rate) })}
                  </td>
                  <td className="px-4 py-3 text-right font-data font-bold text-neutral-900 tabular-nums">
                    {taka(l.kg * l.rate)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#CBEAD9] bg-[#F7FCF9]">
                <td colSpan={2} className="px-4 py-3.5 font-heading text-body font-bold text-neutral-900">
                  {t("total")}
                </td>
                <td className="px-4 py-3.5 text-right font-data text-[22px] font-extrabold text-[#0F6E52] tabular-nums">
                  {taka(total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Payment Verification Seal */}
        <div
          className={cn(
            "flex flex-col gap-1.5 rounded-2xl border p-4",
            payment
              ? "border-[#CBEAD9] bg-[#EAF8F2] text-[#0F6E52]"
              : "border-warning-500/40 bg-warning-50 text-warning-800",
          )}
        >
          <div className="flex items-center gap-2 text-body font-bold">
            {payment ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Clock className="h-5 w-5 shrink-0 text-warning-700" aria-hidden="true" />
            )}
            <span>{payment ? t("paid", { method: method ?? "" }) : t("due")}</span>
          </div>
          {payment?.transactionId && (
            <span className="break-all font-data text-caption font-medium text-neutral-700">
              {t("txn", { id: payment.transactionId })}
            </span>
          )}
        </div>

        {/* Green Points Earned Badge */}
        {(detail.pointsEarned ?? 0) > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#CBEAD9] bg-gradient-to-r from-[#EFF9F4] to-[#FFFFFF] px-4 py-3">
            <span className="inline-flex items-center gap-2 text-body-sm font-bold text-[#147D64]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>{t("points", { points: detail.pointsEarned ?? 0 })}</span>
            </span>
            <span className="rounded-full bg-[#147D64] px-2.5 py-0.5 font-data text-caption font-bold text-white">
              +{nf.format(detail.pointsEarned ?? 0)} {t("pts")}
            </span>
          </div>
        )}

        {/* Rating & Print Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 print:hidden">
          {detail.rating ? (
            <p className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-body-sm font-semibold text-neutral-800">
              <span>{t("rated")}</span>
              {Array.from({ length: detail.rating.score }).map((_, i) => (
                <Icon key={i} icon={Star} size="sm" className="fill-warning-500 text-warning-500" aria-hidden />
              ))}
            </p>
          ) : onRateCollector ? (
            <button
              type="button"
              onClick={onRateCollector}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary-700 px-4 text-body-sm font-semibold text-white hover:bg-primary-800 transition-colors"
            >
              <Star className="h-4 w-4" aria-hidden="true" />
              <span>{t("rate")}</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => typeof window !== "undefined" && window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
          >
            <Printer className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span>{t("printReceipt")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
