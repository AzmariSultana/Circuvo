"use client";

import * as React from "react";
import Image from "next/image";
import { CheckCircle2, Clock, MapPin, Navigation, Phone, Scale, Star, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/Avatar";
import { CategoryQuantityRow } from "@/components/CategoryQuantityRow";
import { describeWhen } from "@/components/household/WhenPicker";
import { resolveAvatarUrl } from "@/lib/api/users";
import { publicEnv } from "@/lib/env";
import { orderNumber } from "@/lib/orderNumber";
import { cn, formatAddressParts } from "@/lib/utils";
import type { WasteCategory } from "@/lib/wasteCategories";

interface AvailableJobItem {
  id: string;
  category: WasteCategory;
  quantityLabel: string;
}

interface AvailableJobListItemPickup {
  id: string;
  pickupFormattedAddress: string | null;
  serviceArea?: string | null;
  pickupDate: string;
  distanceKm?: number | null;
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
  alreadySubmitted?: boolean;
  isExpanded?: boolean;
  onSelect?: (pickupId: string) => void;
  onIgnore?: (pickupId: string) => void;
  className?: string;
}

export function formatDate(dateIso: string, locale = "en"): string {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(dateIso));
}

export function AvailableJobListItem({
  pickup,
  estimatedWeightRangeLabel,
  isRequestedDirectly,
  alreadySubmitted = false,
  isExpanded = false,
  onSelect,
  onIgnore,
  className,
}: AvailableJobListItemProps) {
  const t = useTranslations("availableJobListItem");
  const tSell = useTranslations("sell");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const distanceNf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", {
    maximumFractionDigits: 1,
  });
  const [selectedImageUrl, setSelectedImageUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!selectedImageUrl) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedImageUrl(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedImageUrl]);

  const addressTitle =
    formatAddressParts(pickup.pickupFormattedAddress, pickup.serviceArea).title || t("areaProtected");
  const whenLabel = describeWhen(pickup.pickupDate, (k) => tSell(k), locale);
  const uploadBaseUrl = publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "");

  return (
    <>
      <article
        className={cn(
          "flex flex-col gap-4 rounded-2xl border bg-white p-5 shadow-sm transition-colors",
          isExpanded ? "border-role-collector-500" : "border-neutral-200",
          className,
        )}
      >
        {/* Badges + Order Code + Call */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-700">
              {orderNumber(pickup.id)}
            </span>
            {isRequestedDirectly && (
              <span className="inline-flex items-center gap-1 rounded-full border border-role-collector-500/30 bg-role-collector-50 px-3 py-1 text-caption font-semibold text-role-collector-700">
                <Star className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("requestedDirectly")}</span>
              </span>
            )}
            {alreadySubmitted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-success-500/30 bg-success-50 px-3 py-1 text-caption font-semibold text-success-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("offerSentBadge")}</span>
              </span>
            )}
          </div>

          {typeof pickup.distanceKm === "number" && Number.isFinite(pickup.distanceKm) && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-role-collector-500/20 bg-role-collector-50 px-3 py-1 font-data text-caption font-bold tabular-nums text-role-collector-700">
              <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("distanceKm", { km: distanceNf.format(pickup.distanceKm) })}</span>
            </span>
          )}
        </div>

        {/* Household & Call Button */}
        {pickup.requester && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                src={resolveAvatarUrl(pickup.requester.avatarUrl ?? null)}
                name={pickup.requester.fullName}
                size="md"
                className="shrink-0"
              />
              <div className="min-w-0">
                <p className="text-body font-semibold text-neutral-900 truncate">
                  {pickup.requester.fullName}
                </p>
                {pickup.requester.phone && (
                  <p className="font-data text-body-sm text-neutral-600 truncate">
                    {pickup.requester.phone}
                  </p>
                )}
              </div>
            </div>

            {pickup.requester.phone && (
              <a
                href={`tel:${pickup.requester.phone}`}
                aria-label={t("callAria", { name: pickup.requester.fullName })}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-role-collector-500/30 bg-role-collector-50 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("callButton")}</span>
              </a>
            )}
          </div>
        )}

        {/* Location & Pickup Window */}
        <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 text-body-sm text-neutral-800">
          <div className="flex items-start gap-2">
            <MapPin className="mt-1 h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
            <span className="font-medium text-neutral-900">{addressTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
            <span className="text-neutral-700">{whenLabel}</span>
          </div>
        </div>

        {/* Scrap Items */}
        <div className="flex flex-col gap-2">
          {pickup.items.map((item) => (
            <CategoryQuantityRow key={item.id} category={item.category} quantityLabel={item.quantityLabel} />
          ))}
        </div>

        {/* Household Note */}
        {pickup.wasteDescription && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-body-sm text-neutral-700">
            <p className="font-semibold text-neutral-900 mb-1">{t("descriptionNotes")}</p>
            <p>{pickup.wasteDescription}</p>
          </div>
        )}

        {/* Photos Strip */}
        {pickup.photoUrls && pickup.photoUrls.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {pickup.photoUrls.map((url, i) => {
              const fullUrl = url.startsWith("http") ? url : `${uploadBaseUrl}${url}`;
              return (
                <button
                  type="button"
                  key={i}
                  onClick={() => setSelectedImageUrl(fullUrl)}
                  className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 transition-opacity hover:opacity-80"
                >
                  <Image
                    src={fullUrl}
                    alt={t("wasteItemAlt")}
                    width={80}
                    height={80}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Summary & Simple Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
          <div className="flex items-center gap-2 text-body-sm font-medium text-neutral-600">
            <Scale className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
            <span>{t("estimatedWeightLabel")}</span>
            <span className="font-data text-data-base font-bold text-neutral-900">
              {estimatedWeightRangeLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onIgnore && !alreadySubmitted && (
              <button
                type="button"
                onClick={() => onIgnore(pickup.id)}
                className="min-h-[48px] rounded-xl border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                {t("dismiss")}
              </button>
            )}
            {onSelect && !alreadySubmitted && (
              <button
                type="button"
                onClick={() => onSelect(pickup.id)}
                className={cn(
                  "min-h-[48px] rounded-xl px-5 text-body-sm font-semibold transition-colors",
                  isExpanded
                    ? "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50"
                    : "bg-role-collector-700 text-white hover:bg-role-collector-900",
                )}
              >
                {isExpanded ? t("closeBid") : t("sendPrice")}
              </button>
            )}
          </div>
        </div>
      </article>

      {selectedImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("fullPreviewAlt")}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
          onClick={() => setSelectedImageUrl(null)}
        >
          <button
            type="button"
            aria-label={tCommon("close")}
            className="absolute right-6 top-6 flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
            onClick={() => setSelectedImageUrl(null)}
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
          <Image
            src={selectedImageUrl}
            alt={t("fullPreviewAlt")}
            width={1200}
            height={1200}
            unoptimized
            className="h-auto max-h-[85vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e: React.MouseEvent<HTMLImageElement>) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
