"use client";

import { useL } from "@/lib/useL";
import * as React from "react";
import { Edit3, RefreshCw, Save } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getMarketPrices, updateMarketPrice, type MarketPriceRange } from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { cn } from "@/lib/utils";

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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-h4 font-semibold text-neutral-900">{t("pageTitle")}</h2>
          <p className="text-body-sm text-neutral-600 mt-1">{t("pageSubtitle")}</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => void refreshPrices()}
          disabled={isRefreshing}
          className="min-h-[48px] shrink-0"
        >
          <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
          <span>{isRefreshing ? t("refreshing") : t("refresh")}</span>
        </Button>
      </div>

      {successMsg && (
        <div role="status" className="rounded-xl border border-success-500 bg-success-50 p-4 text-body-sm font-medium text-success-700">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title={t("actionFailed")}>{error}</ErrorBanner>}

      {isLoading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      ) : (
        <>
          <div className="md:hidden rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-200">
            {CATEGORIES.map((category) => {
              const label = t(`categories.${category}` as Parameters<typeof t>[0]);
              const isEditing = editingCategory === category;
              const range = prices[category];
              return (
                <div key={category} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F2FAF6] border border-[#D4ECE0] p-1.5">
                        <MaterialCategorySticker category={category} className="h-9 w-9" />
                      </div>
                      <div>
                        <p className="text-body font-semibold text-neutral-900">{label}</p>
                        {!isEditing && (
                          <p className="font-data tabular-nums text-body font-semibold text-primary-700 mt-0.5">
                            {range ? formatPriceRange(range) : t("notSet")}
                          </p>
                        )}
                        {!isEditing && range?.effectiveFrom && (
                          <p className="text-caption text-neutral-500">
                            {L("কার্যকর", "Effective")} {new Date(range.effectiveFrom).toLocaleDateString(L("bn-BD", "en-GB"), { timeZone: "Asia/Dhaka" })}
                            {range.updatedBy ? ` · ${range.updatedBy}` : ""} · {L("আনুমানিক দর, বাধ্যতামূলক নয়", "indicative, not a fixed price")}
                          </p>
                        )}
                      </div>
                    </div>
                    {!isEditing && (
                      <Button
                        variant="secondary"
                        onClick={() => startEditing(category)}
                        aria-label={t("editPriceAlt", { category: label })}
                        className="min-h-[48px] shrink-0"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                        <span>{t("edit")}</span>
                      </Button>
                    )}
                  </div>

                  {isEditing && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={editMinValue}
                          onChange={(e) => setEditMinValue(e.target.value)}
                          placeholder={t("minPricePlaceholder")}
                          aria-label={t("minPriceInputLabel", { category: label })}
                          wrapperClassName="flex-1"
                          className="min-h-[48px]"
                          autoFocus
                        />
                        <span className="text-body-sm text-neutral-500 shrink-0">-</span>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={editMaxValue}
                          onChange={(e) => setEditMaxValue(e.target.value)}
                          placeholder={t("maxPricePlaceholder")}
                          aria-label={t("maxPriceInputLabel", { category: label })}
                          wrapperClassName="flex-1"
                          className="min-h-[48px]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          onClick={() => void savePrice(category)}
                          disabled={isSaving}
                          className="min-h-[48px] flex-1"
                        >
                          <Save className="h-4 w-4" aria-hidden="true" />
                          <span>{t("save")}</span>
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setEditingCategory(null)}
                          disabled={isSaving}
                          className="min-h-[48px] flex-1"
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block rounded-3xl border border-[#DCEFE4] bg-white overflow-hidden shadow-[0_8px_24px_rgba(11,36,24,0.04)]">
            <table className="w-full text-left">
              <thead className="border-b border-[#DCEFE4] bg-gradient-to-r from-[#F4FBF7] to-[#FFFFFF] text-caption font-semibold uppercase text-neutral-600">
                <tr>
                  <th className="px-5 py-3.5">{t("table.category")}</th>
                  <th className="px-5 py-3.5 text-right">{t("table.pricePerKg")}</th>
                  <th className="px-5 py-3.5 text-right">{t("table.action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {CATEGORIES.map((category) => {
                  const label = t(`categories.${category}` as Parameters<typeof t>[0]);
                  const isEditing = editingCategory === category;
                  const range = prices[category];
                  return (
                    <tr key={category} className="hover:bg-[#F7FCF9] transition-colors">
                      <td className="px-5 py-3.5 text-body-sm font-semibold text-neutral-900">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F2FAF6] border border-[#D4ECE0] p-1.5">
                            <MaterialCategorySticker category={category} className="h-8 w-8" />
                          </div>
                          <span>{label}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-2">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={editMinValue}
                              onChange={(e) => setEditMinValue(e.target.value)}
                              placeholder={t("minPricePlaceholder")}
                              aria-label={t("minPriceInputLabel", { category: label })}
                              wrapperClassName="w-24"
                              className="min-h-[48px] text-right font-data tabular-nums"
                              autoFocus
                            />
                            <span className="text-body-sm text-neutral-500">-</span>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={editMaxValue}
                              onChange={(e) => setEditMaxValue(e.target.value)}
                              placeholder={t("maxPricePlaceholder")}
                              aria-label={t("maxPriceInputLabel", { category: label })}
                              wrapperClassName="w-24"
                              className="min-h-[48px] text-right font-data tabular-nums"
                            />
                          </div>
                        ) : (
                          <span className="font-data tabular-nums text-data-base font-semibold text-primary-700">
                            {range ? formatPriceRange(range) : t("notSet")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-2">
                            <Button
                              variant="primary"
                              onClick={() => void savePrice(category)}
                              disabled={isSaving}
                              className="min-h-[48px]"
                            >
                              <Save className="h-4 w-4" aria-hidden="true" />
                              <span>{t("save")}</span>
                            </Button>
                            <Button
                              variant="secondary"
                              onClick={() => setEditingCategory(null)}
                              disabled={isSaving}
                              className="min-h-[48px]"
                            >
                              {t("cancel")}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            onClick={() => startEditing(category)}
                            aria-label={t("editPriceAlt", { category: label })}
                            className="min-h-[48px]"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden="true" />
                            <span>{t("edit")}</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
