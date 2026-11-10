"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ReceiptContent } from "@/components/Receipt";

/** Pop-up wrapper around the one shared receipt (components/Receipt.tsx). */
export function ReceiptModal({ pickupId, onClose, onRateCollector }: { pickupId: string; onClose: () => void; onRateCollector?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-neutral-700">
          <Icon icon={X} size="sm" aria-hidden />
        </button>
        <ReceiptContent pickupId={pickupId} onRateCollector={onRateCollector} />
      </div>
    </div>
  );
}
