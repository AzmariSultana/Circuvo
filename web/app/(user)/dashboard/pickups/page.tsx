"use client";

import * as React from "react";
import { ClipboardList, Package, Calendar, MapPin, Truck, Search, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { WasteCategoryChip } from "@/components/WasteCategoryChip";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { InlineConfirm } from "@/components/InlineConfirm";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { CollectorRatingModal } from "@/components/CollectorRatingModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { StatusPill } from "@/components/StatusPill";
import { PickupCard } from "@/components/PickupCard";
import {
  getTrackingSocket,
  PICKUP_JOIN_EVENT,
  PICKUP_STATUS_EVENT,
  type PickupStatusPayload,
} from "@/lib/socket";
import { AuthApiError } from "@/lib/api/auth";
import {
  cancelPickupRequest,
  listPickups,
  formatEstimatedWeightRange,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { PICKUP_STATUS_TONE, PICKUP_STATUS_LABEL } from "@/lib/pickupStatus";
import { cn } from "@/lib/utils";

const cancelPickupErrorMessages: Record<string, string> = {
  INVALID_STATUS_TRANSITION:
    "This pickup can no longer be cancelled — its status changed (e.g. a collector may have already accepted it). The list below has been refreshed.",
  FORBIDDEN: "You're not able to cancel this pickup.",
  NOT_FOUND: "This pickup no longer exists. The list below has been refreshed.",
};

function resolveCancelPickupErrorMessage(err: unknown): string {
  if (err instanceof AuthApiError) {
    return cancelPickupErrorMessages[err.code] ?? "Couldn't cancel this pickup. Try again.";
  }
  return "Couldn't cancel this pickup. Try again.";
}

function formatPickupWindow(pickupDate: string): string {
  const start = new Date(pickupDate);
  const dateStr = start.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return `${dateStr}`;
}

type LoadState = "loading" | "ready" | "error";

export default function MyPickupsView() {
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [pickups, setPickups] = React.useState<PickupRequestSummary[]>([]);

  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [searchQuery, setSearchQuery] = React.useState("");

  const [expandedPickupId, setExpandedPickupId] = React.useState<string | null>(null);
  const [expandedView, setExpandedView] = React.useState<"offers" | "track" | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const openPickupId = urlParams.get("pickupId");
      const openView = urlParams.get("view");
      
      if (openPickupId && (openView === "offers" || openView === "track")) {
        setExpandedPickupId(openPickupId);
        setExpandedView(openView as "offers" | "track");
        
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  const [receiptModalPickupId, setReceiptModalPickupId] = React.useState<string | null>(null);
  const [ratingModalPickupId, setRatingModalPickupId] = React.useState<string | null>(null);

  const fetchPickups = React.useCallback((silent: boolean = false) => {
    if (!silent) {
      setLoadState("loading");
      setLoadError(null);
    }
    return listPickups()
      .then(({ pickups: rows }) => {
        setPickups(rows);
        if (!silent) {
          setLoadState("ready");
        }
      })
      .catch((err: unknown) => {
        if (!silent) {
          setLoadError(
            err instanceof AuthApiError
              ? "Couldn't load your pickups. Try refreshing the page."
              : "Something went wrong loading your pickups. Try refreshing the page.",
          );
          setLoadState("error");
        }
      });
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await fetchPickups();
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchPickups]);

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

        if (changed && payload.status === "VERIFYING_WEIGHTS") {
          setExpandedPickupId(payload.pickupRequestId);
          setExpandedView("track");
        }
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
    const activePickups = pickups.filter((p) => p.status !== "COMPLETED" && p.status !== "CANCELLED");
    
    activePickups.forEach((p) => {
      socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: p.id });
    });
  }, [pickups]);

  // Cancel pickup logic is now handled inside PickupCard

  // Derived filtered pickups
  const filteredPickups = React.useMemo(() => {
    const sorted = [...pickups].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return sorted.filter((p) => {
      if (p.isBulk) return false; // Force only Smart Pickups
      
      // Only show past (historical) pickups
      if (p.status !== "COMPLETED" && p.status !== "CANCELLED") return false;
      
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesId = p.id.toLowerCase().includes(query);
        const matchesAddress = (p.pickupFormattedAddress || "").toLowerCase().includes(query);
        const matchesMaterial = p.items.some(i => i.category.toLowerCase().includes(query));
        const matchesStatus = PICKUP_STATUS_LABEL[p.status].toLowerCase().includes(query);
        if (!matchesId && !matchesAddress && !matchesMaterial && !matchesStatus) return false;
      }
      return true;
    });
  }, [pickups, statusFilter, searchQuery]);

  // Statistics
  const smartPickupsOnly = pickups.filter(p => !p.isBulk);
  const historicalPickups = smartPickupsOnly.filter(p => p.status === "COMPLETED" || p.status === "CANCELLED");
  const totalRequests = historicalPickups.length;
  const completedCount = historicalPickups.filter(p => p.status === "COMPLETED").length;
  const cancelledCount = historicalPickups.filter(p => p.status === "CANCELLED").length;



  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title="Pickup History" 
        subtitle="View your completed and cancelled pickup requests." 
      />

      {loadState === "loading" && (
        <Card className="text-center p-12">
          <p className="text-body-sm text-neutral-500">Loading your pickups…</p>
        </Card>
      )}

      {loadState === "error" && <ErrorBanner>{loadError}</ErrorBanner>}

      {loadState === "ready" && pickups.length === 0 && (
        <Card className="flex flex-col items-center justify-center p-12 text-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none min-h-[300px] mt-8">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
            <Icon icon={ClipboardList} size="lg" aria-hidden />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-900 mb-2">No past pickups</h3>
            <p className="text-sm text-neutral-500 max-w-sm mx-auto">
              Your completed and cancelled pickups will appear here.
            </p>
          </div>
          <Button href="/dashboard/pickups/new" className="mt-6 px-8 bg-emerald-600 hover:bg-emerald-700 text-white">Request your first pickup</Button>
        </Card>
      )}

      {loadState === "ready" && pickups.length > 0 && (
        <div>
          {/* Stats Cards */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <Card className="p-4 bg-white border border-neutral-100 shadow-sm text-center">
              <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Total Pickups</p>
              <p className="text-3xl font-black text-neutral-900 mt-2">{totalRequests}</p>
            </Card>
            <Card className="p-4 bg-white border border-neutral-100 shadow-sm text-center">
              <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Completed</p>
              <p className="text-3xl font-black text-neutral-900 mt-2">{completedCount}</p>
            </Card>
            <Card className="p-4 bg-white border border-neutral-100 shadow-sm text-center">
              <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Cancelled</p>
              <p className="text-3xl font-black text-neutral-900 mt-2">{cancelledCount}</p>
            </Card>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8 w-full">
            <select 
              value={statusFilter} 
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-white border border-neutral-200 text-sm font-medium rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 w-full sm:w-[200px] shrink-0"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <div className="relative w-full sm:w-[360px] shrink-0">
              <Icon icon={Search} size="sm" className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input 
                type="text" 
                placeholder="Search material, ID, location..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="bg-white border border-neutral-200 text-sm font-medium rounded-xl pl-10 pr-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 w-full"
              />
            </div>
          </div>

          {/* List */}
          {filteredPickups.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-12 text-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none min-h-[200px]">
              <Icon icon={Search} size="lg" className="text-neutral-400 mb-4" />
              <h3 className="text-lg font-bold text-neutral-900 mb-1">No matches found</h3>
              <p className="text-sm text-neutral-500">
                Try adjusting your filters or search query.
              </p>
            </Card>
          ) : (
            <div className="flex flex-col gap-6">
              {filteredPickups.map((pickup) => (
                <PickupCard 
                  key={pickup.id}
                  pickup={pickup}
                  expandedView={expandedPickupId === pickup.id ? expandedView : null}
                  onToggleView={(view) => {
                    if (view) {
                      setExpandedPickupId(pickup.id);
                      setExpandedView(view);
                    } else {
                      setExpandedPickupId(null);
                      setExpandedView(null);
                    }
                  }}
                  onRate={(id) => setRatingModalPickupId(id)}
                  onReceipt={(id) => setReceiptModalPickupId(id)}
                  onRefresh={() => fetchPickups(true)}
                />
              ))}
            </div>
          )}
        </div>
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
            void fetchPickups(true);
          }}
        />
      )}
    </PageContainer>
  );
}
