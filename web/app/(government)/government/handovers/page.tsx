"use client";

import React, { useEffect, useState } from "react";
import { authFetch, readCsrfToken, AuthApiError } from "@/lib/api/auth";
import { format } from "date-fns";
import { Archive, CheckCircle, XCircle, ShieldOff } from "lucide-react";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";

interface CollectorProfile {
  serviceArea: string | null;
}

interface Collector {
  id: string;
  fullName: string | null;
  collectorProfile: CollectorProfile | null;
}

interface HandoverRequest {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  totalWeightKg: number;
  materials: { material: string; weightKg: number }[];
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string;
  collector: Collector;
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

export default function GovernmentHandoversPage() {
  const [handovers, setHandovers] = useState<HandoverRequest[]>([]);
  const [isDisabled, setIsDisabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error") => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await authFetch<any>("/handovers");
      if (res) {
        setHandovers(res.handovers);
      }
    } catch (error) {
      if (error instanceof AuthApiError && error.code === "COLLECTOR_DETAILS_DISABLED") {
        setIsDisabled(true);
      } else {
        console.error(error);
        showToast("Failed to load handovers", "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAccept = async () => {
    if (!acceptingId) return;
    
    try {
      setIsSubmitting(true);
      await authFetch<any>(`/handovers/${acceptingId}/accept`, { 
        method: "POST",
        headers: { "x-csrf-token": readCsrfToken() }
      });
      showToast("Handover accepted", "success");
      setAcceptingId(null);
      await loadData();
    } catch (error: any) {
      console.error(error);
      showToast(error.message || "Failed to accept", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingId || !rejectionReason.trim()) {
      showToast("Rejection reason is required", "error");
      return;
    }

    try {
      setIsSubmitting(true);
      await authFetch<any>(`/handovers/${rejectingId}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: rejectionReason }),
        headers: { "x-csrf-token": readCsrfToken() }
      });
      showToast("Handover rejected", "success");
      setRejectingId(null);
      setRejectionReason("");
      await loadData();
    } catch (error: any) {
      console.error(error);
      showToast(error.message || "Failed to reject", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#E2E8F0] border-t-[#166534] rounded-full animate-spin" />
        <p className="text-[#475569] text-sm font-medium">Loading handovers...</p>
      </div>
    );
  }

  if (isDisabled) {
    return (
      <div className="space-y-4 animate-slide-up bg-[#F1F5F9] -m-4 md:-m-6 p-4 md:p-5 rounded-3xl min-h-[calc(100vh-4rem)]">
        <PageHeader
          title="Collector Handovers"
          subtitle="Review and process waste handovers submitted by collectors."
        />
        <Card className="p-10 bg-white border border-[#E2E8F0] shadow-sm flex flex-col items-center text-center gap-3">
          <div className="p-3 rounded-full bg-[#F1F5F9] text-[#64748B]">
            <ShieldOff size={22} />
          </div>
          <h3 className="text-base font-bold text-[#0F172A]">Handovers are currently unavailable</h3>
          <p className="text-sm text-[#64748B] max-w-md">
            The admin has turned off collector details for government accounts, which also disables the handover
            workflow. Contact your platform admin if you need access restored.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-slide-up bg-[#F1F5F9] -m-4 md:-m-6 p-4 md:p-5 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Collector Handovers"
        subtitle="Review and process waste handovers submitted by collectors."
      />

      <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm overflow-hidden flex flex-col">
        {handovers.length > 0 ? (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-[#64748B] uppercase bg-white border-b border-[#F1F5F9]">
                <tr>
                  <th className="px-6 py-3 font-medium text-neutral-500">Collector</th>
                  <th className="px-6 py-3 font-medium text-neutral-500">Date & Area</th>
                  <th className="px-6 py-3 font-medium text-neutral-500">Materials</th>
                  <th className="px-6 py-3 font-medium text-neutral-500">Total Weight</th>
                  <th className="px-6 py-3 font-medium text-neutral-500">Status</th>
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {handovers.map((h) => (
                  <tr key={h.id} className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-4 py-3 text-[#0F172A] font-medium">
                      {h.collector.fullName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      <div className="text-[#0F172A] font-medium">{format(new Date(h.createdAt), "MMM d, yyyy")}</div>
                      <div className="text-xs text-[#64748B] mt-0.5">{format(new Date(h.createdAt), "h:mm a")}</div>
                      {h.collector.collectorProfile?.serviceArea && (
                        <div className="text-xs text-[#166534] mt-1 truncate max-w-[150px]">
                          {h.collector.collectorProfile.serviceArea}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      <div className="text-xs space-y-0.5">
                        {h.materials.map((m, i) => (
                          <div key={i}>
                            <span className="capitalize text-[#64748B]">{m.material.toLowerCase()}</span>: <span className="font-medium text-[#0F172A]">{m.weightKg}kg</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0F172A]">
                      {h.totalWeightKg.toFixed(2)} kg
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={h.status} />
                      {h.status === "REJECTED" && h.rejectionReason && (
                        <p className="text-red-600 text-xs mt-1 max-w-[150px]">
                          Reason: {h.rejectionReason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {h.status === "PENDING" && (
                        <div className="flex justify-end space-x-1">
                          <button
                            onClick={() => setAcceptingId(h.id)}
                            disabled={isSubmitting}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors disabled:opacity-50"
                            title="Accept Handover"
                          >
                            <CheckCircle className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setRejectingId(h.id)}
                            disabled={isSubmitting}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors disabled:opacity-50"
                            title="Reject Handover"
                          >
                            <XCircle className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-[#64748B]">
            <Archive className="w-10 h-10 mx-auto mb-3 text-[#CBD5E1]" />
            <p>No handover requests found.</p>
          </div>
        )}
      </Card>

      {acceptingId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-neutral-900">Accept Handover</h3>
              <button 
                onClick={() => setAcceptingId(null)}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-neutral-600">
                Are you sure you want to accept this handover? This will deduct the stock from the collector.
              </p>
            </div>
            <div className="px-6 py-4 bg-neutral-50 border-t border-neutral-100 flex justify-end space-x-3">
              <button
                onClick={() => setAcceptingId(null)}
                className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                onClick={handleAccept}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {isSubmitting ? "Accepting..." : "Yes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectingId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-neutral-900">Reject Handover</h3>
              <button 
                onClick={() => {
                  setRejectingId(null);
                  setRejectionReason("");
                }}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-neutral-600 mb-4">
                Please provide a reason for rejecting this handover request. The collector will see this reason.
              </p>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Waste not properly separated, Verification failed..."
                className="w-full border border-neutral-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
                rows={4}
              />
            </div>
            <div className="px-6 py-4 bg-neutral-50 border-t border-neutral-100 flex justify-end space-x-3">
              <button
                onClick={() => {
                  setRejectingId(null);
                  setRejectionReason("");
                }}
                className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={isSubmitting || !rejectionReason.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {isSubmitting ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className={`fixed bottom-4 right-4 px-4 py-3 rounded shadow-lg z-50 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4 ${
          toastMessage.type === "error" ? "bg-[#DC2626] text-white" : "bg-[#0F172A] text-white"
        }`}>
          {toastMessage.message}
        </div>
      )}
    </div>
  );
}
