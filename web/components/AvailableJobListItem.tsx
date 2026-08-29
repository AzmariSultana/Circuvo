import * as React from "react";
import { Clock, MapPin, Scale, Phone, Star, X } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { CategoryQuantityRow } from "@/components/CategoryQuantityRow";
import { Icon } from "@/components/Icon";
import type { WasteCategory } from "@/components/WasteCategorySelector";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { resolveAvatarUrl } from "@/lib/api/users";
import { formatAddressParts } from "@/lib/utils";
import { publicEnv } from "@/lib/env";
import { useTranslations } from "next-intl";

interface AvailableJobItem {
  id: string;
  category: WasteCategory;
  quantityLabel: string;
}

interface AvailableJobListItemPickup {
  id: string;
  pickupFormattedAddress: string;
  pickupDate: string;
  items: AvailableJobItem[];
  photoUrls?: string[];
  wasteDescription?: string | null;
  requester?: {
    fullName: string;
    phone: string | null;
    avatarUrl?: string | null;
  } | null;
}

export interface AvailableJobListItemProps {
  pickup: AvailableJobListItemPickup;
  estimatedWeightRangeLabel: string;
  /** True when the household targeted this collector directly (not yet fallen back to a broadcast). */
  isRequestedDirectly?: boolean;
  onSelect?: (pickupId: string) => void;
  onIgnore?: (pickupId: string) => void;
  className?: string;
}

export function formatDate(dateIso: string): string {
  const date = new Date(dateIso);
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export function AvailableJobListItem({
  pickup,
  estimatedWeightRangeLabel,
  isRequestedDirectly,
  onSelect,
  onIgnore,
  className,
}: AvailableJobListItemProps) {
  const t = useTranslations("availableJobListItem");
  const [selectedImageUrl, setSelectedImageUrl] = React.useState<string | null>(null);

  return (
    <>
    <Card className={cn("border border-[#E2E8F0] shadow-sm flex flex-col gap-3 rounded-md p-4", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          {isRequestedDirectly && (
            <span className="inline-flex items-center gap-1.5 self-start rounded border border-role-collector-500/20 bg-role-collector-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-role-collector-700">
              <Icon icon={Star} size="sm" />
              {t("requestedDirectly")}
            </span>
          )}
          {pickup.requester && (
            <div className="flex items-center gap-3">
              <Avatar src={resolveAvatarUrl(pickup.requester.avatarUrl ?? null)} name={pickup.requester.fullName} size="md" />
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-[#0F172A] leading-tight">
                  {pickup.requester.fullName}
                </span>
                {pickup.requester.phone ? (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                    <Icon icon={Phone} size="sm" />
                    <span>{pickup.requester.phone}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-400 italic">
                    <Icon icon={Phone} size="sm" />
                    <span>{t("noPhoneProvided")}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1 mt-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-700">
              <Icon icon={MapPin} size="sm" className="text-neutral-500 shrink-0" />
              <span className="line-clamp-1">{formatAddressParts(pickup.pickupFormattedAddress).title}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-700">
              <Icon icon={Clock} size="sm" className="text-neutral-500" />
              <span>{formatDate(pickup.pickupDate)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {pickup.items.map((item) => (
          <CategoryQuantityRow key={item.id} category={item.category} quantityLabel={item.quantityLabel} />
        ))}
      </div>

      {pickup.wasteDescription && (
        <div className="mt-1 text-[11px] font-medium text-neutral-600 bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
          <p className="font-bold text-neutral-900 mb-1">{t("descriptionNotes")}</p>
          <p>{pickup.wasteDescription}</p>
        </div>
      )}

      {pickup.photoUrls && pickup.photoUrls.length > 0 && (
        <div className="flex gap-2 mt-1 overflow-x-auto pb-2 scrollbar-hide">
          {pickup.photoUrls.map((url, i) => (
            <div key={i} onClick={() => setSelectedImageUrl(url.startsWith('http') ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`)} className="w-20 h-20 flex-shrink-0 rounded-md overflow-hidden border border-[#E2E8F0] cursor-pointer hover:opacity-80 transition-opacity">
              <img src={url.startsWith('http') ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`} alt={t("wasteItemAlt")} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3">
        <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-500">
          <Icon icon={Scale} size="sm" />
          <span className="font-data text-data-base text-neutral-900">{estimatedWeightRangeLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          {onIgnore && (
            <Button variant="ghost" size="sm" onClick={() => onIgnore(pickup.id)}>
              {t("dismiss")}
            </Button>
          )}
          {onSelect && (
            <Button variant="secondary" size="sm" onClick={() => onSelect(pickup.id)}>
              {t("viewDetails")}
            </Button>
          )}
        </div>
      </div>
    </Card>
    {selectedImageUrl && (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
        onClick={() => setSelectedImageUrl(null)}
      >
        <button
          className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-md transition-colors text-white"
          onClick={() => setSelectedImageUrl(null)}
        >
          <X size={24} />
        </button>
        <img
          src={selectedImageUrl}
          alt={t("fullPreviewAlt")}
          className="max-w-full max-h-full object-contain rounded-md shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    )}
    </>
  );
}
