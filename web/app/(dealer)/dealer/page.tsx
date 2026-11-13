"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  Package,
  PackageSearch,
  Settings,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner } from "@/components/ErrorBanner";
import {
  ImpactHillsArtwork,
  MaterialCategorySticker,
} from "@/components/illustrations/EcoIllustrations";
import {
  acceptDealerTransaction,
  getCollectorSupply,
  getDealerDashboard,
  rejectDealerTransaction,
  type CollectorSupplyItem,
  type DealerDashboardResponse,
} from "@/lib/api/dealers";
import { cn } from "@/lib/utils";

export default function DealerDashboardPage() {
  const L = useL();
  const [dashboard, setDashboard] = React.useState<DealerDashboardResponse | null>(null);
  const [supply, setSupply] = React.useState<CollectorSupplyItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dashRes, supplyRes] = await Promise.all([
        getDealerDashboard(),
        getCollectorSupply(),
      ]);
      setDashboard(dashRes);
      setSupply(supplyRes.supply ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("রিসাইক্লার ড্যাশবোর্ড আনা যায়নি।", "Failed to load Recycler Dashboard."));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAccept = async (txId: string) => {
    setActionBusyId(txId);
    try {
      await acceptDealerTransaction(txId);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("লেনদেন গ্রহণ করা যায়নি।", "Failed to accept transaction."));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReject = async (txId: string) => {
    setActionBusyId(txId);
    try {
      await rejectDealerTransaction(txId, L("ওজন যাচাইয়ের সময় ফিরিয়ে দেওয়া হয়েছে", "Declined during weight verification"));
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("লেনদেন ফিরিয়ে দেওয়া যায়নি।", "Failed to reject transaction."));
    } finally {
      setActionBusyId(null);
    }
  };

  if (isLoading && !dashboard) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-56 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-white to-[#EAF7F1] p-6" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-64 rounded-3xl border border-neutral-200 bg-white lg:col-span-8" />
          <div className="h-64 rounded-3xl border border-neutral-200 bg-white lg:col-span-4" />
        </div>
      </div>
    );
  }

  const profile = dashboard?.profile;
  const summary = dashboard?.summary ?? {
    totalPurchasedKg: 0,
    totalExpenditureBdt: 0,
    pendingRequestsCount: 0,
    completedTransactionsCount: 0,
    currentInventoryKg: 0,
    inventoryByMaterial: {},
  };
  const recentTx = dashboard?.recentTransactions ?? [];
  const pendingTx = recentTx.filter((t) => t.status === "PENDING");

  return (
    <div className="flex flex-col gap-6">
      {/* Unified Atmospheric Hero Stage + Horizontal KPI Capsules */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#BCE8D3]/35 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-primary-700 border border-[#C6E7D7] shadow-sm">
                <ShieldCheck className="h-4 w-4" />
                {profile?.verificationStatus === "APPROVED"
                  ? L("যাচাইকৃত রিসাইক্লিং প্রতিষ্ঠান", "Verified Recycling Enterprise")
                  : L("যাচাই অপেক্ষমাণ", "Verification Pending Review")}
              </span>
              <span className="text-caption font-semibold text-neutral-600">
                {profile?.businessType || "SCRAP_DEALER"} · {profile?.serviceArea || L("ঢাকা", "Dhaka")}
              </span>
            </div>
            <h1 className="font-heading text-h1 font-bold text-neutral-900 tracking-tight">
              {profile?.businessName || L("রিসাইক্লার ড্যাশবোর্ড", "Recycler Dashboard")}
            </h1>
            <p className="mt-1 text-body-sm text-neutral-600 max-w-2xl">
              {L("যাচাইকৃত স্থানীয় কালেক্টরদের কাছ থেকে কেনা পরিচালনা করুন, কেজি প্রতি কেনার দর প্রকাশ করুন এবং মজুদের হিসাব রাখুন।", "Manage commercial scrap purchases from verified local collectors, publish your per-kg buying rates, and track recovered inventory.")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dealer/profile"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#C5E3D4] bg-white/90 px-4 text-body-sm font-semibold text-neutral-800 hover:bg-white"
            >
              <Settings className="h-4 w-4 text-primary-700" />
              <span>{L("কেনার দর বদলান", "Update Buying Rates")}</span>
            </Link>
            <Link
              href="/dealer/supply"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white shadow-sm hover:bg-primary-800"
            >
              <PackageSearch className="h-4 w-4" />
              <span>{L("কালেক্টরদের মাল দেখুন", "Browse Collector Supply")}</span>
            </Link>
          </div>
        </div>

        {/* 4 Horizontal Icon-Left KPI Capsules */}
        <div className="relative z-10 mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E6F6EE] text-[#147D64]">
              <Package className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">{L("মোট কেনা", "Total Purchased")}</span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                {summary.totalPurchasedKg} kg
              </p>
              <p className="mt-1 text-[12px] text-neutral-500 truncate">
                Across {summary.completedTransactionsCount} verified batches
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8F5EF] text-[#15803D]">
              <Banknote className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">
                {L("কেনায় খরচ", "Purchase Expenditure")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-primary-700 leading-none">
                ৳{summary.totalExpenditureBdt.toLocaleString()}
              </p>
              <p className="mt-1 text-[12px] text-neutral-500 truncate">
                {L("যাচাইকৃত কালেক্টরদের পরিশোধ", "Paid to verified collectors")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FEF4E6] text-[#D97706]">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">
                {L("অপেক্ষমাণ অনুরোধ", "Pending Requests")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                {summary.pendingRequestsCount}
              </p>
              <p className="mt-1 text-[12px] text-neutral-500 truncate">
                {L("ওজন যাচাইয়ের অপেক্ষায়", "Awaiting weight verification")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm p-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.06)]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EBF3FE] text-[#2563EB]">
              <Layers className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-neutral-500">
                {L("বর্তমান মজুদ", "Current Inventory")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                {summary.currentInventoryKg} kg
              </p>
              <p className="mt-1 text-[12px] text-neutral-500 truncate">
                {L("বাছাই করা রিসাইক্লিংযোগ্য মাল", "Sorted recyclable feedstock")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {/* Main 12-Col Bento Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left 8 Cols: Purchase Trend Chart + Incoming Collector Sales */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          {/* Purchase Trend Area Chart */}
          <section className="rounded-3xl border border-neutral-200/80 bg-gradient-to-b from-white via-white to-[#F9FCFA] p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary-600" />
                <div>
                  <h2 className="font-heading text-h3 font-bold text-neutral-900">
                    {L("কেনার ধারা (শেষ ৬ মাস)", "Purchase Trend (Last 6 Months)")}
                  </h2>
                  <p className="text-caption text-neutral-500">
                    {L("কালেক্টরদের কাছ থেকে কেনা যাচাইকৃত মাল (কেজি)", "Verified scrap volume purchased from collectors (kg)")}
                  </p>
                </div>
              </div>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dashboard?.purchaseTrend ?? []}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dealerPurchaseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#147D64" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748B", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748B", fontSize: 12 }}
                    unit=" kg"
                  />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "#18252B",
                      border: "none",
                      borderRadius: "8px",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    stroke="#147D64"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#dealerPurchaseGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Pending Incoming Sales Verification Queue */}
          <section className="rounded-3xl border border-neutral-200/80 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 sm:px-6 py-4">
              <div>
                <h2 className="font-heading text-h3 font-bold text-neutral-900">
                  Incoming Collector Sales ({pendingTx.length} Pending)
                </h2>
                <p className="text-caption text-neutral-500">
                  {L("মাল পৌঁছালে ওজন যাচাই করে লেনদেন শেষ করুন", "Verify material weight upon delivery to complete settlement")}
                </p>
              </div>
              <Link
                href="/dealer/transactions"
                className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary-700 hover:underline"
              >
                <span>{L("সব লেনদেন", "All Transactions")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {recentTx.length === 0 ? (
              <div className="p-6 text-center text-body-sm text-neutral-500">
                {L("এখনো কোনো কালেক্টর মাল বিক্রি করেনি। কালেক্টররা ভাঙারি ক্রেতার তালিকা থেকে আপনার ব্যবসা বাছতে পারেন।", "No incoming collector sales yet. Collectors can select your business from the Scrap Buyers directory.")}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {recentTx.slice(0, 6).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-col gap-3 p-5 sm:px-6 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F9FCFA] transition-colors"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading text-body font-bold text-neutral-900">
                          {tx.collector?.fullName || L("যাচাইকৃত কালেক্টর", "Verified Collector")}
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
                                  {m.material}: {m.weightKg} kg
                                </span>
                              </span>
                            ))
                          : null}
                      </div>
                      <p className="font-data text-caption text-neutral-500 mt-1">
                        {L("মোট:", "Total:")} <strong className="text-neutral-900">{tx.totalWeightKg} kg</strong>{" "}
                        · <strong className="text-primary-700">৳{tx.totalAmountBdt}</strong> (
                        {tx.paymentMethod})
                      </p>
                    </div>

                    {tx.status === "PENDING" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={actionBusyId === tx.id}
                          onClick={() => void handleAccept(tx.id)}
                          className="rounded-xl bg-primary-600 px-4 py-2 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
                        >
                          Accept &amp; Verify
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === tx.id}
                          onClick={() => void handleReject(tx.id)}
                          className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                        >
                          {L("ফিরিয়ে দিন", "Decline")}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Published Buying Rates + Available Collector Supply */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          {/* Published Buying Rates Card with Illustrated Stickers & Hills */}
          <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-b from-white via-white to-[#EEF8F3] shadow-sm">
            <div className="p-5 pb-2">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary-700" />
                  <h2 className="font-heading text-h4 font-bold text-neutral-900">
                    {L("আপনার কেনার দর", "Your Buying Rates")}
                  </h2>
                </div>
                <Link
                  href="/dealer/profile"
                  className="text-caption font-semibold text-primary-700 hover:underline"
                >
                  {L("বদলান", "Edit")}
                </Link>
              </div>
              <div className="divide-y divide-neutral-100">
                {Object.entries(profile?.buyingRates ?? {}).map(([cat, rate]) => (
                  <div key={cat} className="flex items-center justify-between gap-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MaterialCategorySticker category={cat} className="h-9 w-11" />
                      <span className="text-body-sm font-semibold text-neutral-800 truncate">
                        {cat}
                      </span>
                    </div>
                    <span className="shrink-0 font-data text-body-sm font-extrabold text-[#15803D]">
                      ৳{rate} / kg
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <ImpactHillsArtwork className="-mt-4" />
          </section>

          {/* Available Collector Supply Snapshot */}
          <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#EAF7F1] via-[#F4FBF7] to-[#E3F3EC] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-h4 font-bold text-neutral-900">
                {L("কালেক্টরদের কাছে থাকা মাল", "Available Collector Supply")}
              </h2>
              <Link
                href="/dealer/supply"
                className="text-caption font-semibold text-primary-700 hover:underline"
              >
                View All ({supply.length})
              </Link>
            </div>
            {supply.length === 0 ? (
              <p className="text-body-sm text-neutral-600">{L("এখন কোনো কালেক্টরের মাল তালিকায় নেই।", "No collector stock currently listed.")}</p>
            ) : (
              <div className="space-y-3">
                {supply.slice(0, 4).map((s) => (
                  <div
                    key={s.collectorId}
                    className="rounded-2xl border border-white/80 bg-white/90 backdrop-blur-sm p-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-body-sm font-bold text-neutral-900">
                        {s.collectorName}
                      </span>
                      <span className="font-data text-caption font-bold text-primary-700">
                        {s.totalWeightKg} kg
                      </span>
                    </div>
                    <p className="text-caption text-neutral-500 mt-1">{s.serviceArea}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {s.materials.map((m) => (
                        <span
                          key={m.material}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#DCEFE4] bg-[#E8F5EF] px-2 py-1 font-data text-[11px] font-bold text-[#147D64]"
                        >
                          <MaterialCategorySticker category={m.material} className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {m.material}: {m.weightKg}kg
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
