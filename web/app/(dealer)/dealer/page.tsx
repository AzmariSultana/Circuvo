"use client";

import { Modal, PrimaryButton, SecondaryButton, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { useL } from "@/lib/useL";

import * as React from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { ChevronRight, Clock, PackageSearch, ShieldCheck } from "lucide-react";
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
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";
import {
  getCollectorSupply,
  getDealerDashboard,
  rejectDealerTransaction,
  type CollectorSupplyItem,
  type DealerDashboardResponse,
  type DealerTransactionItem,
} from "@/lib/api/dealers";
import { cn } from "@/lib/utils";

const SALES_PREVIEW = 4;
const RATES_PREVIEW = 5;
const SUPPLY_PREVIEW = 4;
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function DealerDashboardPage() {
  const L = useL();
  const matName = useMaterialLabel();
  const fmt = useFormat();
  const locale = useLocale();
  const [dashboard, setDashboard] = React.useState<DealerDashboardResponse | null>(null);
  const [supply, setSupply] = React.useState<CollectorSupplyItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);
  const [declining, setDeclining] = React.useState<DealerTransactionItem | null>(null);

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
      setError(errorText(err, L));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);


  const handleReject = async (tx: DealerTransactionItem) => {
    const txId = tx.id;
    setDeclining(null);
    setActionBusyId(txId);
    try {
      await rejectDealerTransaction(
        txId,
        tx.initiatedBy === "DEALER"
          ? L("ডিলার প্রস্তাব তুলে নিয়েছেন", "Offer withdrawn by the dealer")
          : L("ওজন যাচাইয়ের সময় ফিরিয়ে দেওয়া হয়েছে", "Declined during weight verification"),
      );
      await loadAll();
    } catch (err: unknown) {
      setError(errorText(err, L));
    } finally {
      setActionBusyId(null);
    }
  };

  // The server sends English short month names; show them in the current language.
  const shortArea = (a: string) => a.replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");

  const monthLabel = (m: string) => {
    const i = MONTHS_EN.indexOf(m);
    return i < 0 ? m : new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { month: "short" }).format(new Date(2026, i, 1));
  };

  const businessTypeLabel = (type: string | null | undefined) => {
    if (!type) return "";
    const known: Record<string, [string, string]> = {
      SCRAP_DEALER: ["ভাঙারি ডিলার", "Scrap dealer"],
      RECYCLER: ["রিসাইক্লার", "Recycler"],
      AGGREGATOR: ["সংগ্রহকারী প্রতিষ্ঠান", "Aggregator"],
      MANUFACTURER: ["উৎপাদনকারী", "Manufacturer"],
    };
    const k = known[type];
    if (k) return L(k[0], k[1]);
    const words = type.toLowerCase().split("_").join(" ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  };

  if (isLoading && !dashboard) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-40 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-white to-[#EAF7F1] p-6" />
        <div className="h-28 rounded-3xl border border-[#DFECE5] bg-white" />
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
  const pendingCount = recentTx.filter((t) => t.status === "PENDING" && !(t.initiatedBy === "DEALER" && !t.collectorAgreedAt)).length;
  const visibleTx = recentTx.slice(0, SALES_PREVIEW);
  const rates = Object.entries(profile?.buyingRates ?? {}).filter(([, rate]) => Number(rate) > 0);
  const visibleRates = rates.slice(0, RATES_PREVIEW);
  const visibleSupply = supply.slice(0, SUPPLY_PREVIEW);
  const trend = (dashboard?.purchaseTrend ?? []).map((p) => ({ ...p, label: monthLabel(p.month) }));
  const hasTrend = trend.some((p) => p.weightKg > 0);
  const isVerified = profile?.verificationStatus === "APPROVED";

  const statusPill = (tx: DealerTransactionItem) =>
    tx.status === "ACCEPTED"
      ? { text: L("সম্পন্ন", "Completed"), cls: "bg-[#EAF7F0] text-[#147D64]" }
      : tx.status === "REJECTED"
        ? { text: L("ফিরিয়ে দেওয়া", "Declined"), cls: "bg-error-50 text-error-700" }
        : tx.initiatedBy === "DEALER" && !tx.collectorAgreedAt
          ? { text: L("কালেক্টরের সম্মতির অপেক্ষায়", "Waiting for collector"), cls: "bg-warning-50 text-warning-700" }
          : { text: L("ওজনের অপেক্ষায়", "To weigh"), cls: "bg-warning-50 text-warning-700" };

  const methodLabel = (method: string) =>
    method === "CASH"
      ? L("নগদ", "Cash")
      : method === "MOBILE_BANKING"
        ? L("মোবাইল ব্যাংকিং", "Mobile banking")
        : method === "CARD"
          ? L("কার্ড", "Card")
          : method;

  const kpis = [
    {
      key: "bought",
      href: "/dealer/reports",
      label: L("মোট কেনা", "Total bought"),
      value: fmt.kg(summary.totalPurchasedKg),
      sub: L(`${fmt.num(summary.completedTransactionsCount)}টি যাচাই করা কেনা`, `${fmt.num(summary.completedTransactionsCount)} verified purchases`),
    },
    {
      key: "spent",
      href: "/dealer/transactions",
      label: L("মোট খরচ", "Total spent"),
      value: fmt.taka(summary.totalExpenditureBdt),
      sub: L("কালেক্টরদের পরিশোধ", "Paid to collectors"),
    },
    {
      key: "pending",
      href: "/dealer/transactions",
      label: L("ওজনের অপেক্ষায়", "Waiting to weigh"),
      value: fmt.num(summary.pendingRequestsCount),
      sub: summary.pendingRequestsCount > 0 ? L("মাল এলে ওজন করুন", "Weigh when it arrives") : L("এখন কিছু নেই", "Nothing waiting"),
    },
    {
      key: "stock",
      href: "/dealer/inventory",
      label: L("বর্তমান মজুদ", "Current stock"),
      value: fmt.kg(summary.currentInventoryKg),
      sub: L("আপনার গুদামে", "In your store"),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header: who you are, one main action */}
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-caption">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold",
                  isVerified ? "bg-[#EAF7F0] text-[#147D64]" : "bg-warning-50 text-warning-700",
                )}
              >
                {isVerified ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
                {isVerified ? L("যাচাইকৃত ব্যবসা", "Verified business") : L("যাচাইয়ের অপেক্ষায়", "Verification pending")}
              </span>
              <span className="font-medium text-neutral-500">
                {[businessTypeLabel(profile?.businessType), profile?.serviceArea || L("ঢাকা", "Dhaka")].filter(Boolean).join(" · ")}
              </span>
            </div>
            <h1 className={portalType.pageTitle}>{profile?.businessName || L("ডিলার হোম", "Dealer home")}</h1>
            <p className={portalType.pageIntro}>
              {L("যাচাইকৃত কালেক্টরদের কাছ থেকে বাছাই করা মাল কিনুন, আর কেনা ও মজুদের হিসাব এক জায়গায় রাখুন।", "Buy sorted scrap from verified collectors and keep your purchases and stock in one place.")}
            </p>
          </div>
          <Link
            href="/dealer/supply"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 self-start rounded-full bg-[#147D64] px-6 text-body-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F6550] lg:self-auto"
          >
            <PackageSearch className="h-5 w-5" aria-hidden="true" />
            <span>{L("পাওয়া মাল দেখুন", "Browse available scrap")}</span>
          </Link>
        </div>
      </section>

      {/* Headline numbers: one plain strip, each opening its page */}
      <section
        aria-label={L("মূল হিসাব", "Key numbers")}
        className="grid grid-cols-2 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:grid-cols-4"
      >
        {kpis.map((k, i) => (
          <Link
            key={k.key}
            href={k.href}
            className={cn(
              "group block px-5 py-5 transition-colors hover:bg-[#F8FCFA] sm:px-6",
              i % 2 === 0 && "border-r border-neutral-100",
              i < 2 && "border-b border-neutral-100 lg:border-b-0",
              i === 1 && "lg:border-r",
            )}
          >
            <p className="flex items-center justify-between gap-2 text-caption font-medium text-neutral-500">
              <span className="truncate">{k.label}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300 transition-colors group-hover:text-[#147D64]" aria-hidden="true" />
            </p>
            <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
            <p className="mt-0.5 truncate text-caption font-semibold text-[#147D64]">{k.sub}</p>
          </Link>
        ))}
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: what needs doing, then what collectors have */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className={portalType.sectionTitle}>
                  {L("কালেক্টরদের বিক্রি", "Collector sales")}
                  {pendingCount > 0 && (
                    <span className="ml-2 inline-flex rounded-full bg-warning-50 px-2 py-0.5 align-middle font-body text-caption font-semibold text-warning-700">
                      {L(`${fmt.num(pendingCount)}টি ওজনের অপেক্ষায়`, `${fmt.num(pendingCount)} to weigh`)}
                    </span>
                  )}
                </h2>
                <p className={portalType.sectionIntro}>
                  {L("মাল পৌঁছালে ওজন মিলিয়ে কেনা শেষ করুন।", "Weigh each delivery to complete the purchase.")}
                </p>
              </div>
              <Link
                href="/dealer/transactions"
                className="inline-flex shrink-0 items-center gap-1 text-body-sm font-semibold text-[#147D64] hover:underline"
              >
                {L("সব দেখুন", "View all")}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {recentTx.length === 0 ? (
              <p className="px-5 pb-6 pt-4 text-body-sm text-neutral-500 sm:px-6">
                {L("এখনো কোনো বিক্রি আসেনি। কালেক্টররা ভাঙারি ক্রেতার তালিকা থেকে আপনাকে বেছে নিলে এখানে দেখাবে।", "No sales yet. When a collector picks you from the scrap buyers list, it shows here.")}
              </p>
            ) : (
              <>
                <ul className="mt-2 divide-y divide-neutral-100 px-5 sm:px-6">
                  {visibleTx.map((tx) => {
                    const pill = statusPill(tx);
                    const materials = Array.isArray(tx.materials) ? tx.materials : [];
                    return (
                      <li key={tx.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-body-sm">
                            <span className="font-semibold text-neutral-900">
                              {tx.collector?.fullName || L("কালেক্টর", "Collector")}
                            </span>
                            <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", pill.cls)}>{pill.text}</span>
                            <span className="text-caption text-neutral-400">{fmt.date(tx.createdAt)}</span>
                          </p>
                          <p className="mt-1 truncate text-caption text-neutral-600">
                            {materials.map((m) => `${matName(m.material)} ${fmt.kg(m.weightKg)}`).join(" · ")}
                          </p>
                          <p className="mt-0.5 text-caption text-neutral-500">
                            <span className="font-semibold text-neutral-900">{fmt.kg(tx.totalWeightKg)}</span>
                            {" · "}
                            <span className="font-semibold text-[#147D64]">{fmt.taka(tx.totalAmountBdt)}</span>
                            {" · "}
                            {methodLabel(tx.paymentMethod)}
                          </p>
                        </div>
                        {tx.status === "PENDING" && (
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={actionBusyId === tx.id}
                              onClick={() => setDeclining(tx)}
                              className="min-h-[40px] rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                            >
                              {tx.initiatedBy === "DEALER" ? L("বাতিল", "Withdraw") : L("ফিরিয়ে দিন", "Decline")}
                            </button>
                            {/* Weighing happens on the transactions page (received kg, grade, payment).
                                Your own offer can't be weighed until the collector agrees (the server returns 409). */}
                            {!(tx.initiatedBy === "DEALER" && !tx.collectorAgreedAt) && <Link
                              href="/dealer/transactions"
                              className="inline-flex min-h-[40px] items-center rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
                            >
                              {L("ওজন করুন", "Weigh")}
                            </Link>}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="h-2" />
              </>
            )}
          </section>

          <section className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:flex-1">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className={portalType.sectionTitle}>{L("কালেক্টরদের কাছে থাকা মাল", "Available scrap")}</h2>
                <p className={portalType.sectionIntro}>
                  {L(`${fmt.num(supply.length)} জন কালেক্টর`, `${fmt.num(supply.length)} ${supply.length === 1 ? "collector" : "collectors"}`)}
                </p>
              </div>
              {supply.length > 0 && (
                <Link href="/dealer/supply" className="inline-flex shrink-0 items-center gap-1 text-body-sm font-semibold text-[#147D64] hover:underline">
                  {L("সব দেখুন", "View all")}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
            {supply.length === 0 ? (
              <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">
                {L("এখন কোনো কালেক্টরের মাল তালিকায় নেই।", "No collector stock listed right now.")}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
                {visibleSupply.map((s) => (
                  <li key={s.collectorId} className="py-3">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-body-sm font-semibold text-neutral-900">{s.collectorName}</span>
                      <span className="shrink-0 text-body-sm font-bold tabular-nums text-neutral-900">{fmt.kg(s.totalWeightKg)}</span>
                    </p>
                    {s.serviceArea && <p className="truncate text-caption text-neutral-500">{shortArea(s.serviceArea)}</p>}
                    <p className="mt-1 text-caption text-neutral-600">
                      {s.materials.map((m) => `${matName(m.material)} ${fmt.kg(m.weightKg)}`).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: your rates, then the purchase trend */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <section className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 className={portalType.sectionTitle}>{L("আপনার কেনার দর", "Your buying rates")}</h2>
                <p className={portalType.sectionIntro}>{L("কালেক্টররা এই দর দেখে", "What collectors see")}</p>
              </div>
              <Link href="/dealer/profile" className="shrink-0 text-body-sm font-semibold text-[#147D64] hover:underline">
                {rates.length > RATES_PREVIEW ? L(`সব ${fmt.num(rates.length)}টি দেখুন`, `View all ${fmt.num(rates.length)}`) : L("বদলান", "Edit")}
              </Link>
            </div>
            {rates.length === 0 ? (
              <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">
                {L("এখনো কোনো দর দেননি। দর দিলে কালেক্টররা আপনাকে খুঁজে পাবে।", "No rates yet. Add them so collectors can find you.")}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
                {visibleRates.map(([cat, rate]) => (
                  <li key={cat} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <MaterialCategorySticker category={cat} className="h-7 w-8 shrink-0" />
                      <span className="truncate text-body-sm font-medium text-neutral-800">{matName(cat)}</span>
                    </span>
                    <span className="shrink-0 text-body-sm font-bold tabular-nums text-neutral-900">
                      {fmt.taka(Number(rate))}
                      <span className="font-body text-caption font-medium text-neutral-500">/{L("কেজি", "kg")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col rounded-3xl border border-[#DFECE5] bg-white px-5 py-5 shadow-sm sm:px-6 sm:py-6 lg:flex-1">
            <h2 className={portalType.sectionTitle}>{L("শেষ ৬ মাসের কেনা", "Purchases, last 6 months")}</h2>
            <p className={portalType.sectionIntro}>{L("প্রতি মাসে যাচাই করে কেনা মাল (কেজি)", "Verified weight bought each month (kg)")}</p>
            {hasTrend ? (
              <div className="mt-4 h-[180px] w-full lg:h-auto lg:min-h-[180px] lg:flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dealerPurchaseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#147D64" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      tickFormatter={(v: number) => fmt.num(v)}
                    />
                    <RechartsTooltip
                      formatter={(v) => [fmt.kg(Number(v)), L("কেনা", "Bought")]}
                      contentStyle={{ backgroundColor: "#18252B", border: "none", borderRadius: "8px", color: "#FFFFFF", fontSize: "12px" }}
                      labelStyle={{ color: "#FFFFFF" }}
                      itemStyle={{ color: "#FFFFFF" }}
                    />
                    <Area type="monotone" dataKey="weightKg" stroke="#147D64" strokeWidth={2.5} fillOpacity={1} fill="url(#dealerPurchaseGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-4 text-body-sm text-neutral-500 lg:flex lg:flex-1 lg:items-center">
                {L("এখনো কোনো কেনা হয়নি। প্রথম কেনার পর প্রতি মাসের হিসাব এখানে দেখাবে।", "No purchases yet. Monthly totals show here after your first purchase.")}
              </p>
            )}
          </section>
        </div>
      </div>

      {declining && (
        <Modal
          title={declining.initiatedBy === "DEALER" ? L("প্রস্তাব তুলে নেবেন?", "Withdraw this offer?") : L("বিক্রি ফিরিয়ে দেবেন?", "Decline this sale?")}
          onClose={() => setDeclining(null)}
          footer={
            <>
              <SecondaryButton onClick={() => setDeclining(null)}>{L("না, রাখুন", "No, keep it")}</SecondaryButton>
              <PrimaryButton onClick={() => void handleReject(declining)} className="bg-error-700 hover:bg-error-700">
                {declining.initiatedBy === "DEALER" ? L("প্রস্তাব তুলে নিন", "Withdraw offer") : L("ফিরিয়ে দিন", "Decline")}
              </PrimaryButton>
            </>
          }
        >
          <p className="text-body-sm text-neutral-700">
            {L(
              `${declining.collector?.fullName || "কালেক্টর"} · ${fmt.kg(declining.totalWeightKg)} · ${fmt.taka(declining.totalAmountBdt)}। এটি আর ফেরানো যাবে না; কালেক্টরকে জানানো হবে।`,
              `${declining.collector?.fullName || "Collector"} · ${fmt.kg(declining.totalWeightKg)} · ${fmt.taka(declining.totalAmountBdt)}. This can't be undone; the collector will be notified.`,
            )}
          </p>
        </Modal>
      )}
    </div>
  );
}
