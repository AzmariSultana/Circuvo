"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/Icon";
import { ReceiptContent } from "@/components/Receipt";

/** Pop-up wrapper around the one shared receipt (components/Receipt.tsx). */
export function ReceiptModal({ pickupId, onClose, onRateCollector }: { pickupId: string; onClose: () => void; onRateCollector?: () => void }) {
  const tCommon = useTranslations("common");

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#CBEAD9] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon("close")}
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#CBEAD9] bg-white/95 text-neutral-700 shadow-xs hover:bg-neutral-50 transition-colors print:hidden"
        >
          <Icon icon={X} size="sm" aria-hidden />
        </button>
        <ReceiptContent pickupId={pickupId} onRateCollector={onRateCollector} />
      </div>
    </div>
  );
}
