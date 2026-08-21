"use client";

import * as React from "react";
import { ClipboardList, Activity } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { LivePickupTrackerCard } from "@/components/LivePickupTrackerCard";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { getTrackingSocket, PICKUP_JOIN_EVENT, PICKUP_STATUS_EVENT, type PickupStatusPayload } from "@/lib/socket";

export default function ActivePickupsPage() {
  const [pickups, setPickups] = React.useState<PickupRequestSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const [receiptModalPickupId, setReceiptModalPickupId] = React.useState<string | null>(null);
  const [ratingModalPickupId, setRatingModalPickupId] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    try {
      const data = await listPickups();
      setPickups(data.pickups);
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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title="Active Pickups" 
        subtitle="Monitor your ongoing requests, view real-time collector locations, and manage your pickups seamlessly." 
      />

      {isLoading ? (
        <Card className="flex h-48 items-center justify-center rounded-xl bg-white shadow-sm border border-neutral-200">
          <p className="text-sm font-medium text-neutral-400 animate-pulse">Loading live data…</p>
        </Card>
      ) : activePickups.length > 0 ? (
        <div className="flex flex-col gap-6">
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
        <Card className="flex flex-col items-center justify-center p-12 text-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none min-h-[300px]">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
            <Icon icon={ClipboardList} size="lg" aria-hidden />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-900 mb-2">No active pickups</h3>
            <p className="text-sm text-neutral-500 max-w-sm mx-auto">
              You don't have any in-progress pickups right now.
            </p>
          </div>
          <Button href="/dashboard/pickups/new" className="mt-6 px-8 bg-emerald-600 hover:bg-emerald-700 text-white">
            Request a pickup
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
    </PageContainer>
  );
}
