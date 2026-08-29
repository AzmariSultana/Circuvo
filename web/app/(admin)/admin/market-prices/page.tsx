"use client";

import * as React from "react";
import { getMarketPrices, updateMarketPrice, type MarketPriceRange } from "@/lib/api/admin";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { Icon } from "@/components/Icon";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { Edit3, Save } from "lucide-react";
import { useTranslations } from "next-intl";

const CATEGORIES = ["PLASTIC", "PAPER", "ORGANIC", "GLASS", "METAL", "ELECTRONIC", "OTHER"];

function formatPriceRange(range: MarketPriceRange): string {
  return range.min === range.max ? `${range.min} ৳` : `${range.min} - ${range.max} ৳`;
}

export default function AdminMarketPricesPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminMarketPrices");

  const [prices, setPrices] = React.useState<Record<string, MarketPriceRange>>({});
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [editingPrice, setEditingPrice] = React.useState<string | null>(null);
  const [editMinValue, setEditMinValue] = React.useState("");
  const [editMaxValue, setEditMaxValue] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const fetchPrices = React.useCallback(async () => {
    try {
      const res = await getMarketPrices();
      setPrices(res.prices);
      setError(null);
    } catch (err: any) {
      setError(err.message || t("errors.loadFailed"));
    } finally {
      setIsDataLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    if (!isAuthLoading && user && user.role === "ADMIN") {
      fetchPrices();
      const interval = setInterval(() => {
        if (!editingPrice) fetchPrices();
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [fetchPrices, isAuthLoading, user, editingPrice]);

  const savePrice = async (category: string) => {
    const min = parseFloat(editMinValue);
    const max = parseFloat(editMaxValue);
    if (isNaN(min) || min < 0 || isNaN(max) || max < 0) {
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
        t("messages.priceUpdated", { category: t(`categories.${category}` as any), range: formatPriceRange({ min, max }) }),
      );
      setEditingPrice(null);
    } catch (err: any) {
      setError(err.message || t("errors.updatePriceFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  if (isAuthLoading || isDataLoading || !user || user.role !== "ADMIN") {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />

      {successMsg && (
        <div className="mb-6 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title={t("actionFailed")} className="mb-6">{error}</ErrorBanner>}

      <Card className="p-6 bg-white">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES.map((category) => (
            <div key={category} className="flex flex-col gap-3 p-4 border border-neutral-200 rounded-xl bg-neutral-50">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-800">{t(`categories.${category}` as any)}</span>
                {editingPrice !== category && (
                  <button
                    onClick={() => {
                      const current = prices[category];
                      setEditingPrice(category);
                      setEditMinValue(current ? String(current.min) : "0");
                      setEditMaxValue(current ? String(current.max) : "0");
                    }}
                    aria-label={t("editPriceAlt", { category: t(`categories.${category}` as any) })}
                    className="text-neutral-400 hover:text-primary-600 transition-colors"
                  >
                    <Icon icon={Edit3} size="sm" />
                  </button>
                )}
              </div>

              {editingPrice === category ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={editMinValue}
                      onChange={(e) => setEditMinValue(e.target.value)}
                      className="w-full h-9"
                      placeholder={t("minPricePlaceholder")}
                      aria-label={t("minPriceInputLabel", { category: t(`categories.${category}` as any) })}
                      autoFocus
                    />
                    <span className="text-neutral-400 text-sm shrink-0">–</span>
                    <Input
                      type="number"
                      value={editMaxValue}
                      onChange={(e) => setEditMaxValue(e.target.value)}
                      className="w-full h-9"
                      placeholder={t("maxPricePlaceholder")}
                      aria-label={t("maxPriceInputLabel", { category: t(`categories.${category}` as any) })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="primary" onClick={() => savePrice(category)} className="flex-1 h-9" disabled={isSaving}>
                      <Icon icon={Save} size="sm" />
                    </Button>
                    <Button variant="secondary" onClick={() => setEditingPrice(null)} className="flex-1 h-9" disabled={isSaving}>
                      {t("cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <span className="text-body font-bold text-primary-700">
                  {prices[category] !== undefined ? formatPriceRange(prices[category]) : t("notSet")}
                </span>
              )}
            </div>
          ))}
        </div>
      </Card>
    </PageContainer>
  );
}
