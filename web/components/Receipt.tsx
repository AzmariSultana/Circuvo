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
      {/* Header: what this is, the order code and the date */}
      <header className="border-b border-neutral-100 px-5 py-5 pr-16 print:pr-5 sm:px-6">
        <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-[#147D64]">
          <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("verifiedReceipt")}</span>
        </p>
        <h2 className="mt-1 font-heading text-h3 font-bold leading-tight text-neutral-900">{t("title")}</h2>
        <p className="mt-1 text-caption text-neutral-500">
          <span className="font-data font-semibold text-neutral-700">{orderNumber(detail.id)}</span>
          {" · "}
          {date(payment?.updatedAt ?? detail.updatedAt)}
        </p>
      </header>

      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        {/* Who sold and who bought */}
        <dl className="grid grid-cols-2 gap-4 text-body-sm">
          <div>
            <dt className="text-caption text-neutral-500">{t("household")}</dt>
            <dd className="mt-0.5 font-semibold text-neutral-900">
              {payment?.customer.fullName ?? detail.requester?.fullName ?? "-"}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-neutral-500">{t("collector")}</dt>
            <dd className="mt-0.5 font-semibold text-neutral-900">
              {tracking.collector?.fullName ?? payment?.payer.fullName ?? detail.collector?.fullName ?? "-"}
            </dd>
          </div>
        </dl>

        {/* Items, weights and the total */}
        <table className="w-full border-collapse text-body-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-caption text-neutral-500">
              <th className="pb-2 font-medium">{t("item")}</th>
              <th className="pb-2 text-right font-medium">{t("weightRate")}</th>
              <th className="pb-2 text-right font-medium">{t("amount")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <MaterialCategorySticker category={l.category} className="h-6 w-7 shrink-0" />
                    <span className="font-medium text-neutral-900">{l.name}</span>
                  </div>
                </td>
                <td className="whitespace-nowrap py-3 text-right tabular-nums text-neutral-600">
                  {t("kgAt", { kg: l.kg, rate: taka(l.rate) })}
                </td>
                <td className="whitespace-nowrap py-3 pl-3 text-right font-semibold tabular-nums text-neutral-900">
                  {taka(l.kg * l.rate)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-neutral-300">
              <td colSpan={2} className="pt-3 text-body font-semibold text-neutral-900">
                {t("total")}
              </td>
              <td className="pt-3 text-right font-data text-[22px] font-bold tabular-nums text-[#147D64]">{taka(total)}</td>
            </tr>
          </tfoot>
        </table>

        {/* Payment and points: plain lines */}
        <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4 text-body-sm">
          <p className={cn("flex items-center gap-2 font-semibold", payment ? "text-[#147D64]" : "text-warning-700")}>
            {payment ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{payment ? t("paid", { method: method ?? "" }) : t("due")}</span>
          </p>
          {payment?.transactionId && (
            <p className="break-all pl-6 font-data text-caption text-neutral-500">{t("txn", { id: payment.transactionId })}</p>
          )}
          {(detail.pointsEarned ?? 0) > 0 && (
            <p className="flex items-center gap-2 text-neutral-700">
              <Sparkles className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
              <span>{t("points", { points: detail.pointsEarned ?? 0 })}</span>
            </p>
          )}
        </div>

        {/* Rating and print */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4 print:hidden">
          {detail.rating ? (
            <p className="inline-flex items-center gap-1.5 text-body-sm text-neutral-700">
              <span>{t("rated")}</span>
              {Array.from({ length: detail.rating.score }).map((_, i) => (
                <Icon key={i} icon={Star} size="sm" className="fill-warning-500 text-warning-500" aria-hidden />
              ))}
            </p>
          ) : onRateCollector ? (
            <button
              type="button"
              onClick={onRateCollector}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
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
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
          >
            <Printer className="h-4 w-4 text-neutral-500" aria-hidden="true" />
            <span>{t("printReceipt")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
