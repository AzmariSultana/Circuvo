"use client";

import * as React from "react";
import { Package, Truck, Calendar, MapPin, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { StatusPill } from "@/components/StatusPill";
import { ErrorBanner } from "@/components/ErrorBanner";
import { InlineConfirm } from "@/components/InlineConfirm";
import { PickupOffersPanel } from "@/components/PickupOffersPanel";
import { TrackPickupPanel } from "@/components/TrackPickupPanel";
import { cancelPickupRequest, formatEstimatedWeightRange, type PickupRequestSummary } from "@/lib/api/pickups";
import { AuthApiError } from "@/lib/api/auth";
import { PICKUP_STATUS_TONE, usePickupStatusLabel } from "@/lib/pickupStatus";
import { resolveAvatarUrl } from "@/lib/api/users";
import { Avatar } from "@/components/Avatar";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface LivePickupTrackerCardProps {
  pickup: PickupRequestSummary;
  onRate: (id: string) => void;
  onReceipt: (id: string) => void;
  onRefresh: () => void;
}

function resolveCancelPickupErrorMessage(err: unknown, t: any): string {
  if (err instanceof AuthApiError) {
    if (err.code === "INVALID_STATUS_TRANSITION") return t("cancelErrors.INVALID_STATUS_TRANSITION");
    if (err.code === "FORBIDDEN") return t("cancelErrors.FORBIDDEN");
    if (err.code === "NOT_FOUND") return t("cancelErrors.NOT_FOUND");
    return t("cancelErrors.UNKNOWN");
  }
  return t("cancelErrors.UNKNOWN");
}

function formatPickupWindow(pickupDate: string): string {
  const start = new Date(pickupDate);
  return start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function renderTimeline(pickup: PickupRequestSummary, t: any) {
  let step = 0;
  if (pickup.status === "PENDING") step = 0; 
  else if (pickup.status === "ASSIGNED") step = 1;
  else if (pickup.status === "EN_ROUTE" || pickup.status === "ARRIVED" || pickup.status === "VERIFYING_WEIGHTS") step = 2;
  else if (pickup.status === "COMPLETED") step = 3;
  else if (pickup.status === "CANCELLED") step = -1;

  const widthPercent = step === -1 ? "0%" : step === 0 ? "0%" : step === 1 ? "33%" : step === 2 ? "66%" : "100%";

  return (
    <div className="relative pt-3 pb-1 px-1 sm:px-4 mt-2">
      {/* Background track */}
      <div className="absolute top-4 left-6 right-6 h-1 bg-neutral-100 rounded-full overflow-hidden">
        {/* Active track */}
        <div 
          className="h-full bg-emerald-500 rounded-full transition-all duration-700 ease-in-out" 
          style={{ width: widthPercent }}
        />
      </div>

      <div className="relative flex justify-between text-center z-10">
        {[
          { label: t("card.timeline.submitted"), activeIndex: 0 },
          { label: t("card.timeline.assigned"), activeIndex: 1 },
          { label: t("card.timeline.inProgress"), activeIndex: 2 },
          { label: t("card.timeline.completed"), activeIndex: 3 },
        ].map((item, idx) => {
          const isActive = step === item.activeIndex;
          const isPast = step > item.activeIndex;
          
          return (
            <div key={idx} className={cn("flex flex-col items-center gap-2", idx === 0 ? "-ml-3" : idx === 3 ? "-mr-3" : "w-16")}>
              <div 
                className={cn(
                  "h-5 w-5 rounded-full border-2 flex items-center justify-center bg-white transition-all duration-500", 
                  isActive ? "border-emerald-500 ring-2 ring-emerald-50" : 
                  isPast ? "border-emerald-500 bg-emerald-500" : 
                  "border-neutral-200"
                )}
              >
                {isPast && <Icon icon={CheckCircle2} size="sm" className="text-white w-3 h-3" />}
                {isActive && <div className="h-1.5 w-1.5 bg-emerald-500 rounded-full" />}
              </div>
              <span className={cn(
                "text-[10px] font-semibold transition-colors duration-500 whitespace-nowrap", 
                isActive ? "text-emerald-700" : 
                isPast ? "text-emerald-600" : 
                "text-neutral-400"
              )}>
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LivePickupTrackerCard({
  pickup,
  onRefresh,
}: LivePickupTrackerCardProps) {
  const t = useTranslations("pickups");
  const tCats = useTranslations("wasteCategories");
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const isBulk = pickup.isBulk;

  const [localCancelling, setLocalCancelling] = React.useState(false);
  const [localConfirming, setLocalConfirming] = React.useState(false);
  const [localCancelError, setLocalCancelError] = React.useState<string | null>(null);

  async function handleCancelPickup() {
    setLocalCancelError(null);
    setLocalCancelling(true);
    try {
      await cancelPickupRequest(pickup.id);
      setLocalCancelling(false);
      onRefresh();
    } catch (err) {
      setLocalCancelling(false);
      setLocalCancelError(resolveCancelPickupErrorMessage(err, t));
      if (err instanceof AuthApiError && (err.code === "INVALID_STATUS_TRANSITION" || err.code === "NOT_FOUND")) {
        onRefresh();
      }
    }
  }

  const showOffers = pickup.status === "PENDING";
  const showTrack = pickup.status !== "PENDING" && pickup.status !== "COMPLETED" && pickup.status !== "CANCELLED";

  return (
    <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-neutral-100 overflow-hidden">
      
      {/* Header Info */}
      <div className="p-6 pb-2">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg shrink-0", 
              isBulk ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"
            )}>
              <Icon icon={isBulk ? Package : Truck} size="sm" className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wide">
                  {t("card.details.idLabel")} {pickup.id.slice(-8)}
                </span>
                {pickup.status !== "COMPLETED" && pickup.status !== "CANCELLED" && (
                  <span className="flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-neutral-900 leading-none">
                {isBulk ? t("card.types.bulk") : t("card.types.smart")}
              </h3>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[11px] font-medium text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-md">
                  {pickup.items.map(i => tCats(`${i.category}.label`)).join(" · ")}
                </span>
                {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                  <span className="text-[11px] font-medium text-neutral-500">
                    {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex flex-col items-start md:items-end gap-1">
            <StatusPill tone={PICKUP_STATUS_TONE[pickup.status]} className="text-[11px] px-2.5 py-0.5 shadow-none font-medium">
              {PICKUP_STATUS_LABEL[pickup.status]}
            </StatusPill>
            <p className="text-[11px] text-neutral-400">
              {new Date(pickup.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            {pickup.collector && (
              <div className="flex items-center gap-1.5 mt-1 bg-neutral-50 px-2 py-0.5 rounded border border-neutral-100">
                <Avatar src={resolveAvatarUrl(pickup.collector.avatarUrl)} name={pickup.collector.fullName} className="w-4 h-4 text-[8px]" />
                <span className="text-[11px] font-medium text-neutral-600 truncate max-w-[100px]">{pickup.collector.fullName}</span>
              </div>
            )}
          </div>
        </div>

        {renderTimeline(pickup, t)}
      </div>

      {/* Dynamic Main Section */}
      <div>
        {showOffers && (
          <div className="px-6 pb-6">
            <PickupOffersPanel 
              pickup={pickup} 
              onOfferAccepted={onRefresh} 
            />
          </div>
        )}

        {showTrack && (
          <div className="px-6 pb-6">
            <TrackPickupPanel 
              pickupSummary={pickup} 
              onCompleted={onRefresh} 
            />
          </div>
        )}
        
        {/* Completed/Cancelled State Empty Area */}
        {(pickup.status === "COMPLETED" || pickup.status === "CANCELLED") && (
          <div className="px-6 pb-6">
            <div className="h-10 rounded-lg bg-neutral-50 border border-neutral-100 flex items-center justify-center">
              <p className="text-[11px] text-neutral-500 font-medium">
                {pickup.status === "COMPLETED" ? t("card.statusMessage.completed") : t("card.statusMessage.cancelled")}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Info & Actions */}
      <div className="bg-neutral-50/50 px-6 py-4 border-t border-neutral-100 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-4 lg:gap-8 w-full sm:w-auto">
          <div className="flex items-center gap-2.5">
            <Icon icon={Calendar} size="sm" className="text-neutral-400 w-4 h-4" />
            <div>
              <p className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wide leading-none mb-0.5">{t("card.details.schedule")}</p>
              <p className="text-xs font-medium text-neutral-700">{formatPickupWindow(pickup.pickupDate)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Icon icon={MapPin} size="sm" className="text-neutral-400 w-4 h-4" />
            <div>
              <p className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wide leading-none mb-0.5">{t("card.details.address")}</p>
              <p className="text-xs font-medium text-neutral-700 truncate max-w-[200px]" title={pickup.pickupFormattedAddress}>{pickup.pickupFormattedAddress || t("card.details.noAddress")}</p>
            </div>
          </div>
        </div>
        
        <div className="shrink-0 w-full sm:w-auto flex justify-end relative">
          {pickup.status === "PENDING" && (
            <>
              <InlineConfirm
                confirming={localConfirming}
                trigger={
                  <Button 
                    variant="ghost" 
                    onClick={() => setLocalConfirming(true)}
                    className="text-neutral-500 hover:text-red-600 text-xs h-8 px-3"
                  >
                    {t("card.actions.cancelRequest")}
                  </Button>
                }
                message={t("card.actions.cancelPrompt")}
                confirmLabel={localCancelling ? t("card.actions.cancelling") : t("card.actions.yesCancel")}
                cancelLabel={t("card.actions.neverMind")}
                isConfirmPending={localCancelling}
                onConfirm={() => {
                  setLocalConfirming(false);
                  void handleCancelPickup();
                }}
                onCancel={() => setLocalConfirming(false)}
              />
              {localCancelError && <ErrorBanner className="absolute bottom-full mb-2 right-0 w-64 shadow-lg text-xs p-2">{localCancelError}</ErrorBanner>}
            </>
          )}
        </div>
      </div>

    </div>
  );
}
