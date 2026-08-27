"use client";

import * as React from "react";
import { Truck, Calendar, MapPin, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { WasteCategoryChip } from "@/components/WasteCategoryChip";
import { StatusPill } from "@/components/StatusPill";
import { ErrorBanner } from "@/components/ErrorBanner";
import { InlineConfirm } from "@/components/InlineConfirm";
import { PickupOffersPanel } from "@/components/PickupOffersPanel";
import { TrackPickupPanel } from "@/components/TrackPickupPanel";
import {
  formatEstimatedWeightRange,
  cancelPickupRequest,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { AuthApiError } from "@/lib/api/auth";
import { PICKUP_STATUS_TONE, usePickupStatusLabel } from "@/lib/pickupStatus";
import { cn } from "@/lib/utils";
import { publicEnv } from "@/lib/env";
import { useTranslations } from 'next-intl';

interface PickupCardProps {
  pickup: PickupRequestSummary;
  expandedView: "offers" | "track" | null;
  onToggleView: (view: "offers" | "track" | null) => void;
  onRate: (id: string) => void;
  onReceipt: (id: string) => void;
  onRefresh: () => void;
  cancellingId?: string | null;
  confirmingId?: string | null;
  onCancelStart?: (id: string) => void;
  onConfirmStart?: (id: string | null) => void;
  cancelError?: string | null;
}

function resolveCancelPickupErrorMessage(err: unknown, t: any): string {
  if (err instanceof AuthApiError) {
    if (err.code === "INVALID_STATUS_TRANSITION") return t('cancelErrors.INVALID_STATUS_TRANSITION');
    if (err.code === "FORBIDDEN") return t('cancelErrors.FORBIDDEN');
    if (err.code === "NOT_FOUND") return t('cancelErrors.NOT_FOUND');
  }
  return t('cancelErrors.UNKNOWN');
}

function formatPickupWindow(pickupDate: string): string {
  const start = new Date(pickupDate);
  return start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function renderProgressTimeline(pickup: PickupRequestSummary, t: any) {
  // Status progressions
  let step = 0;
  if (pickup.status === "PENDING") step = 0; 
  else if (pickup.status === "ASSIGNED") step = 1;
  else if (pickup.status === "EN_ROUTE" || pickup.status === "ARRIVED" || pickup.status === "VERIFYING_WEIGHTS") step = 2;
  else if (pickup.status === "COMPLETED") step = 3;
  else if (pickup.status === "CANCELLED") step = -1;

  const widthPercent = step === -1 ? "0%" : step === 0 ? "0%" : step === 1 ? "33%" : step === 2 ? "66%" : "100%";

  return (
    <div className="relative pt-1 pb-3 px-2 sm:px-6 mt-4 mb-2">
      {/* Background track */}
      <div className="absolute top-2.5 left-10 right-10 h-0.5 bg-neutral-200 rounded-full" />
      
      {/* Active track */}
      <div 
        className="absolute top-2.5 left-10 h-0.5 bg-emerald-500 rounded-full transition-all duration-500" 
        style={{ width: widthPercent }}
      />

      <div className="relative flex justify-between text-center">
        <div className="flex flex-col items-center gap-2 w-20 -ml-6">
          <div className={cn("h-4 w-4 rounded-full border-4 border-white z-10", step >= 0 ? "bg-emerald-500" : "bg-neutral-300")} />
          <span className={cn("text-[10px] uppercase font-bold tracking-wider", step >= 0 ? "text-emerald-700" : "text-neutral-400")}>{t('card.timeline.submitted')}</span>
        </div>
        <div className="flex flex-col items-center gap-2 w-20">
          <div className={cn("h-4 w-4 rounded-full border-4 border-white z-10", step >= 1 ? "bg-emerald-500" : "bg-neutral-300")} />
          <span className={cn("text-[10px] uppercase font-bold tracking-wider", step >= 1 ? "text-emerald-700" : "text-neutral-400")}>{t('card.timeline.assigned')}</span>
        </div>
        <div className="flex flex-col items-center gap-2 w-20">
          <div className={cn("h-4 w-4 rounded-full border-4 border-white z-10", step >= 2 ? "bg-emerald-500" : "bg-neutral-300")} />
          <span className={cn("text-[10px] uppercase font-bold tracking-wider", step >= 2 ? "text-emerald-700" : "text-neutral-400")}>{t('card.timeline.inProgress')}</span>
        </div>
        <div className="flex flex-col items-center gap-2 w-20 -mr-6">
          <div className={cn("h-4 w-4 rounded-full border-4 border-white z-10", step >= 3 ? "bg-emerald-500" : "bg-neutral-300")} />
          <span className={cn("text-[10px] uppercase font-bold tracking-wider", step >= 3 ? "text-emerald-700" : "text-neutral-400")}>{t('card.timeline.completed')}</span>
        </div>
      </div>
    </div>
  );
}

export function PickupCard({
  pickup,
  expandedView,
  onToggleView,
  onRate,
  onReceipt,
  onRefresh,
}: PickupCardProps) {
  const t = useTranslations('pickups');
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const isExpanded = expandedView !== null;
  const isOffersView = expandedView === "offers";
  const isTrackView = expandedView === "track";

  const [localCancelling, setLocalCancelling] = React.useState(false);
  const [localConfirming, setLocalConfirming] = React.useState(false);
  const [localCancelError, setLocalCancelError] = React.useState<string | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);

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
  
  return (
    <Card className="relative flex flex-col border border-neutral-100 shadow-sm transition-shadow hover:shadow-md overflow-hidden rounded-2xl p-0 bg-white">
      <div className="p-5 sm:p-6 flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 pb-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl shrink-0 bg-emerald-50 text-emerald-600">
              <Icon icon={Truck} size="md" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-neutral-900 leading-tight truncate">
                  {t('card.types.smart')}
                </h3>
                <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">{t('card.details.idLabel')}</span>
                <span className="text-sm font-data font-semibold text-neutral-600 bg-neutral-100 px-2.5 py-1 rounded-full">#{pickup.id.slice(-6).toUpperCase()}</span>
              </div>
              <p className="text-sm font-medium text-neutral-500 mt-0.5">
                {new Date(pickup.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill tone={PICKUP_STATUS_TONE[pickup.status]} className="text-sm px-4 py-1.5 shadow-sm">
              {PICKUP_STATUS_LABEL[pickup.status]}
            </StatusPill>
            <button 
              onClick={() => onToggleView(isExpanded ? null : (pickup.status === "PENDING" ? "offers" : "track"))}
              className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-neutral-100 text-neutral-500 transition-colors"
            >
              <Icon icon={isExpanded ? ChevronUp : ChevronDown} size="sm" />
            </button>
          </div>
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="flex flex-col gap-6 animate-fade-in-up">
            {renderProgressTimeline(pickup, t)}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Items */}
              <div className="flex flex-col gap-3 bg-neutral-50/50 border border-neutral-100 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-caption text-neutral-500 uppercase tracking-wider">{t('card.details.materialsWeight')}</p>
                  {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                    <p className="text-caption text-neutral-500">
                      {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                  {pickup.items.map((item) => {
                    const weighedLabel = item.exactWeightKg ? `${item.exactWeightKg} kg` : (item.quantity && item.quantityUnit ? `${item.quantity} ${item.quantityUnit}` : t('card.details.pendingWeighIn'));
                    return (
                      <div key={item.id} className="flex flex-col gap-1 items-start bg-white border border-neutral-100 p-2 rounded-lg shadow-sm">
                        <WasteCategoryChip category={item.category} />
                        <span className="text-caption text-neutral-500 font-medium px-1 truncate w-full" title={weighedLabel}>
                          {weighedLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
                
                {pickup.wasteDescription && (
                  <div className="mt-2 text-body-sm text-neutral-600">
                    <p className="font-semibold text-neutral-900 mb-1">{t('card.details.descriptionNotes')}</p>
                    <p>{pickup.wasteDescription}</p>
                  </div>
                )}
                
                {pickup.photoUrls && pickup.photoUrls.length > 0 && (
                  <div className="flex gap-2 mt-2 overflow-x-auto pb-2 scrollbar-hide">
                    {pickup.photoUrls.map((url, i) => (
                      <div key={i} className="w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden border border-neutral-200">
                        <img src={url.startsWith('http') ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`} alt="Waste item" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}

                {pickup.aiConditionReport && (
                  <div className="mt-2 bg-primary-50/50 border border-primary-100 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <Icon icon={Sparkles} size="sm" className="text-primary-600" />
                      <h3 className="text-xs font-semibold text-primary-700 uppercase tracking-wider">{t('card.aiReport.title')}</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="bg-white p-3 rounded-xl border border-primary-50 shadow-sm">
                        <p className="text-[10px] text-neutral-500 uppercase font-semibold mb-1">{t('card.aiReport.visualCondition')}</p>
                        <p className="text-sm font-medium text-neutral-900">{pickup.aiConditionReport.visualCondition || t('card.aiReport.unknown')}</p>
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-primary-50 shadow-sm">
                        <p className="text-[10px] text-neutral-500 uppercase font-semibold mb-1">{t('card.aiReport.visibleDamage')}</p>
                        <p className="text-sm font-medium text-red-600 line-clamp-2">{pickup.aiConditionReport.visibleDamage || t('card.aiReport.noneVisible')}</p>
                      </div>
                    </div>
                    {pickup.aiConditionReport.aiSummary && (
                      <p className="text-xs text-neutral-600 leading-relaxed italic border-l-2 border-primary-300 pl-3">
                        &quot;{pickup.aiConditionReport.aiSummary}&quot;
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="flex flex-col gap-3">
                <div className="flex-1 flex items-center gap-4 bg-neutral-50/50 border border-neutral-100 rounded-xl p-4">
                  <Icon icon={Calendar} size="sm" className="text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-caption text-neutral-500 mb-0.5">{t('card.details.timeWindow')}</p>
                    <p className="text-body-sm font-semibold text-neutral-900">{formatPickupWindow(pickup.pickupDate)}</p>
                  </div>
                </div>
                <div className="flex-1 flex items-center gap-4 bg-neutral-50/50 border border-neutral-100 rounded-xl p-4">
                  <Icon icon={MapPin} size="sm" className="text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-caption text-neutral-500 mb-0.5">{t('card.details.address')}</p>
                    <p className="text-body-sm font-semibold text-neutral-900 truncate" title={pickup.pickupFormattedAddress}>{pickup.pickupFormattedAddress}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-neutral-100">
              {pickup.status === "COMPLETED" && !pickup.hasRating && (
                <Button
                  onClick={() => onRate(pickup.id)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  size="sm"
                >
                  {t('card.actions.rateCollector')}
                </Button>
              )}
              {pickup.status === "COMPLETED" && (
                <Button
                  onClick={() => onReceipt(pickup.id)}
                  variant="secondary"
                  size="sm"
                >
                  {t('card.actions.viewReceipt')}
                </Button>
              )}

              {pickup.status === "PENDING" && (
                <>
                  {localCancelError && <ErrorBanner className="w-full mb-2">{localCancelError}</ErrorBanner>}
                  <Button 
                    onClick={() => onToggleView(expandedView === "offers" ? null : "offers")} 
                    variant="secondary" 
                    size="sm"
                  >
                    {expandedView === "offers" ? t('card.actions.hideOffers') : t('card.actions.viewOffers')}
                  </Button>
                  <InlineConfirm
                    confirming={localConfirming}
                    triggerRef={triggerRef}
                    trigger={
                      <Button
                        ref={triggerRef}
                        variant="destructive"
                        size="sm"
                        disabled={localCancelling}
                        onClick={() => setLocalConfirming(true)}
                      >
                        {localCancelling ? t('card.actions.cancelling') : t('card.actions.cancelRequest')}
                      </Button>
                    }
                    message={t('card.actions.cancelPrompt')}
                    confirmLabel={localCancelling ? t('card.actions.cancelling') : t('card.actions.yesCancel')}
                    cancelLabel={t('card.actions.neverMind')}
                    isConfirmPending={localCancelling}
                    onConfirm={() => {
                      setLocalConfirming(false);
                      void handleCancelPickup();
                    }}
                    onCancel={() => setLocalConfirming(false)}
                  />
                </>
              )}

              {(pickup.status === "ASSIGNED" || pickup.status === "EN_ROUTE" || pickup.status === "ARRIVED" || pickup.status === "VERIFYING_WEIGHTS") && (
                <Button 
                  onClick={() => onToggleView(expandedView === "track" ? null : "track")} 
                  variant="secondary" 
                  size="sm"
                >
                  {expandedView === "track" ? t('card.actions.hideTracking') : t('card.actions.trackPickup')}
                </Button>
              )}
            </div>
          </div>
        )}

        {isOffersView && (
          <PickupOffersPanel 
            pickup={pickup} 
            onOfferAccepted={() => {
              onRefresh();
              onToggleView("track");
            }} 
          />
        )}

        {isTrackView && (
          <TrackPickupPanel 
            pickupSummary={pickup}
            onCompleted={() => {
              onRefresh();
              onToggleView(null);
            }}
          />
        )}
      </div>
    </Card>
  );
}
