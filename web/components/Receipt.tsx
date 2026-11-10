"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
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
 * was paid, and points earned. Styled like a shop's খাতার পাতা.
 */
export function ReceiptContent({ pickupId, onRateCollector }: { pickupId: string; onRateCollector?: () => void }) {
  const t = useTranslations("receiptV2");
  const tCommon = useTranslations("common");
  const tSell = useTranslations("sell");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  const taka = (n: number) => `৳${nf.format(Math.round(n * 100) / 100)}`;
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(iso));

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
      <div className="flex flex-col gap-3 bg-[#FBF8F1] p-5">
        <ErrorBanner>{t("loadError")}</ErrorBanner>
        <button
          type="button"
          onClick={() => {
            setFailedForId(null);
            setRetryKey((k) => k + 1);
          }}
          className="min-h-[48px] self-start rounded-lg border-2 border-primary-700 bg-white px-4 text-[16px] font-semibold text-primary-800 hover:bg-primary-50"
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
        className="flex flex-col gap-4 bg-[#FBF8F1] p-5 animate-pulse"
      >
        <div className="h-6 w-32 rounded bg-neutral-200" />
        <div className="h-4 w-48 rounded bg-neutral-200" />
        <div className="h-24 w-full rounded bg-white" />
        <div className="h-12 w-full rounded bg-neutral-200" />
      </div>
    );
  }

  const { detail, tracking, payment } = data;
  const rates = detail.bidAmountsPerKg ?? {};
  const lines = detail.items.map((i) => ({ id: i.id, name: tSell(`items.${i.category}`), kg: i.exactWeightKg ?? 0, rate: rates[i.category] ?? 0 }));
  const total = lines.reduce((s, l) => s + l.kg * l.rate, 0);
  const method = payment ? (payment.paymentMethod === "SSLCOMMERZ" ? t("online") : t("cash")) : null;

  return (
    <div className="flex flex-col gap-4 bg-[#FBF8F1] p-5 text-neutral-900">
      <header className="flex items-start justify-between gap-3 border-b-2 border-dashed border-neutral-300 pb-3 pr-10 print:pr-0">
        <div>
          <p className="text-[20px] font-bold">Circuvo</p>
          <p className="text-[15px] text-neutral-700">{t("title")}</p>
        </div>
        <div className="text-right text-[15px]">
          <p className="font-semibold">{orderNumber(detail.id)}</p>
          <p className="text-neutral-700">{date(payment?.updatedAt ?? detail.updatedAt)}</p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-2 text-[15px]">
        <div>
          <dt className="text-neutral-600">{t("household")}</dt>
          <dd className="font-semibold">{payment?.customer.fullName ?? "-"}</dd>
        </div>
        <div>
          <dt className="text-neutral-600">{t("collector")}</dt>
          <dd className="font-semibold">{tracking.collector?.fullName ?? payment?.payer.fullName ?? "-"}</dd>
        </div>
      </dl>

      {/* Ruled ledger lines: item, weight × rate, amount. */}
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-neutral-400 text-left text-neutral-700">
            <th className="py-1.5 font-semibold">{t("item")}</th>
            <th className="py-1.5 text-right font-semibold">{t("weightRate")}</th>
            <th className="py-1.5 text-right font-semibold">{t("amount")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="border-b border-neutral-200">
              <td className="py-2">{l.name}</td>
              <td className="py-2 text-right tabular-nums">{t("kgAt", { kg: l.kg, rate: taka(l.rate) })}</td>
              <td className="py-2 text-right font-semibold tabular-nums">{taka(l.kg * l.rate)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2} className="pt-3 text-[17px] font-bold">{t("total")}</td>
            <td className="pt-3 text-right text-[22px] font-bold tabular-nums">{taka(total)}</td>
          </tr>
        </tfoot>
      </table>

      <div className={cn("flex flex-col gap-1 rounded-lg border-2 border-dashed p-3 text-[17px] font-bold", payment ? "border-primary-700 text-primary-800" : "border-warning-700 text-warning-700")}>
        <span>{payment ? t("paid", { method: method ?? "" }) : t("due")}</span>
        {payment?.transactionId && <span className="break-all text-[14px] font-normal text-neutral-700">{t("txn", { id: payment.transactionId })}</span>}
      </div>

      {(detail.pointsEarned ?? 0) > 0 && <p className="text-[15px] text-neutral-700">{t("points", { points: detail.pointsEarned ?? 0 })}</p>}

      {detail.rating ? (
        <p className="flex items-center gap-1 text-[15px] text-neutral-700">
          {t("rated")}
          {Array.from({ length: detail.rating.score }).map((_, i) => (
            <Icon key={i} icon={Star} size="sm" className="fill-warning-500 text-warning-500" aria-hidden />
          ))}
        </p>
      ) : (
        onRateCollector && (
          <button type="button" onClick={onRateCollector} className="min-h-[48px] rounded-lg border-2 border-primary-700 text-[16px] font-semibold text-primary-800">
            {t("rate")}
          </button>
        )
      )}
    </div>
  );
}
