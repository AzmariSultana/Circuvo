"use client";

import * as React from "react";
import { Ban, Clock, Navigation, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/Button";
import { ChatWidget } from "@/components/ChatWidget";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Map } from "@/components/Map";
import { AuthApiError } from "@/lib/api/auth";
import {
  getPickupDetail,
  getPickupTracking,
  type CollectorLocation,
  type PickupStatus,
  type TrackedCollector,
  type PickupRequestDetail,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { useTranslations } from "next-intl";
import {
  getTrackingSocket,
  PICKUP_ERROR_EVENT,
  PICKUP_JOIN_EVENT,
  PICKUP_JOINED_EVENT,
  PICKUP_LOCATION_EVENT,
  PICKUP_STATUS_EVENT,
  PICKUP_ACCEPT_WEIGHTS_EVENT,
  PICKUP_REJECT_WEIGHTS_EVENT,
  type PickupErrorPayload,
  type PickupJoinedPayload,
  type PickupLocationPayload,
  type PickupStatusPayload,
} from "@/lib/socket";

const DHAKA_FALLBACK_CENTER = { lat: 23.8103, lng: 90.4125 };

function trackingErrorMessageForCode(code: string, fallback: string, t: any): string {
  if (code === "FORBIDDEN") return t("tracking.errors.FORBIDDEN");
  if (code === "NOT_FOUND") return t("tracking.errors.NOT_FOUND");
  return fallback;
}

function resolveTrackingErrorMessage(err: unknown, fallback: string, t: any): string {
  if (err instanceof AuthApiError) {
    return trackingErrorMessageForCode(err.code, fallback, t);
  }
  return fallback;
}

export function TrackPickupPanel({
  pickupSummary,
  onCompleted,
}: {
  pickupSummary: PickupRequestSummary;
  onCompleted?: () => void;
}) {
  const t = useTranslations("pickups");
  const tCats = useTranslations("wasteCategories");
  const [loadState, setLoadState] = React.useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [status, setStatus] = React.useState<PickupStatus>(pickupSummary.status);
  const [pickupDetail, setPickupDetail] = React.useState<PickupRequestDetail | null>(null);
  const [collectorLocation, setCollectorLocation] = React.useState<CollectorLocation | null>(null);
  const [pickupLocation, setPickupLocation] = React.useState<{ lat: number; lng: number } | null>(null);
  const [collector, setCollector] = React.useState<TrackedCollector | null>(null);
  const [routeInfo, setRouteInfo] = React.useState<{ distance: string; duration: string } | null>(null);
  const [routeQueue, setRouteQueue] = React.useState<{ queuePosition: number; stopsRemaining: number } | null>(null);

  // The collector's client only shares live location while actively driving
  // (EN_ROUTE) — once they arrive it stops, so any route/ETA computed from
  // collectorLocation would otherwise stay frozen on stale "still traveling"
  // numbers forever. Only trust it while they're actually en route.
  const isTraveling = status === "EN_ROUTE";

  React.useEffect(() => {
    if (!isTraveling) setRouteInfo(null);
  }, [isTraveling]);

  React.useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setLoadError(null);

    getPickupTracking(pickupSummary.id)
      .then((tracking) => {
        if (cancelled) return;
        setStatus(tracking.status);
        setCollectorLocation(tracking.collectorLocation);
        setPickupLocation(tracking.pickupLocation);
        setCollector(tracking.collector);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(resolveTrackingErrorMessage(err, t("tracking.errors.loadGeneric"), t));
        setLoadState("error");
      });

    getPickupDetail(pickupSummary.id)
      .then((res) => {
        if (!cancelled) setPickupDetail(res.pickup);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pickupSummary.id]);

  React.useEffect(() => {
    if (status === "VERIFYING_WEIGHTS" || status === "COMPLETED") {
      getPickupDetail(pickupSummary.id)
        .then((res) => setPickupDetail(res.pickup))
        .catch(() => {});
    }
  }, [status, pickupSummary.id]);

  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleJoined(payload: PickupJoinedPayload) {
      if (payload.pickupRequestId !== pickupSummary.id) return;
    }

    function handleLocation(payload: PickupLocationPayload) {
      if (payload.pickupRequestId !== pickupSummary.id) return;
      setCollectorLocation({ lat: payload.lat, lng: payload.lng, updatedAt: payload.updatedAt });
    }

    function handleStatus(payload: PickupStatusPayload) {
      if (payload.pickupRequestId !== pickupSummary.id) return;
      setStatus(payload.status);
      setRouteQueue(
        payload.queuePosition != null && payload.stopsRemaining != null
          ? { queuePosition: payload.queuePosition, stopsRemaining: payload.stopsRemaining }
          : null,
      );
      if (payload.status === "COMPLETED") {
        onCompleted?.();
      }
    }

    function handleError(payload: PickupErrorPayload) {
      if (payload.event !== PICKUP_JOIN_EVENT) return;
      if (payload.pickupRequestId && payload.pickupRequestId !== pickupSummary.id) return;
      setLoadError(
        trackingErrorMessageForCode(
          payload.error.code,
          t("tracking.errors.connectGeneric"),
          t
        ),
      );
      setLoadState("error");
    }

    socket.on(PICKUP_JOINED_EVENT, handleJoined);
    socket.on(PICKUP_LOCATION_EVENT, handleLocation);
    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    socket.on(PICKUP_ERROR_EVENT, handleError);

    socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: pickupSummary.id });

    return () => {
      socket.off(PICKUP_JOINED_EVENT, handleJoined);
      socket.off(PICKUP_LOCATION_EVENT, handleLocation);
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
      socket.off(PICKUP_ERROR_EVENT, handleError);
    };
  }, [pickupSummary.id, onCompleted]);

  if (loadState === "loading") {
    return (
      <div className="py-8 text-center text-sm font-medium text-neutral-400">{t("tracking.loading")}</div>
    );
  }

  if (loadState === "error") {
    return <ErrorBanner className="mt-4">{loadError}</ErrorBanner>;
  }

  // Nothing to map yet (collector hasn't started the route) — the collector's
  // contact details live in the card header above, so give chat the full space
  // here instead of an idle "waiting" placeholder.
  if (status === "ASSIGNED" && collector) {
    return (
      <div className="mt-6 pt-6 border-t border-neutral-100 flex flex-col gap-5 animate-slide-up">
        {routeQueue && (
          <div className="p-4 bg-blue-50 text-blue-700 rounded-xl text-sm font-medium border border-blue-100/50 flex items-center gap-3">
            <Icon icon={Navigation} size="sm" className="text-blue-500" />
            {t("tracking.queueStatus", { queuePosition: routeQueue.queuePosition, stopsRemaining: routeQueue.stopsRemaining })}
          </div>
        )}

        <div className="flex-1 flex flex-col bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden min-h-[400px]">
          <ChatWidget
            targetUserId={collector.id}
            targetUserName={collector.fullName}
            isActive={true}
            showHeader={false}
            className="flex-1 border-0 rounded-none h-full"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 pt-6 border-t border-neutral-100 flex flex-col xl:flex-row gap-6 animate-slide-up">

      {/* Left Pane (40%): Chat & Status */}
      <div className="flex-1 flex flex-col gap-5 min-w-0">

        {status === "ASSIGNED" && routeQueue && (
          <div className="p-4 bg-blue-50 text-blue-700 rounded-xl text-sm font-medium border border-blue-100/50 flex items-center gap-3">
            <Icon icon={Navigation} size="sm" className="text-blue-500" />
            {t("tracking.queueStatus", { queuePosition: routeQueue.queuePosition, stopsRemaining: routeQueue.stopsRemaining })}
          </div>
        )}

        {status === "CANCELLED" && (
          <div className="flex flex-col items-center gap-3 py-8 text-center bg-red-50 rounded-2xl border border-red-100 shadow-sm">
            <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center text-red-500">
              <Icon icon={Ban} size="md" />
            </div>
            <p className="text-sm font-bold text-red-800">{t("tracking.pickupCancelled")}</p>
          </div>
        )}

        {status === "VERIFYING_WEIGHTS" && pickupDetail && (
          <div className="p-5 bg-white rounded-2xl border border-emerald-500 shadow-lg shadow-emerald-500/10">
            <div className="flex items-center gap-2 mb-3">
              <Icon icon={CheckCircle2} size="sm" className="text-emerald-500" />
              <h3 className="text-base font-bold text-neutral-900">{t("tracking.verifyWeights")}</h3>
            </div>
            <p className="text-sm text-neutral-600 mb-4">
              {t("tracking.verifyWeightsDesc")}
            </p>
            <div className="flex flex-col gap-2 bg-neutral-50 rounded-xl p-4 border border-neutral-100">
              {pickupDetail.items.map(item => {
                 const bid = pickupDetail.bidAmountsPerKg?.[item.category] ?? 0;
                 const total = item.exactWeightKg ? item.exactWeightKg * bid : 0;
                  return (
                    <div key={item.category} className="flex justify-between items-center text-sm">
                      <span className="text-neutral-600 font-medium">
                        {tCats(`${item.category}.label`)} <span className="text-neutral-400 text-xs ml-1">({item.exactWeightKg}kg x ৳{bid})</span>
                      </span>
                      <span className="font-bold text-neutral-900">৳{total.toLocaleString("en-US")}</span>
                    </div>
                 )
              })}
              <div className="flex justify-between text-base font-bold border-t border-neutral-200 pt-3 mt-2">
                <span>{t("tracking.totalEarned")}</span>
                <span className="text-emerald-600">
                  ৳{pickupDetail.items.reduce((sum, item) => sum + ((item.exactWeightKg || 0) * (pickupDetail.bidAmountsPerKg?.[item.category] || 0)), 0).toLocaleString("en-US")}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-4">
              <Button variant="secondary" onClick={() => getTrackingSocket().emit(PICKUP_REJECT_WEIGHTS_EVENT, { pickupRequestId: pickupSummary.id })} className="rounded-full">
                {t("tracking.reject")}
              </Button>
              <Button variant="primary" onClick={() => getTrackingSocket().emit(PICKUP_ACCEPT_WEIGHTS_EVENT, { pickupRequestId: pickupSummary.id })} className="rounded-full bg-emerald-600 hover:bg-emerald-700">
                {t("tracking.acceptComplete")}
              </Button>
            </div>
          </div>
        )}

        {collector && status !== "COMPLETED" && status !== "CANCELLED" && status !== "VERIFYING_WEIGHTS" && (
          <div className="flex-1 flex flex-col bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden min-h-[400px]">
            <ChatWidget
              targetUserId={collector.id}
              targetUserName={collector.fullName}
              isActive={true}
              showHeader={false}
              className="flex-1 border-0 rounded-none h-full"
            />
          </div>
        )}
      </div>

      {/* Right Pane (60%): Immersive Map */}
      <div className="w-full xl:w-[55%] shrink-0 flex flex-col">
        {status === "ASSIGNED" && (
          <div className="relative h-[400px] xl:h-full min-h-[400px] rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100 shadow-sm flex flex-col items-center justify-center gap-3 text-center px-8">
            <Icon icon={Clock} size="md" className="text-neutral-400" />
            <p className="text-sm font-medium text-neutral-500 max-w-xs">{t("tracking.awaitingRouteStart")}</p>
          </div>
        )}

        {status !== "COMPLETED" && status !== "CANCELLED" && status !== "ASSIGNED" && (
          <div className="relative h-[400px] xl:h-full min-h-[400px] rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100 shadow-sm">
            <Map
              center={(isTraveling ? collectorLocation : pickupLocation ?? collectorLocation) ?? DHAKA_FALLBACK_CENTER}
              marker={collectorLocation ? { ...collectorLocation, label: "Collector" } : undefined}
              routeOrigin={isTraveling ? collectorLocation ?? undefined : undefined}
              routeDestination={isTraveling ? pickupLocation ?? undefined : undefined}
              onRouteCalculated={setRouteInfo}
              className="h-full w-full border-0 rounded-none shadow-none grayscale-[10%]"
            />

            {/* Elegant Map Overlay */}
            {!isTraveling ? (
              <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md rounded-xl px-4 py-3 shadow-lg border border-neutral-200/50 flex items-center gap-2">
                <Icon icon={CheckCircle2} size="sm" className="text-emerald-500" />
                <span className="text-xs font-bold text-neutral-700">{t("tracking.collectorArrived")}</span>
              </div>
            ) : routeInfo ? (
              <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md rounded-xl p-4 shadow-lg border border-neutral-200/50 flex flex-col gap-1 min-w-[140px]">
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">{t("tracking.eta")}</span>
                <span className="text-2xl font-black text-neutral-900 leading-none">{routeInfo.duration}</span>
                <div className="flex items-center text-xs font-medium text-neutral-500 mt-1">
                  <Icon icon={Navigation} size="sm" className="mr-1" />
                  {routeInfo.distance}
                </div>
              </div>
            ) : !collectorLocation && (
              <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md rounded-xl px-4 py-3 shadow-lg border border-neutral-200/50 flex items-center gap-2">
                <Icon icon={Clock} size="sm" className="text-neutral-400 animate-spin-slow" />
                <span className="text-xs font-bold text-neutral-600">{t("tracking.waitingForLocation")}</span>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
