"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import { CheckCircle2, Clock, Phone, XCircle } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import {
  acceptDealerTransaction,
  getDealerTransactions,
  rejectDealerTransaction,
  type DealerTransactionItem,
} from "@/lib/api/dealers";
import { cn } from "@/lib/utils";

export default function DealerTransactionsPage() {
  const L = useL();
  const [transactions, setTransactions] = React.useState<DealerTransactionItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const loadTx = React.useCallback(async (status: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getDealerTransactions(status);
      setTransactions(res.transactions ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("লেনদেন আনা যায়নি।", "Failed to load transactions."));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadTx(statusFilter);
  }, [statusFilter, loadTx]);

  const handleAccept = async (id: string) => {
    setBusyId(id);
    try {
      await acceptDealerTransaction(id);
      await loadTx(statusFilter);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("লেনদেন গ্রহণ করা যায়নি।", "Could not accept transaction."));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await rejectDealerTransaction(id, L("ওজন যাচাইয়ের সময় ফিরিয়ে দেওয়া হয়েছে", "Declined during weight verification"));
      await loadTx(statusFilter);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("লেনদেন ফিরিয়ে দেওয়া যায়নি।", "Could not reject transaction."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-heading text-h1 font-bold text-neutral-900">
            Purchase Requests &amp; Ledger
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600">
            {L("কালেক্টরদের পাঠানো মাল যাচাই করুন এবং আগের কেনাকাটা দেখুন।", "Verify incoming collector scrap deliveries and review historical commercial purchases.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["ALL", "PENDING", "ACCEPTED", "REJECTED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "rounded-xl px-4 py-2 text-caption font-semibold transition-colors",
                statusFilter === st
                  ? "bg-primary-600 text-white"
                  : "border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100",
              )}
            >
              {st}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-4 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-neutral-500">
            {L("এই ফিল্টারে কোনো লেনদেন নেই।", "No transactions found for the selected filter.")}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-body font-bold text-neutral-900">
                      {tx.collector?.fullName || L("কালেক্টর", "Collector")}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-caption font-bold",
                        tx.status === "ACCEPTED"
                          ? "bg-primary-50 text-primary-700"
                          : tx.status === "REJECTED"
                            ? "bg-error-50 text-error-700"
                            : "bg-warning-50 text-warning-700",
                      )}
                    >
                      {tx.status === "ACCEPTED" && <CheckCircle2 className="h-3 w-3" />}
                      {tx.status === "PENDING" && <Clock className="h-3 w-3" />}
                      {tx.status === "REJECTED" && <XCircle className="h-3 w-3" />}
                      {tx.status}
                    </span>
                    {tx.collector?.phone && (
                      <span className="inline-flex items-center gap-1 text-caption text-neutral-500 font-data">
                        <Phone className="h-3 w-3" />
                        {tx.collector.phone}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Array.isArray(tx.materials)
                      ? tx.materials.map((m) => (
                          <span
                            key={m.material}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEFE4] bg-[#F4FBF7] px-2.5 py-1 text-caption font-semibold text-neutral-800"
                          >
                            <MaterialCategorySticker category={m.material} className="h-4 w-4 shrink-0" />
                            <span>
                              {m.material}: {m.weightKg} kg @ ৳{m.pricePerKg}/kg
                            </span>
                          </span>
                        ))
                      : null}
                  </div>
                  {tx.notes && (
                    <p className="text-caption text-neutral-500 italic">Note: &ldquo;{tx.notes}&rdquo;</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-left sm:text-right">
                    <span className="font-data text-data-lg font-bold text-primary-700 block">
                      ৳{tx.totalAmountBdt}
                    </span>
                    <span className="font-data text-caption text-neutral-500">
                      {tx.totalWeightKg} kg · {tx.paymentMethod}
                    </span>
                  </div>

                  {tx.status === "PENDING" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => void handleAccept(tx.id)}
                        className="rounded-xl bg-primary-600 px-4 py-2 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
                      >
                        Accept &amp; Verify
                      </button>
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => void handleReject(tx.id)}
                        className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                      >
                        {L("ফিরিয়ে দিন", "Decline")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
