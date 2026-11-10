import * as React from "react";
import { Truck } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { InlineConfirm } from "@/components/InlineConfirm";
import { StatusPill } from "@/components/StatusPill";
import { OFFER_STATUS_TONE, OFFER_STATUS_LABEL, type OfferStatus } from "@/lib/offerStatus";
import { VEHICLE_TYPE_LABELS, type VehicleType } from "@/lib/vehicleType";
import { type PickupRequestSummary } from "@/lib/api/pickups";
import { cn, formatBdt } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface OfferListItemCollector {
  id: string;
  fullName: string;
  vehicleType: VehicleType | null;
  avatarUrl?: string | null;
  averageRating?: number | null;
  totalRatings?: number;
}

interface OfferListItemOffer {
  id: string;
  bidAmount: number;
  bidAmountsPerKg?: Record<string, number> | null;
  message?: string | null;
  status: OfferStatus;
  collector: OfferListItemCollector;
}

export interface OfferListItemProps {
  offer: OfferListItemOffer;
  pickupItems?: PickupRequestSummary["items"];
  estimatedTotalBidRange?: { min: number; max: number };
  isPickupOpen: boolean;
  onAccept: (offerId: string) => void;
  isAccepting?: boolean;
  className?: string;
}

export function OfferListItem({
  offer,
  pickupItems,
  estimatedTotalBidRange,
  isPickupOpen,
  onAccept,
  isAccepting = false,
  className,
}: OfferListItemProps) {
  const [confirming, setConfirming] = React.useState(false);
  const t = useTranslations("pickups");
  const tCats = useTranslations("wasteCategories");

  const vehicleLabel = offer.collector.vehicleType
    ? VEHICLE_TYPE_LABELS[offer.collector.vehicleType]
    : t("card.details.standardVehicle");

  const showAcceptControl = offer.status === "PENDING";
  const canAccept = showAcceptControl && isPickupOpen;

  return (
    <div className={cn("bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow duration-300", className)}>
      <div className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
        
        {/* Collector Info */}
        <div className="flex items-center gap-4">
          <Avatar src={offer.collector.avatarUrl} name={offer.collector.fullName} accent="collector" size="md" className="shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-neutral-900">{offer.collector.fullName}</h4>
            <div className="flex items-center gap-1 mt-0.5">
              <Icon icon={Truck} size="sm" className="text-neutral-400" />
              <span className="text-xs text-neutral-500">{vehicleLabel}</span>
            </div>
            {/* Trust signal: how other households rated this collector. */}
            <p className="mt-0.5 text-xs text-neutral-600">
              {offer.collector.averageRating
                ? `★ ${offer.collector.averageRating.toFixed(1)} · ${t("offers.ratingsCount", { count: offer.collector.totalRatings ?? 0 })}`
                : t("offers.newCollector")}
            </p>
          </div>
        </div>

        {/* Pricing Info */}
        <div className="flex flex-col sm:items-end w-full sm:w-auto">
          {offer.bidAmountsPerKg && pickupItems ? (
            <div className="flex flex-col sm:items-end gap-1 text-left sm:text-right w-full text-xs">
              {pickupItems.map((item) => {
                const amount = offer.bidAmountsPerKg?.[item.category] ?? 0;
                return (
                  <div key={item.id} className="flex justify-between sm:justify-end gap-3 w-full border-b border-neutral-100 last:border-0 pb-1 last:pb-0">
                    <span className="text-neutral-500">{tCats(`${item.category}.label`)}</span>
                    <span className="text-neutral-900 font-medium">{formatBdt(amount)}<span className="text-neutral-400">/kg</span></span>
                  </div>
                );
              })}
              {estimatedTotalBidRange && (
                <div className="mt-1 pt-1 flex justify-between sm:justify-end gap-3 w-full">
                  <span className="text-neutral-500 font-medium">
                    {estimatedTotalBidRange.min === estimatedTotalBidRange.max ? t("offers.total") : t("offers.estTotal")}
                  </span>
                  <span className="font-bold text-neutral-900">
                    {estimatedTotalBidRange.min === estimatedTotalBidRange.max ? formatBdt(estimatedTotalBidRange.max) : `${formatBdt(estimatedTotalBidRange.min)} - ${formatBdt(estimatedTotalBidRange.max)}`}
                  </span>
                </div>
              )}
            </div>
          ) : (
              <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-xl text-neutral-900">{formatBdt(offer.bidAmount)}</span>
              <span className="text-xs text-neutral-500 uppercase tracking-widest">/ kg</span>
            </div>
          )}
        </div>
      </div>

      {offer.message && (
        <div className="px-4 pb-3">
          <p className="text-xs text-neutral-600 italic bg-neutral-50 p-2 rounded-lg border border-neutral-100">&ldquo;{offer.message}&rdquo;</p>
        </div>
      )}

      {/* Footer / Actions */}
      <div className="px-4 py-3 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between">
        <StatusPill tone={OFFER_STATUS_TONE[offer.status]} className="text-[10px] font-medium shadow-none px-2 py-0.5">
          {OFFER_STATUS_LABEL[offer.status]}
        </StatusPill>
        
        {showAcceptControl && (
          <div className="flex items-center gap-3">
            {!canAccept && (
              <p className="text-xs text-neutral-500">
                {t("offers.pickupClosed")}
              </p>
            )}
            {canAccept && (
              <InlineConfirm
                confirming={confirming}
                trigger={
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isAccepting}
                    onClick={() => setConfirming(true)}
                    className="px-5 rounded-lg"
                  >
                    {isAccepting ? t("offers.accepting") : t("offers.acceptOffer")}
                  </Button>
                }
                message={t("offers.acceptPrompt")}
                confirmLabel={isAccepting ? t("offers.accepting") : t("offers.yesAccept")}
                cancelLabel={t("offers.cancel")}
                isConfirmPending={isAccepting}
                onConfirm={() => {
                  setConfirming(false);
                  onAccept(offer.id);
                }}
                onCancel={() => setConfirming(false)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
