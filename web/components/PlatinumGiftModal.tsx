"use client";

import * as React from "react";
import { TreePine, ShoppingBag, Droplets, X, Loader2, Gift } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { claimPlatinumGift } from "@/lib/api/rewards";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";

export type PlatinumGift = "TREE_SAPLING" | "ECO_TOTE_BAG" | "REUSABLE_WATER_BOTTLE";

interface PlatinumGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimed: (gift: string, claimDate: string, nextEligibleDate: string) => void;
}

const GIFT_OPTIONS: { id: PlatinumGift; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "TREE_SAPLING", icon: TreePine },
  { id: "ECO_TOTE_BAG", icon: ShoppingBag },
  { id: "REUSABLE_WATER_BOTTLE", icon: Droplets },
];

export function PlatinumGiftModal({ isOpen, onClose, onClaimed }: PlatinumGiftModalProps) {
  const t = useTranslations("platinumGiftModal");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [selectedGift, setSelectedGift] = React.useState<PlatinumGift | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleClaim = async () => {
    if (!selectedGift) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await claimPlatinumGift(selectedGift);
      onClaimed(res.selectedGift, res.giftClaimDate, res.nextGiftEligibleDate);
      onClose();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("genericError")));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-modal-title"
        className="bg-white rounded-2xl border border-neutral-200 shadow-lg w-full max-w-[520px] overflow-hidden"
      >
        <div className="flex justify-between items-center p-5 border-b border-neutral-200">
          <h2 id="gift-modal-title" className="text-[20px] font-bold text-neutral-900 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-700 border border-primary-100 shrink-0">
              <Gift className="w-5 h-5" />
            </span>
            {t("title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cancel")}
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl hover:bg-neutral-100 transition-colors"
          >
            <X className="w-5 h-5 text-neutral-700" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-neutral-700 mb-4 text-[16px] leading-relaxed">{t("instructions")}</p>

          <div className="flex flex-col gap-3 mb-5">
            {GIFT_OPTIONS.map((gift) => {
              const isSelected = selectedGift === gift.id;
              return (
                <button
                  key={gift.id}
                  type="button"
                  onClick={() => setSelectedGift(gift.id)}
                  className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-colors min-h-[72px] ${
                    isSelected
                      ? "border-primary-700 bg-primary-50"
                      : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
                  }`}
                >
                  <div
                    className={`p-3 rounded-lg shrink-0 ${
                      isSelected ? "bg-primary-100 text-primary-800" : "bg-neutral-100 text-neutral-700"
                    }`}
                  >
                    <gift.icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[17px] font-bold text-neutral-900">{t(`gifts.${gift.id}.name`)}</h3>
                    <p className="text-[16px] text-neutral-700 mt-1">{t(`gifts.${gift.id}.description`)}</p>
                  </div>
                  <div className="ml-auto flex items-center self-center shrink-0">
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? "border-primary-700" : "border-neutral-400"
                      }`}
                    >
                      {isSelected && <div className="w-3 h-3 bg-primary-700 rounded-full" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mb-4">
              <ErrorBanner>{error}</ErrorBanner>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleClaim()}
              disabled={!selectedGift || isSubmitting}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 text-[17px] font-semibold text-white hover:bg-primary-800 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
            >
              {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
              {t("confirmSelection")}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-[16px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
