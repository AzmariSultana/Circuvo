"use client";

import * as React from "react";
import { ClipboardList, Activity } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { LivePickupTrackerCard } from "@/components/LivePickupTrackerCard";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { getTrackingSocket, PICKUP_JOIN_EVENT, PICKUP_STATUS_EVENT, type PickupStatusPayload } from "@/lib/socket";
import { useTranslations } from "next-intl";

export default function ActivePickupsPage() {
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
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header (Compact) */}
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      {isLoading ? (
        <Card className="flex h-48 items-center justify-center rounded-md bg-white shadow-sm border border-[#E2E8F0]">
          <p className="text-[12px] font-bold text-neutral-400 animate-pulse">{t("loadingLiveData")}</p>
        </Card>
      ) : activePickups.length > 0 ? (
        <div className="flex flex-col gap-4">
            {activePickups.map(pickup => (
            <LivePickupTrackerCard
              key={pickup.id}
              pickup={pickup}
              onRate={(id) => setRatingModalPickupId(id)}
              onReceipt={(id) => setReceiptModalPickupId(id)}
              onRefresh={fetchData}
            />
          ))}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center p-10 text-center bg-white border border-dashed border-[#CBD5E1] rounded-md shadow-none min-h-[300px]">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 mb-4">
            <Icon icon={ClipboardList} size="lg" aria-hidden />
          </div>
          <div>
            <h3 className="text-[14px] font-bold text-[#0F172A] mb-2">{t("emptyTitle")}</h3>
            <p className="text-[12px] text-[#64748B] max-w-sm mx-auto">
              {t("emptyDescription")}
            </p>
          </div>
          <Button href="/dashboard/analyze" className="mt-6 px-6 bg-primary-600 hover:bg-primary-700 text-white">
            {t("requestPickup")}
          </Button>
        </Card>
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
    </PageContainer>
  );
}
