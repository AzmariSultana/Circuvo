"use client";

import * as React from "react";
import { getMarketPrices, updateMarketPrice } from "@/lib/api/admin";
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

export default function AdminMarketPricesPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminMarketPrices");

  const [prices, setPrices] = React.useState<Record<string, number>>({});
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [editingPrice, setEditingPrice] = React.useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = React.useState("");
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
    const p = parseFloat(editPriceValue);
    if (isNaN(p) || p < 0) {
      setError(t("errors.invalidPrice"));
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await updateMarketPrice(category, p);
      setPrices((prev) => ({ ...prev, [category]: p }));
      setSuccessMsg(t("messages.priceUpdated", { category: t(`categories.${category}` as any), price: p }));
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
            <div key={category} className="flex items-center justify-between p-4 border border-neutral-200 rounded-xl bg-neutral-50">
              <span className="font-semibold text-neutral-800">{t(`categories.${category}` as any)}</span>
              {editingPrice === category ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={editPriceValue}
                    onChange={(e) => setEditPriceValue(e.target.value)}
                    className="w-24 h-9"
                    aria-label={t("priceInputLabel", { category: t(`categories.${category}` as any) })}
                    autoFocus
                  />
                  <Button variant="primary" onClick={() => savePrice(category)} className="px-3 h-9" disabled={isSaving}>
                    <Icon icon={Save} size="sm" />
                  </Button>
                  <Button variant="secondary" onClick={() => setEditingPrice(null)} className="px-3 h-9" disabled={isSaving}>
                    {t("cancel")}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="text-body font-bold text-primary-700">
                    {prices[category] !== undefined ? `${prices[category]} ৳` : t("notSet")}
                  </span>
                  <button
                    onClick={() => {
                      setEditingPrice(category);
                      setEditPriceValue(prices[category]?.toString() || "0");
                    }}
                    aria-label={t("editPriceAlt", { category: t(`categories.${category}` as any) })}
                    className="text-neutral-400 hover:text-primary-600 transition-colors"
                  >
                    <Icon icon={Edit3} size="sm" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </PageContainer>
  );
}
