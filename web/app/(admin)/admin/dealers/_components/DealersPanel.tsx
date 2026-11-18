"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import { Building2, CheckCircle2, Clock, MapPin, Phone, ShieldCheck, XCircle } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import {
  getAdminDealers,
  verifyAdminDealer,
  type AdminDealerRow,
} from "@/lib/api/admin";
import { cn } from "@/lib/utils";

/** embedded: shown inside the People page (no page padding or big title). */
export function DealersPanel({ embedded = false }: { embedded?: boolean }) {
  const L = useL();
  const [dealers, setDealers] = React.useState<AdminDealerRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadDealers = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getAdminDealers();
      setDealers(res.dealers ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("ডিলারদের তালিকা আনা যায়নি।", "Failed to load dealers."));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadDealers();
  }, [loadDealers]);

  const handleVerify = async (userId: string, action: "APPROVE" | "REJECT") => {
    setBusyId(userId);
    setError(null);
    try {
      await verifyAdminDealer(
        userId,
        action,
        action === "REJECT" ? L("ট্রেড লাইসেন্সের তথ্য অসম্পূর্ণ", "Incomplete trade license details") : undefined,
      );
      await loadDealers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("যাচাইয়ের অবস্থা বদলানো যায়নি।", "Could not update verification status."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={embedded ? "flex flex-col gap-6" : "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-6"}>
      {!embedded && (
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 border border-primary-100">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-h1 font-bold text-neutral-900">
              {L("ভাঙারি ডিলার ও রিসাইক্লার যাচাই", "Scrap dealers & recyclers verification")}
            </h1>
            <p className="text-body-sm text-neutral-600">
              {L("ট্রেড লাইসেন্স ও কেনার দর যাচাই করে বাণিজ্যিক ক্রেতা অনুমোদন দিন।", "Review trade licenses, buying rates, and approve Pathway A commercial buyers.")}
            </p>
          </div>
        </div>
      </section>
      )}

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-4 animate-pulse">
            {[0, 1].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : dealers.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-neutral-500">
            {L("এখনো কোনো ডিলার বা রিসাইক্লার নিবন্ধিত হয়নি।", "No registered dealers or recyclers yet.")}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {dealers.map((d) => {
              const p = d.dealerProfile;
              const status = p?.verificationStatus ?? "PENDING";
              return (
                <div
                  key={d.id}
                  className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-h4 font-bold text-neutral-900">
                        {p?.businessName || d.fullName}
                      </h2>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-3 py-1 text-caption font-bold",
                          status === "APPROVED"
                            ? "bg-primary-50 text-primary-700"
                            : status === "REJECTED"
                              ? "bg-error-50 text-error-700"
                              : "bg-warning-50 text-warning-700",
                        )}
                      >
                        {status === "APPROVED" && <CheckCircle2 className="h-3 w-3" />}
                        {status === "PENDING" && <Clock className="h-3 w-3" />}
                        {status === "REJECTED" && <XCircle className="h-3 w-3" />}
                        {({ PENDING: L("অপেক্ষমাণ", "Pending"), APPROVED: L("অনুমোদিত", "Approved"), REJECTED: L("বাতিল", "Rejected") } as Record<string, string>)[status] ?? status}
                      </span>
                      <span className="rounded bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-700">
                        {({ SCRAP_DEALER: L("ভাঙারি ডিলার", "Scrap dealer"), RECYCLER: L("রিসাইক্লার", "Recycler"), AGGREGATOR: L("সংগ্রাহক প্রতিষ্ঠান", "Aggregator") } as Record<string, string>)[p?.businessType || "SCRAP_DEALER"] ?? p?.businessType}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-caption text-neutral-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        {p?.serviceArea || L("ঢাকা", "Dhaka")} · {p?.formattedAddress || "-"}
                      </span>
                      {d.phone && (
                        <span className="inline-flex items-center gap-1 font-data">
                          <Phone className="h-4 w-4" />
                          {d.phone}
                        </span>
                      )}
                      {p?.tradeLicenseNumber && (
                        <span className="inline-flex items-center gap-1 font-data">
                          <ShieldCheck className="h-4 w-4" />
                          License: {p.tradeLicenseNumber}
                        </span>
                      )}
                    </div>
                    {d.stats && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-caption font-semibold text-neutral-700">
                        <span className="rounded-lg bg-[#F4FAF7] border border-[#D4ECE0] px-2.5 py-0.5 font-data text-primary-800">
                          Purchased: {d.stats.acceptedKg} kg (৳{d.stats.acceptedBdt.toLocaleString()})
                        </span>
                        <span className="font-data text-neutral-600">
                          {d.stats.acceptedCount} completed · {d.stats.pendingCount} pending
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {status !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void handleVerify(d.id, "APPROVE")}
                        className="rounded-xl bg-primary-600 px-4 py-2 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
                      >
                        {L("ক্রেতা অনুমোদন দিন", "Approve Buyer")}
                      </button>
                    )}
                    {status !== "REJECTED" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void handleVerify(d.id, "REJECT")}
                        className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                      >
                        {L("বাতিল করুন", "Reject")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
