"use client";

import { useL } from "@/lib/useL";
import * as React from "react";
import { Edit3, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getMarketPrices, updateMarketPrice, type MarketPriceRange } from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

const CATEGORIES = ["PLASTIC", "PAPER", "ORGANIC", "GLASS", "METAL", "ELECTRONIC", "OTHER"] as const;
const FOCUS_REFRESH_THROTTLE_MS = 10_000;

export function MarketPricesTab() {
  const t = useTranslations("adminMarketPrices");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const L = useL();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const [prices, setPrices] = React.useState<Record<string, MarketPriceRange>>({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const [editingCategory, setEditingCategory] = React.useState<string | null>(null);
  const [editMinValue, setEditMinValue] = React.useState("");
  const [editMaxValue, setEditMaxValue] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const requestCounterRef = React.useRef(0);
  const lastFetchedAtRef = React.useRef(0);

  const formatNum = React.useCallback(
    (value: number) =>
      new Intl.NumberFormat(numberLocale, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value),
    [numberLocale],
  );

  const formatPriceRange = React.useCallback(
    (range: MarketPriceRange) =>
      range.min === range.max
        ? `৳${formatNum(range.min)}`
        : `৳${formatNum(range.min)} - ৳${formatNum(range.max)}`,
    [formatNum],
  );

  const refreshPrices = React.useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsRefreshing(true);
    try {
      const res = await getMarketPrices();
      if (requestId !== requestCounterRef.current) return;
      setPrices(res.prices);
      setError(null);
      lastFetchedAtRef.current = Date.now();
    } catch (err: unknown) {
      if (requestId !== requestCounterRef.current) return;
      setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
    } finally {
      if (requestId === requestCounterRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    let cancelled = false;
    const requestId = ++requestCounterRef.current;

    getMarketPrices()
      .then((res) => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setPrices(res.prices);
        setError(null);
        lastFetchedAtRef.current = Date.now();
      })
      .catch((err: unknown) => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
      })
      .finally(() => {
        if (cancelled || requestId !== requestCounterRef.current) return;
        setIsLoading(false);
        setIsRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    const refreshIfStale = () => {
      if (editingCategory !== null) return;
      if (Date.now() - lastFetchedAtRef.current < FOCUS_REFRESH_THROTTLE_MS) return;
      void refreshPrices();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [editingCategory, refreshPrices]);

  const startEditing = (category: string) => {
    const current = prices[category];
    setEditingCategory(category);
    setEditMinValue(current ? String(current.min) : "0");
    setEditMaxValue(current ? String(current.max) : "0");
    setError(null);
    setSuccessMsg(null);
  };

  const savePrice = async (category: string) => {
    const min = parseFloat(editMinValue);
    const max = parseFloat(editMaxValue);
    if (Number.isNaN(min) || min < 0 || Number.isNaN(max) || max < 0) {
      setError(t("errors.invalidPrice"));
      return;
    }
    if (max < min) {
      setError(t("errors.maxBelowMin"));
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await updateMarketPrice(category, min, max);
      setPrices((prev) => ({ ...prev, [category]: { min, max } }));
      setSuccessMsg(
        t("messages.priceUpdated", {
          category: t(`categories.${category}` as Parameters<typeof t>[0]),
          range: formatPriceRange({ min, max }),
        }),
      );
      setEditingCategory(null);
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.updatePriceFailed")));
    } finally {
      setIsSaving(false);
    }
  };

  const pill = "inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-colors disabled:opacity-50";
  const priceInput = "h-9 w-20 rounded-full border border-neutral-200 bg-white px-3 text-right text-body-sm tabular-nums text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15";

  return (
    <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <h2 className={portalType.sectionTitle}>{t("pageTitle")}</h2>
          <p className={portalType.sectionIntro}>{t("pageSubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshPrices()}
          disabled={isRefreshing}
          aria-label={t("refresh")}
          title={t("refresh")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 sm:px-6">
        {successMsg && (
          <div role="status" className="mt-3 rounded-2xl bg-[#EAF7F0] px-4 py-2.5 text-body-sm font-semibold text-[#147D64]">
            {successMsg}
          </div>
        )}
        {error && (
          <ErrorBanner title={t("actionFailed")} className="mt-3">
            {error}
          </ErrorBanner>
        )}
      </div>

      {isLoading ? (
        <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{t("loading")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
          {CATEGORIES.map((category) => {
            const label = t(`categories.${category}` as Parameters<typeof t>[0]);
            const isEditing = editingCategory === category;
            const range = prices[category];
            return (
              <li
                key={category}
                className={cn(
                  "flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6",
                  isEditing && "bg-[#F4FBF7]",
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MaterialCategorySticker category={category} className="h-9 w-9 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-body-sm font-semibold text-neutral-900">{label}</p>
                    {range?.effectiveFrom && (
                      <p className="text-caption text-neutral-500">
                        {L("কার্যকর", "Effective")}{" "}
                        {new Date(range.effectiveFrom).toLocaleDateString(L("bn-BD", "en-GB"), { timeZone: "Asia/Dhaka" })}
                        {range.updatedBy ? ` · ${range.updatedBy}` : ""}
                      </p>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={editMinValue}
                      onChange={(e) => setEditMinValue(e.target.value)}
                      placeholder={t("minPricePlaceholder")}
                      aria-label={t("minPriceInputLabel", { category: label })}
                      className={priceInput}
                      autoFocus
                    />
                    <span className="text-neutral-400">–</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={editMaxValue}
                      onChange={(e) => setEditMaxValue(e.target.value)}
                      placeholder={t("maxPricePlaceholder")}
                      aria-label={t("maxPriceInputLabel", { category: label })}
                      className={priceInput}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingCategory(null)}
                      disabled={isSaving}
                      className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void savePrice(category)}
                      disabled={isSaving}
                      className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}
                    >
                      {t("save")}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4 pl-12 sm:justify-end sm:pl-0">
                    <span className="tabular-nums text-body-sm font-semibold text-neutral-900">
                      {range ? formatPriceRange(range) : <span className="font-normal text-neutral-400">{t("notSet")}</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditing(category)}
                      aria-label={t("editPriceAlt", { category: label })}
                      className={cn(pill, "px-3 text-[#147D64] hover:bg-[#F4FBF7]")}
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      {t("edit")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="border-t border-neutral-100 px-5 py-3 text-caption text-neutral-500 sm:px-6">
        {L("আনুমানিক দর, বাধ্যতামূলক নয়।", "Indicative prices, not fixed.")}
      </p>
    </section>
  );
}
