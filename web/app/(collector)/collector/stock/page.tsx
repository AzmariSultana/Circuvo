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

interface CollectionHistoryItem {
  id: string;
  updatedAt: string;
  requester: { fullName: string };
  items: { category: string; exactWeightKg: number | null }[];
}

function StatusBadge({ status }: { status: HandoverRequest["status"] }) {
  if (status === "ACCEPTED") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
        Accepted
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
      Pending
    </span>
  );
}

export default function CollectorStockPage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [summary, setSummary] = useState<StockSummary | null>(null);
  const [hasPending, setHasPending] = useState(false);
  const [handovers, setHandovers] = useState<HandoverRequest[]>([]);
  const [collectionHistory, setCollectionHistory] = useState<CollectionHistoryItem[]>([]);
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
        if (stockRes.collectionHistory) {
          setCollectionHistory(stockRes.collectionHistory);
        }
      }
      if (handoversRes) {
        setHandovers(handoversRes.handovers);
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
    <PageContainer>
      <PageHeader
        title="Stock & Handover"
        subtitle="Manage your collected waste and request handovers to the government."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex items-start">
          <div className="p-3 bg-brand-50 text-brand-600 rounded-lg mr-4">
            <Archive className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-neutral-500 font-medium mb-1">Total Current Stock</p>
            <p className="text-2xl font-bold text-neutral-900">
              {summary?.totalCurrentStock.toFixed(2)} kg
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex items-start">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg mr-4">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-neutral-500 font-medium mb-1">Today's Collection</p>
            <p className="text-2xl font-bold text-neutral-900">
              {summary?.todayCollection.toFixed(2)} kg
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex items-start">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-lg mr-4">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-neutral-500 font-medium mb-1">This Week's Collection</p>
            <p className="text-2xl font-bold text-neutral-900">
              {summary?.thisWeekCollection.toFixed(2)} kg
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex items-start">
          <div className="p-3 bg-yellow-50 text-yellow-600 rounded-lg mr-4">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-neutral-500 font-medium mb-1">Pending Handover</p>
            <p className="text-2xl font-bold text-neutral-900">
              {summary?.pendingHandoverWeight.toFixed(2)} kg
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="text-lg font-semibold text-neutral-900">Current Stock by Material</h2>
            </div>
            
            {stock.length > 0 ? (
              <div className="divide-y divide-neutral-100">
                {stock.map((item) => (
                  <div key={item.id} className="flex justify-between items-center px-6 py-4">
                    <span className="font-medium text-neutral-700 capitalize">
                      {item.material.toLowerCase()}
                    </span>
                    <span className="text-neutral-900 font-semibold">{item.weightKg.toFixed(2)} kg</span>
                  </div>
                ))}
                <div className="flex justify-between items-center px-6 py-4 bg-neutral-50 font-bold">
                  <span>Total</span>
                  <span>{summary?.totalCurrentStock.toFixed(2)} kg</span>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-neutral-500">
                <Archive className="w-12 h-12 mx-auto mb-3 text-neutral-300" />
                <p>Your stock is currently empty.</p>
                <p className="text-sm mt-1">Complete pickups to build up your stock.</p>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="text-lg font-semibold text-neutral-900">Actions</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-neutral-600 mb-6">
                Ready to hand over your collected waste to the government facility? Submit a request here.
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                disabled={isRequesting || stock.length === 0 || hasPending}
                className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {isRequesting ? "Submitting..." : hasPending ? "Handover Pending" : "Request Handover"}
              </button>
              {hasPending && (
                <p className="text-xs text-center text-yellow-600 mt-3 font-medium">
                  You already have a pending handover request.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50 flex items-center">
            <History className="w-5 h-5 mr-2 text-neutral-500" />
            <h2 className="text-lg font-semibold text-neutral-900">Handover History</h2>
          </div>
          
          {handovers.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-6 py-3 font-medium text-neutral-500">Date</th>
                    <th className="px-6 py-3 font-medium text-neutral-500">Status</th>
                    <th className="px-6 py-3 font-medium text-neutral-500">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {handovers.map((h) => (
                    <tr key={h.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-6 py-4 text-neutral-700">
                        {format(new Date(h.createdAt), "MMM d, yyyy h:mm a")}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={h.status} />
                      </td>
                      <td className="px-6 py-4 text-neutral-600">
                        <div className="font-medium text-neutral-900 mb-1">{h.totalWeightKg.toFixed(2)} kg</div>
                        {h.status === "REJECTED" && h.rejectionReason && (
                          <p className="text-red-600 text-xs mt-1">Reason: {h.rejectionReason}</p>
                        )}
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        <div className="text-xs text-neutral-500 max-w-xs truncate" title={h.materials.map((m: any) => `${m.material}: ${m.weightKg}kg`).join(", ")}>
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
            <div className="p-8 text-center text-neutral-500">
              <p>You haven't requested any handovers yet.</p>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50 flex items-center">
            <Truck className="w-5 h-5 mr-2 text-neutral-500" />
            <h2 className="text-lg font-semibold text-neutral-900">Collection History</h2>
          </div>
          
          {collectionHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-6 py-3 font-medium text-neutral-500">Date</th>
                    <th className="px-6 py-3 font-medium text-neutral-500">Household</th>
                    <th className="px-6 py-3 font-medium text-neutral-500">Collected Items</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {collectionHistory.map((pickup) => (
                    <tr key={pickup.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-6 py-4 text-neutral-700">
                        {format(new Date(pickup.updatedAt), "MMM d, yyyy h:mm a")}
                      </td>
                      <td className="px-6 py-4 text-neutral-900 font-medium">
                        {pickup.requester?.fullName || "Unknown"}
                      </td>
                      <td className="px-6 py-4 text-neutral-600">
                        <div className="text-xs space-y-1">
                          {pickup.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between max-w-[150px]">
                              <span className="capitalize">{item.category?.toLowerCase()}</span>
                              <span className="font-medium text-neutral-900">{item.exactWeightKg?.toFixed(2) || 0} kg</span>
                            </div>
                          ))}
                        </div>
                        <div className="text-xs font-bold text-neutral-900 mt-2 pt-1 border-t border-neutral-100 max-w-[150px] flex justify-between">
                          <span>Total</span>
                          <span>{pickup.items.reduce((acc, i) => acc + (i.exactWeightKg || 0), 0).toFixed(2)} kg</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-neutral-500">
              <p>You haven't completed any pickups yet.</p>
            </div>
          )}
        </div></div>

      <Modal isOpen={isModalOpen} onClose={() => !isRequesting && setIsModalOpen(false)} title="Confirm Handover">
        <div className="py-2">
          <p className="text-neutral-600 text-sm mb-4">
            You are about to request a handover to the government facility with the following stock:
          </p>
          <div className="bg-neutral-50 rounded-lg p-4 border border-neutral-200 mb-6">
            <div className="space-y-3">
              {stock.map((item) => (
                <div key={item.id} className="flex justify-between items-center text-sm">
                  <span className="font-medium text-neutral-700 capitalize">{item.material.toLowerCase()}</span>
                  <span className="text-neutral-900 font-semibold">{item.weightKg.toFixed(2)} kg</span>
                </div>
              ))}
            </div>
            <div className="border-t border-neutral-200 mt-3 pt-3 flex justify-between items-center text-sm font-bold text-neutral-900">
              <span>Total Weight</span>
              <span>{summary?.totalCurrentStock.toFixed(2)} kg</span>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setIsModalOpen(false)}
              disabled={isRequesting}
              className="px-4 py-2 text-neutral-600 font-medium hover:bg-neutral-100 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleRequestHandover}
              disabled={isRequesting}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 flex items-center"
            >
              {isRequesting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </div>
      </Modal>

      {toastMessage && (
        <div className={`fixed bottom-4 right-4 px-4 py-3 rounded shadow-lg z-50 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 ${
          toastMessage.type === "error" ? "bg-red-600 text-white" : "bg-neutral-900 text-white"
        }`}>
          {toastMessage.message}
        </div>
      )}
    </PageContainer>
  );
}
