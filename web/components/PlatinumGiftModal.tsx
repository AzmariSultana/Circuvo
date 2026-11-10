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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gift-modal-title"
        className="bg-white rounded-3xl border border-[#CBEAD9] shadow-xl w-full max-w-[520px] overflow-hidden"
      >
        <div className="flex justify-between items-center p-5 border-b border-[#DFECE5] bg-gradient-to-r from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7]">
          <h2 id="gift-modal-title" className="text-[20px] font-bold text-[#152822] flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#147D64] border border-[#CBEAD9] shadow-sm shrink-0">
              <Gift className="w-5 h-5" />
            </span>
            {t("title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cancel")}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#DFECE5] bg-white hover:bg-[#EFF9F4] transition-colors"
          >
            <X className="w-5 h-5 text-[#152822]" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-[#526B62] mb-4 text-[15px] leading-relaxed">{t("instructions")}</p>

          <div className="flex flex-col gap-3 mb-5">
            {GIFT_OPTIONS.map((gift) => {
              const isSelected = selectedGift === gift.id;
              return (
                <button
                  key={gift.id}
                  type="button"
                  onClick={() => setSelectedGift(gift.id)}
                  className={`flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all min-h-[72px] ${
                    isSelected
                      ? "border-[#147D64] bg-[#EFF9F4] shadow-sm"
                      : "border-[#DFECE5] bg-white hover:border-[#B6E2CC] hover:bg-[#F7FCF9]"
                  }`}
                >
                  <div
                    className={`p-3 rounded-xl shrink-0 ${
                      isSelected ? "bg-[#147D64] text-white" : "bg-[#EFF9F4] text-[#147D64]"
                    }`}
                  >
                    <gift.icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16px] font-bold text-[#152822]">{t(`gifts.${gift.id}.name`)}</h3>
                    <p className="text-[14px] text-[#526B62] mt-1">{t(`gifts.${gift.id}.description`)}</p>
                  </div>
                  <div className="ml-auto flex items-center self-center shrink-0">
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? "border-[#147D64]" : "border-[#9AD5B6]"
                      }`}
                    >
                      {isSelected && <div className="w-3 h-3 bg-[#147D64] rounded-full" />}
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

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void handleClaim()}
              disabled={!selectedGift || isSubmitting}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#147D64] px-4 text-[16px] font-semibold text-white shadow-sm hover:bg-[#0F6550] disabled:bg-neutral-200 disabled:text-neutral-500 transition-colors"
            >
              {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
              {t("confirmSelection")}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex min-h-[48px] w-full items-center justify-center rounded-full border border-[#DFECE5] bg-white px-4 text-[15px] font-semibold text-[#152822] hover:bg-[#F5FAF7] disabled:opacity-50 transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
