"use client";

import * as React from "react";
import { SaleCard } from "@/components/household/SaleCard";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { getTrackingSocket, PICKUP_JOIN_EVENT, PICKUP_STATUS_EVENT, type PickupStatusPayload } from "@/lib/socket";
import { useTranslations } from "next-intl";

export function ActiveSalesSection() {
  const t = useTranslations("activePickupsPage");
  const [pickups, setPickups] = React.useState<PickupRequestSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const [receiptModalPickupId, setReceiptModalPickupId] = React.useState<string | null>(null);
  const [ratingModalPickupId, setRatingModalPickupId] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    try {
      const data = await listPickups();
      setPickups(data.items);
    } catch (err) {
      console.error("Failed to load pickups", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Global socket listener
  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleStatus(payload: PickupStatusPayload) {
      setPickups((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          if (p.id === payload.pickupRequestId && p.status !== payload.status) {
            changed = true;
            return { ...p, status: payload.status };
          }
          return p;
        });

        if (changed && payload.status === "COMPLETED") {
          setRatingModalPickupId(payload.pickupRequestId);
        }
        
        return changed ? next : prev;
      });
    }

    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
    };
  }, []);

  // Join the tracking room for all active pickups
  React.useEffect(() => {
    const socket = getTrackingSocket();
    const activePickupList = pickups.filter((p) => p.status !== "COMPLETED" && p.status !== "CANCELLED");
    
    activePickupList.forEach((p) => {
      socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: p.id });
    });
  }, [pickups]);

  const activePickups = React.useMemo(() => {
    return pickups.filter((p) => !["COMPLETED", "CANCELLED"].includes(p.status));
  }, [pickups]);

  return (
    <div className="flex flex-col gap-4">

      {isLoading ? (
        <p className="rounded-2xl bg-white p-6 text-center text-[17px] text-neutral-600">{t("loadingLiveData")}</p>
      ) : activePickups.length > 0 ? (
        <div className="flex flex-col gap-4">
          {activePickups.map((pickup) => (
            <SaleCard key={pickup.id} pickup={pickup} onChanged={() => void fetchData()} />
          ))}
        </div>
      ) : (
        // The page header already has the "Sell" button — no second one here.
        <p className="rounded-2xl bg-white p-6 text-[17px] leading-relaxed text-neutral-700">{t("emptyDescription")}</p>
      )}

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
