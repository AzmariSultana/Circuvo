"use client";

import * as React from "react";
import { SaleCard } from "@/components/household/SaleCard";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ReceiptModal } from "@/components/ReceiptModal";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { getTrackingSocket, PICKUP_JOIN_EVENT, PICKUP_STATUS_EVENT, type PickupStatusPayload } from "@/lib/socket";
import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";

export function ActiveSalesSection() {
  const t = useTranslations("activePickupsPage");
  const tPast = useTranslations("pastSales");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [pickups, setPickups] = React.useState<PickupRequestSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [receiptModalPickupId, setReceiptModalPickupId] = React.useState<string | null>(null);
  const [ratingModalPickupId, setRatingModalPickupId] = React.useState<string | null>(null);
  const openedRatingIdsRef = React.useRef<Set<string>>(new Set());

  const openRatingModalOnce = React.useCallback((pickupId: string) => {
    if (openedRatingIdsRef.current.has(pickupId)) return;
    openedRatingIdsRef.current.add(pickupId);
    setRatingModalPickupId((prev) => prev ?? pickupId);
  }, []);

  const fetchData = React.useCallback(async () => {
    try {
      const data = await listPickups();
      setPickups(data.items);
      setLoadError(null);
    } catch (err) {
      setLoadError(resolveApiError(err, tErrors, tFields, tPast("loadError")));
    } finally {
      setIsLoading(false);
    }
  }, [tPast, tErrors, tFields]);

  React.useEffect(() => {
    let cancelled = false;
    listPickups()
      .then((data) => {
        if (!cancelled) {
          setPickups(data.items);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(resolveApiError(err, tErrors, tFields, tPast("loadError")));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tPast, tErrors, tFields]);

  // Global socket listener
  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleStatus(payload: PickupStatusPayload) {
      let shouldOpenRating = false;
      let shouldRefreshPickups = false;
      setPickups((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          if (p.id !== payload.pickupRequestId) return p;
          const statusChanged = p.status !== payload.status;
          const verifiedChanged =
            payload.handoverVerified !== undefined && payload.handoverVerified !== p.handoverVerified;
          const photosChanged = payload.scalePhotoUrls !== undefined;
          const rejectionChanged =
            payload.weightRejectionCount !== undefined && payload.weightRejectionCount !== p.weightRejectionCount;
          const reasonChanged =
            payload.lastWeightRejectionReason !== undefined &&
            payload.lastWeightRejectionReason !== p.lastWeightRejectionReason;
          if (!statusChanged && !verifiedChanged && !photosChanged && !rejectionChanged && !reasonChanged) {
            return p;
          }

          changed = true;
          if (statusChanged && payload.status === "COMPLETED" && !p.hasRating) {
            shouldOpenRating = true;
          }
          if (
            (statusChanged && (payload.status === "ARRIVED" || payload.status === "VERIFYING_WEIGHTS")) ||
            verifiedChanged
          ) {
            shouldRefreshPickups = true;
          }
          return {
            ...p,
            status: payload.status,
            ...(payload.handoverVerified !== undefined ? { handoverVerified: payload.handoverVerified } : {}),
            ...(payload.scalePhotoUrls !== undefined ? { scalePhotoUrls: payload.scalePhotoUrls } : {}),
            ...(payload.hasPayment !== undefined ? { hasPayment: payload.hasPayment } : {}),
            ...(payload.weightRejectionCount !== undefined
              ? { weightRejectionCount: payload.weightRejectionCount }
              : {}),
            ...(payload.lastWeightRejectionReason !== undefined
              ? { lastWeightRejectionReason: payload.lastWeightRejectionReason }
              : {}),
          };
        });

        return changed ? next : prev;
      });
      if (shouldRefreshPickups) {
        void fetchData();
      }
      if (shouldOpenRating) {
        openRatingModalOnce(payload.pickupRequestId);
      }
    }

    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
    };
  }, [fetchData, openRatingModalOnce]);

  // Join the tracking room once per active pickup and re-join on socket reconnect.
  const joinedRoomsRef = React.useRef<Set<string>>(new Set());
  const activePickupIdsKey = React.useMemo(
    () =>
      pickups
        .filter((p) => p.status !== "COMPLETED" && p.status !== "CANCELLED")
        .map((p) => p.id)
        .join(","),
    [pickups],
  );

  React.useEffect(() => {
    const socket = getTrackingSocket();
    const activeIds = activePickupIdsKey ? activePickupIdsKey.split(",") : [];
    const activeSet = new Set(activeIds);

    for (const id of joinedRoomsRef.current) {
      if (!activeSet.has(id)) joinedRoomsRef.current.delete(id);
    }

    const joinPending = () => {
      for (const id of activeIds) {
        if (!joinedRoomsRef.current.has(id)) {
          joinedRoomsRef.current.add(id);
          socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: id });
        }
      }
    };

    const handleReconnect = () => {
      joinedRoomsRef.current.clear();
      joinPending();
    };

    joinPending();
    socket.on("connect", handleReconnect);
    return () => {
      socket.off("connect", handleReconnect);
    };
  }, [activePickupIdsKey]);

  const activePickups = React.useMemo(() => {
    return pickups.filter((p) => !["COMPLETED", "CANCELLED"].includes(p.status));
  }, [pickups]);

  return (
    <div className="flex flex-col gap-4">
      {loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-200 bg-white p-4">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              if (pickups.length === 0) setIsLoading(true);
              void fetchData();
            }}
            className="min-h-[48px] self-start rounded-lg border-2 border-primary-700 px-4 text-[16px] font-semibold text-primary-800 hover:bg-primary-50"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-label={t("loadingLiveData")} className="flex flex-col gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="grid grid-cols-1 gap-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:grid-cols-12 animate-pulse">
              <div className="space-y-3 lg:col-span-4">
                <div className="h-4 w-[112px] rounded bg-neutral-200" />
                <div className="h-6 w-[192px] rounded bg-neutral-200" />
                <div className="h-24 w-full rounded-xl bg-neutral-100" />
              </div>
              <div className="h-[160px] rounded-xl bg-neutral-100 lg:col-span-8" />
            </div>
          ))}
        </div>
      ) : activePickups.length > 0 ? (
        <div className="flex flex-col gap-5">
          {activePickups.map((pickup) => (
            <SaleCard
              key={pickup.id}
              pickup={pickup}
              onChanged={() => void fetchData()}
              onCompleted={(pickupId) => openRatingModalOnce(pickupId)}
            />
          ))}
        </div>
      ) : !loadError ? (
        // The page header already has the "Sell" button - no second one here.
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF7F0] text-[#147D64]">
            <Truck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-body font-semibold text-neutral-900">{t("emptyDescription")}</p>
            <p className="mt-1 max-w-md text-body-sm text-neutral-600">{t("emptyHint")}</p>
          </div>
        </div>
      ) : null}

      {receiptModalPickupId && (
        <ReceiptModal 
          pickupId={receiptModalPickupId} 
          onClose={() => setReceiptModalPickupId(null)} 
          onRateCollector={() => {
            const id = receiptModalPickupId;
            setReceiptModalPickupId(null);
            setTimeout(() => setRatingModalPickupId(id), 0);
          }}
        />
      )}

      {ratingModalPickupId && (
        <CollectorRatingModal
          pickupId={ratingModalPickupId}
          onClose={() => setRatingModalPickupId(null)}
          onSuccess={() => {
            setRatingModalPickupId(null);
            void fetchData();
          }}
        />
      )}
    </div>
  );
}
