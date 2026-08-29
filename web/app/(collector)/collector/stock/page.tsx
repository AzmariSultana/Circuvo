"use client";

import React, { useEffect, useState } from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Modal } from "@/components/Modal";
import { authFetch, readCsrfToken } from "@/lib/api/auth";
import { Package, CalendarDays, Archive, Clock, History, Truck } from "lucide-react";
import { format } from "date-fns";
import { getTrackingSocket, PICKUP_STATUS_EVENT, NOTIFICATION_RECEIVED_EVENT } from "@/lib/socket";

interface StockItem {
  id: string;
  material: string;
  weightKg: number;
}

interface StockSummary {
  totalCurrentStock: number;
  todayCollection: number;
  thisWeekCollection: number;
  pendingHandoverWeight: number;
}

interface HandoverRequest {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  totalWeightKg: number;
  materials: StockItem[];
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string;
}



function StatusBadge({ status }: { status: HandoverRequest["status"] }) {
  if (status === "ACCEPTED") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-100">
        Accepted
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-100">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-100">
      Pending
    </span>
  );
}

export default function CollectorStockPage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [summary, setSummary] = useState<StockSummary | null>(null);
  const [hasPending, setHasPending] = useState(false);
  const [handovers, setHandovers] = useState<HandoverRequest[]>([]);
  const [handoversEnabled, setHandoversEnabled] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error") => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [stockRes, handoversRes] = await Promise.all([
        authFetch<any>("/handovers/stock"),
        authFetch<any>("/handovers"),
      ]);

      if (stockRes) {
        setStock(stockRes.stock);
        setSummary(stockRes.summary);
        setHasPending(stockRes.hasPendingHandover);

      }
      if (handoversRes) {
        setHandovers(handoversRes.handovers);
        setHandoversEnabled(handoversRes.handoversEnabled ?? true);
      }
    } catch (error) {
      console.error(error);
      showToast("Failed to load stock data", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const socket = getTrackingSocket();

    const handleUpdate = () => {
      loadData();
    };

    socket.on(PICKUP_STATUS_EVENT, handleUpdate);
    socket.on(NOTIFICATION_RECEIVED_EVENT, handleUpdate);

    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleUpdate);
      socket.off(NOTIFICATION_RECEIVED_EVENT, handleUpdate);
    };
  }, []);

  const handleRequestHandover = async () => {
    if (!handoversEnabled) {
      showToast("Handover requests are currently disabled.", "error");
      return;
    }
    if (stock.length === 0) {
      showToast("You don't have any stock to hand over.", "error");
      return;
    }

    try {
      setIsRequesting(true);
      await authFetch<any>("/handovers", {
        method: "POST",
        headers: { "x-csrf-token": readCsrfToken() },
      });

      showToast("Handover request submitted successfully!", "success");
      setIsModalOpen(false);
      await loadData();
    } catch (error: any) {
      console.error(error);
      showToast(error.message || "Failed to submit request.", "error");
    } finally {
      setIsRequesting(false);
    }
  };

  if (isLoading && !summary) {
    return (
      <PageContainer>
        <div className="flex justify-center items-center h-64">
          <p className="text-neutral-500">Loading stock data...</p>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">Stock & Handover</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">Manage your collected waste and request handovers to the government.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
        {/* Total Current Stock */}
        <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-emerald-500 rounded-md p-4 flex flex-col justify-center h-[85px]">
          <div className="flex justify-between items-start mb-1">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Total Current Stock</p>
            <Archive className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="flex items-end gap-1.5 mb-1.5">
            <h3 className="text-xl font-bold text-[#0F172A] leading-none">{summary?.totalCurrentStock.toFixed(2)}</h3>
            <span className="text-[11px] font-bold text-[#64748B] mb-0.5">kg</span>
          </div>
        </div>

        {/* Today's Collection */}
        <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-sky-500 rounded-md p-4 flex flex-col justify-center h-[85px]">
          <div className="flex justify-between items-start mb-1">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Today's Collection</p>
            <Clock className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div className="flex items-end gap-1.5 mb-1.5">
            <h3 className="text-xl font-bold text-[#0F172A] leading-none">{summary?.todayCollection.toFixed(2)}</h3>
            <span className="text-[11px] font-bold text-[#64748B] mb-0.5">kg</span>
          </div>
        </div>

        {/* This Week's Collection */}
        <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-teal-500 rounded-md p-4 flex flex-col justify-center h-[85px]">
          <div className="flex justify-between items-start mb-1">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">This Week's Collection</p>
            <CalendarDays className="w-3.5 h-3.5 text-teal-500" />
          </div>
          <div className="flex items-end gap-1.5 mb-1.5">
            <h3 className="text-xl font-bold text-[#0F172A] leading-none">{summary?.thisWeekCollection.toFixed(2)}</h3>
            <span className="text-[11px] font-bold text-[#64748B] mb-0.5">kg</span>
          </div>
        </div>

        {/* Pending Handover */}
        <div className="bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-[#E2E8F0] border-t-2 border-t-amber-500 rounded-md p-4 flex flex-col justify-center h-[85px]">
          <div className="flex justify-between items-start mb-1">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Pending Handover</p>
            <Package className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="flex items-end gap-1.5 mb-1.5">
            <h3 className="text-xl font-bold text-[#0F172A] leading-none">{summary?.pendingHandoverWeight.toFixed(2)}</h3>
            <span className="text-[11px] font-bold text-[#64748B] mb-0.5">kg</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full">
        <div className="lg:col-span-2 flex flex-col">
          <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9]">
              <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">Current Stock by Material</h2>
            </div>

            {stock.length > 0 ? (
              <div className="divide-y divide-[#E2E8F0]">
                {stock.map((item) => (
                  <div key={item.id} className="flex justify-between items-center px-4 py-3">
                    <span className="text-[12px] font-bold text-[#475569] capitalize tracking-wide">
                      {item.material.toLowerCase()}
                    </span>
                    <span className="text-[12px] font-bold text-[#0F172A]">{item.weightKg.toFixed(2)} kg</span>
                  </div>
                ))}
                <div className="flex justify-between items-center px-4 py-3 bg-[#F8FAFC]">
                  <span className="text-[12px] font-bold text-[#0F172A] uppercase tracking-wide">Total</span>
                  <span className="text-[12px] font-bold text-[#0F172A]">{summary?.totalCurrentStock.toFixed(2)} kg</span>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center">
                <p className="text-[11px] text-[#64748B] italic">Your stock is currently empty. Complete pickups to build up your stock.</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col">
          <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden flex-1 flex flex-col">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9]">
              <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">Actions</h2>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-center items-center">
              <p className="text-[11px] text-[#475569] mb-4 text-center leading-relaxed">
                Ready to hand over your collected waste to the government facility? Submit a request here.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                disabled={isRequesting || stock.length === 0 || hasPending || !handoversEnabled}
                className="w-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-[11px] font-bold uppercase tracking-wide py-2.5 px-4 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {isRequesting ? "Submitting..." : hasPending ? "Handover Pending" : !handoversEnabled ? "Handover Disabled" : "Request Handover"}
              </button>
              {!handoversEnabled ? (
                <p className="text-[10px] text-red-600 mt-2 font-bold uppercase tracking-wider text-center">
                  Handover requests are currently disabled.
                </p>
              ) : hasPending && (
                <p className="text-[10px] text-amber-600 mt-2 font-bold uppercase tracking-wider text-center">
                  You already have a pending handover request.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="w-full">
        <div className="bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center">
            <History className="w-3.5 h-3.5 mr-1.5 text-[#64748B]" />
            <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">Handover History</h2>
          </div>

          {handovers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-4 py-2 font-bold text-[#64748B] text-[10px] uppercase tracking-widest">Date</th>
                    <th className="px-4 py-2 font-bold text-[#64748B] text-[10px] uppercase tracking-widest">Status</th>
                    <th className="px-4 py-2 font-bold text-[#64748B] text-[10px] uppercase tracking-widest">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {handovers.map((h) => (
                    <tr key={h.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-4 py-3 text-[11px] text-[#475569] font-medium">
                        {format(new Date(h.createdAt), "MMM d, yyyy")} <span className="text-[#94A3B8]">{format(new Date(h.createdAt), "h:mm a")}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={h.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[11px] font-bold text-[#0F172A] mb-0.5">{h.totalWeightKg.toFixed(2)} kg</div>
                        {h.status === "REJECTED" && h.rejectionReason && (
                          <p className="text-[10px] font-bold text-red-600 mt-1">Reason: {h.rejectionReason}</p>
                        )}
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        <div className="text-[10px] text-[#64748B] max-w-xs truncate" title={h.materials.map((m: any) => `${m.material}: ${m.weightKg}kg`).join(", ")}>
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {h.materials.map((m: any) => `${m.material} (${m.weightKg}kg)`).join(", ")}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-[#64748B]">
              <p className="text-[11px] italic">You haven't requested any handovers yet.</p>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => !isRequesting && setIsModalOpen(false)} title="Confirm Handover">
        <div className="py-1">
          <p className="text-[#64748B] text-[12px] font-medium mb-3">
            You are about to request a handover to the government facility with the following stock:
          </p>
          <div className="bg-[#F8FAFC] rounded-md p-4 border border-[#E2E8F0] mb-4">
            <div className="space-y-2">
              {stock.map((item) => (
                <div key={item.id} className="flex justify-between items-center text-[12px]">
                  <span className="font-bold text-[#475569] capitalize">{item.material.toLowerCase()}</span>
                  <span className="text-[#0F172A] font-bold">{item.weightKg.toFixed(2)} kg</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#E2E8F0] mt-3 pt-3 flex justify-between items-center text-[12px] font-bold text-[#0F172A]">
              <span>Total Weight</span>
              <span>{summary?.totalCurrentStock.toFixed(2)} kg</span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsModalOpen(false)}
              disabled={isRequesting}
              className="px-4 py-2 text-[#64748B] text-[11px] font-bold uppercase tracking-wide hover:bg-[#F1F5F9] rounded transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleRequestHandover}
              disabled={isRequesting}
              className="px-4 py-2 bg-role-collector-500 hover:bg-role-collector-700 text-white text-[11px] font-bold uppercase tracking-wide rounded transition-colors disabled:opacity-50 flex items-center"
            >
              {isRequesting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </div>
      </Modal>

      {toastMessage && (
        <div className={`fixed bottom-4 right-4 px-4 py-3 rounded shadow-lg z-50 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 ${toastMessage.type === "error" ? "bg-red-600 text-white" : "bg-neutral-900 text-white"
          }`}>
          {toastMessage.message}
        </div>
      )}
    </PageContainer>
  );
}
