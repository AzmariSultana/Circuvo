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
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useCursorPagination } from "@/hooks/useCursorPagination";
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
import { PICKUP_STATUS_TONE, usePickupStatusLabel } from "@/lib/pickupStatus";
import { cn } from "@/lib/utils";
import { useTranslations } from 'next-intl';

export default function MyPickupsView() {
  const t = useTranslations('pickups');
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const fetchPage = React.useCallback((cursor: string | undefined) => listPickups({ cursor }), []);
  const {
    items: pickups,
    setItems: setPickups,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error,
  } = useCursorPagination(fetchPage);
  const loadState: "loading" | "ready" | "error" = isInitialLoading ? "loading" : error ? "error" : "ready";
  const loadError = error ? t('history.loadError') : null;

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
  }, [pickups, statusFilter, searchQuery, PICKUP_STATUS_LABEL]);

  // Statistics
  const historicalPickups = pickups.filter(p => p.status === "COMPLETED" || p.status === "CANCELLED");
  const totalRequests = historicalPickups.length;
  const completedCount = historicalPickups.filter(p => p.status === "COMPLETED").length;
  const cancelledCount = historicalPickups.filter(p => p.status === "CANCELLED").length;



  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t('history.title')}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t('history.subtitle')}
          </p>
        </div>
      </div>

      {loadState === "loading" && (
        <Card className="text-center p-12">
          <p className="text-body-sm text-neutral-500">{t('history.loading')}</p>
        </Card>
      )}

      {loadState === "error" && <ErrorBanner>{loadError}</ErrorBanner>}

      {loadState === "ready" && pickups.length === 0 && (
        <Card className="flex flex-col items-center justify-center p-12 text-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none min-h-[300px] mt-8">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mb-4">
            <Icon icon={ClipboardList} size="lg" aria-hidden />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-900 mb-2">{t('history.empty.title')}</h3>
            <p className="text-sm text-neutral-500 max-w-sm mx-auto">
              {t('history.empty.description')}
            </p>
          </div>
          <Button href="/dashboard/analyze" className="mt-6 px-8 bg-emerald-600 hover:bg-emerald-700 text-white">{t('history.empty.action')}</Button>
        </Card>
      )}

      {loadState === "ready" && pickups.length > 0 && (
        <div className="flex flex-col gap-4 w-full">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-neutral-800 rounded-md p-4 flex flex-col justify-center h-[85px] hover:bg-[#F8FAFC] transition-colors">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t('history.stats.total')}</p>
              <p className="text-xl font-bold text-[#0F172A] leading-none">{totalRequests}</p>
            </div>
            <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 rounded-md p-4 flex flex-col justify-center h-[85px] hover:bg-[#F8FAFC] transition-colors">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t('history.stats.completed')}</p>
              <p className="text-xl font-bold text-[#0F172A] leading-none">{completedCount}</p>
            </div>
            <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-red-500 rounded-md p-4 flex flex-col justify-center h-[85px] hover:bg-[#F8FAFC] transition-colors">
              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t('history.stats.cancelled')}</p>
              <p className="text-xl font-bold text-[#0F172A] leading-none">{cancelledCount}</p>
            </div>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-white p-3 rounded-md shadow-sm border border-[#E2E8F0] w-full">
            <select 
              value={statusFilter} 
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#1E293B] font-bold uppercase tracking-wide rounded px-3 py-2 outline-none focus:border-primary-500 w-full sm:w-[200px] shrink-0"
            >
              <option value="ALL">{t('history.filters.allStatuses')}</option>
              <option value="COMPLETED">{t('history.filters.completed')}</option>
              <option value="CANCELLED">{t('history.filters.cancelled')}</option>
            </select>
            <div className="relative w-full sm:w-[360px] shrink-0">
              <Icon icon={Search} size="sm" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input 
                type="text" 
                placeholder={t('history.filters.searchPlaceholder')}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#1E293B] font-medium rounded pl-10 pr-3 py-2 outline-none focus:border-primary-500 w-full placeholder:text-[#94A3B8]"
              />
            </div>
          </div>

          {/* List */}
          {filteredPickups.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center bg-[#F8FAFC] rounded-md border border-dashed border-[#E2E8F0] min-h-[200px]">
              <Search className="w-8 h-8 text-[#94A3B8] mb-4" />
              <h3 className="text-[14px] font-bold text-[#0F172A] mb-1">{t('history.noMatches.title')}</h3>
              <p className="text-[11px] text-[#64748B]">
                {t('history.noMatches.description')}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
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
                  onRefresh={() => reload()}
                />
              ))}
            </div>
          )}
          {hasMore && (
            <div className="flex justify-center mt-6">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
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
            void reload();
          }}
        />
      )}
    </div>
    </PageContainer>
  );
}
