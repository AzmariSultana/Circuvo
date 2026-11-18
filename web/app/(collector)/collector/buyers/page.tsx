"use client";

import { useL } from "@/lib/useL";
import { agreeDealerOffer, declineDealerOffer } from "@/lib/api/launch";
import { errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { dealerRate, useMaterials } from "@/lib/materials";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Building2,
  CheckCircle2,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ArrowRight,
  Clock,
  XCircle,
} from "lucide-react";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { authFetch } from "@/lib/api/auth";
import {
  createDealerSaleTransaction,
  getDealersDirectory,
  getDealerTransactions,
  type DealerDirectoryItem,
  type DealerTransactionItem,
  type WasteCategory,
} from "@/lib/api/dealers";
import { cn } from "@/lib/utils";

interface StockItem {
  id: string;
  material: WasteCategory;
  weightKg: number;
  availableKg?: number;
  committedKg?: number;
}

export default function CollectorScrapBuyersPage() {
  const locale = useLocale();
  const L = (bn: string, en: string) => (locale === "bn" ? bn : en);
  const fmt = useFormat();
  const matName = useMaterialLabel();
  const materials = useMaterials();
  const [dealers, setDealers] = React.useState<DealerDirectoryItem[]>([]);
  const [stock, setStock] = React.useState<StockItem[]>([]);
  const [transactions, setTransactions] = React.useState<DealerTransactionItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const [selectedDealer, setSelectedDealer] = React.useState<DealerDirectoryItem | null>(null);
  const [selectedWeights, setSelectedWeights] = React.useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = React.useState<"CASH" | "MOBILE_BANKING">("CASH");
  const [notes, setNotes] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dealersRes, stockRes, txRes] = await Promise.all([
        getDealersDirectory(),
        authFetch<{ stock: StockItem[] }>("/handovers/stock"),
        getDealerTransactions(),
      ]);
      setDealers(dealersRes.dealers);
      setStock(stockRes.stock ?? []);
      setTransactions(txRes.transactions ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("ক্রেতাদের তালিকা আনা যায়নি।", "Failed to load scrap buyers directory."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenSaleModal = (dealer: DealerDirectoryItem) => {
    setSelectedDealer(dealer);
    const initial: Record<string, number> = {};
    for (const s of stock) {
      const avail = s.availableKg ?? s.weightKg;
      if (avail > 0) {
        initial[s.material] = avail;
      }
    }
    setSelectedWeights(initial);
    setSuccessMsg(null);
    setError(null);
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDealer) return;

    const items = Object.entries(selectedWeights)
      .filter(([, w]) => w > 0)
      .map(([material, weightKg]) => ({
        material: material as WasteCategory,
        weightKg: Number(weightKg),
        pricePerKg: dealerRate(selectedDealer.buyingRates, material, materials),
      }));

    if (items.length === 0) {
      setError(L("আপনার মাল থেকে অন্তত একটি জিনিসের ওজন দিন।", "Select at least one material with weight > 0 kg from your stock."));
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await createDealerSaleTransaction({
        dealerId: selectedDealer.id,
        paymentMethod,
        notes: notes.trim() || undefined,
        items,
      });
      setSuccessMsg(
        L(`${selectedDealer.businessName}-এর কাছে বিক্রির অনুরোধ পাঠানো হয়েছে। ডিলার ওজন যাচাই করলে আপনার মালের হিসাব আপডেট হবে।`, `Sale request submitted to ${selectedDealer.businessName}! Once the dealer verifies the weight, your stock will be updated.`),
      );
      setSelectedDealer(null);
      setNotes("");
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("বিক্রির অনুরোধ পাঠানো যায়নি।", "Could not submit sale transaction."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalStockKg = Math.round(
    stock.reduce((sum, s) => sum + (s.availableKg ?? s.weightKg), 0) * 100,
  ) / 100;

  return (
    <CollectorMain>
      {/* Header Banner */}
      <section className="relative overflow-hidden flex flex-col gap-4 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-primary-700 border border-[#C6E7D7] shadow-sm mb-3">
            <span>{L("ডিলারের কাছে বিক্রি", "Pathway A · Commercial Recycling")}</span>
          </div>
          <h1 className="font-heading text-h1 font-bold text-neutral-900">
            {locale === "bn" ? "স্ক্র্যাপ ক্রেতা ও রিসাইক্লার ডিরেক্টরি" : "Scrap Buyers & Recyclers Directory"}
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600 max-w-2xl">
            {locale === "bn"
              ? "যাচাইকৃত ডিলার ও রিসাইক্লিং প্রতিষ্ঠানের প্রতি কেজি দর তুলনা করুন এবং আপনার সংগৃহীত স্টক সরাসরি বিক্রি করুন।"
              : "Compare per-kg buying rates from verified scrap dealers & recyclers across Dhaka and sell your collected stock."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-white/90 bg-white/95 backdrop-blur-sm px-4 py-3 shadow-sm">
            <span className="text-caption font-medium text-neutral-500 block">{locale === "bn" ? "হাতে থাকা মাল" : "Available Stock on Hand"}</span>
            <span className="font-data text-data-lg font-extrabold text-primary-800">{fmt.kg(totalStockKg)}</span>
          </div>
          <Link
            href="/collector/stock"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#C5E3D4] bg-white/90 px-4 text-body-sm font-semibold text-neutral-800 hover:bg-white"
          >
            <Package className="h-4 w-4 text-primary-700" />
            <span>{L("মাল দেখুন / সিটি কর্পোরেশনে জমা", "View Stock / Municipal Handover")}</span>
          </Link>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {successMsg && (
        <div className="rounded-2xl border border-primary-300 bg-primary-50 p-4 text-body-sm font-semibold text-primary-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-primary-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Sale Modal / Drawer Card when Dealer is Selected */}
      {selectedDealer && (
        <section className="rounded-2xl border-2 border-primary-600 bg-white p-5 sm:p-6 shadow-md">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 mb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-700">
                {L("ডিলারের কাছে বিক্রি লিখুন", "Record Commercial Sale (Pathway A)")}
              </span>
              <h2 className="font-heading text-h3 font-bold text-neutral-900 mt-1">
                {L(`${selectedDealer.businessName}-এর কাছে মাল বিক্রি`, `Sell Stock to ${selectedDealer.businessName}`)}
              </h2>
              <p className="text-body-sm text-neutral-600">{selectedDealer.formattedAddress}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDealer(null)}
              className="rounded-lg border border-neutral-200 px-3 py-1 text-body-sm font-semibold text-neutral-600 hover:bg-neutral-100"
            >
              {L("বাতিল", "Cancel")}
            </button>
          </div>

          {stock.length === 0 ? (
            <div className="rounded-xl bg-neutral-50 p-4 text-body-sm text-neutral-600">
              {L("এখন আপনার হাতে কোনো মাল নেই। আগে বাসা থেকে পিকআপ শেষ করুন।", "You currently have 0 kg of collected stock on hand. Complete household pickups first to accumulate stock.")}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitSale(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {stock.map((item) => {
                  const rate = dealerRate(selectedDealer.buyingRates, item.material, materials);
                  const maxSellable = item.availableKg ?? item.weightKg;
                  const val = selectedWeights[item.material] ?? 0;
                  return (
                    <div key={item.material} className="rounded-2xl border border-[#DCEFE4] bg-[#F7FCF9] p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-2 font-heading text-body-sm font-bold text-neutral-900">
                          <MaterialCategorySticker category={item.material} className="h-6 w-6 shrink-0" />
                          <span>{matName(item.material)}</span>
                        </span>
                        <span className="rounded-full bg-primary-50 px-2.5 py-1 font-data text-caption font-bold text-primary-700 border border-[#C6E7D7]">
                          ৳{rate}/kg
                        </span>
                      </div>
                      <p className="text-caption text-neutral-500 mb-2">
                        {L("আছে", "Available")}: <strong className="font-data">{maxSellable} {L("কেজি", "kg")}</strong>
                        {(item.committedKg ?? 0) > 0 && (
                          <span className="ml-1 text-warning-700">
                            ({item.committedKg} kg committed)
                          </span>
                        )}
                      </p>
                      <label className="block text-caption font-semibold text-neutral-700 mb-1">
                        {L("বিক্রির ওজন (কেজি)", "Weight to Sell (kg)")}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max={maxSellable}
                        value={val}
                        onChange={(e) =>
                          setSelectedWeights((prev) => ({
                            ...prev,
                            [item.material]: Math.min(maxSellable, Math.max(0, Number(e.target.value))),
                          }))
                        }
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 font-data text-body-sm text-neutral-900"
                      />
                      <p className="mt-2 text-right font-data text-caption font-bold text-primary-700">
                        {L("মোট", "Subtotal")}: ৳{Math.round(val * rate)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                    {L("টাকা নেওয়ার উপায়", "Preferred Settlement Method")}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "MOBILE_BANKING")}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-body-sm text-neutral-900"
                  >
                    <option value="CASH">{locale === "bn" ? "হাতে হাতে নগদ" : "Cash on Handover"}</option>
                    <option value="MOBILE_BANKING">{locale === "bn" ? "বিকাশ / নগদ ট্রান্সফার" : "bKash / Nagad Transfer"}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                    {L("নোট (ইচ্ছা হলে)", "Notes (Optional)")}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Sorted PET bales, arriving at 4 PM"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-body-sm text-neutral-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-primary-600 px-6 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
                >
                  <span>{isSubmitting ? (locale === "bn" ? "পাঠানো হচ্ছে…" : "Submitting...") : locale === "bn" ? "ডিলারের কাছে বিক্রি জমা দিন" : "Submit Sale to Dealer"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <DealerOffers
        offers={transactions.filter((tx) => tx.initiatedBy === "DEALER" && tx.status === "PENDING" && !tx.collectorAgreedAt)}
        onAnswered={() => void loadData()}
      />

      {/* Dealers Directory Grid */}
      <section aria-labelledby="dealers-grid-heading">
        <h2 id="dealers-grid-heading" className="font-heading text-h3 font-bold text-neutral-900 mb-4">
          {L("যাচাইকৃত ভাঙারি ডিলার ও রিসাইক্লার", "Verified Scrap Dealers & Recyclers")} ({dealers.length})
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {dealers.map((dealer) => (
              <div
                key={dealer.id}
                className="flex flex-col justify-between rounded-3xl border border-[#DFECE5] bg-gradient-to-b from-white via-white to-[#F4FAF7] p-5 sm:p-6 shadow-sm hover:border-primary-300 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E6F6EE] text-[#147D64]">
                        <Building2 className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="font-heading text-h4 font-bold text-neutral-900">
                          {dealer.businessName}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-1 text-[11px] font-bold text-primary-700">
                            <ShieldCheck className="h-3 w-3" />
                            {dealer.verificationStatus === "APPROVED" ? L("যাচাইকৃত ক্রেতা", "Verified Buyer") : L("নিবন্ধিত ক্রেতা", "Registered Buyer")}
                          </span>
                          <span className="text-caption text-neutral-500">{dealer.businessType}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1 text-body-sm text-neutral-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary-600 shrink-0" />
                      <span>{dealer.serviceArea} · {dealer.formattedAddress}</span>
                    </p>
                    {dealer.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-primary-600 shrink-0" />
                        <span className="font-data">{dealer.phone}</span>
                      </p>
                    )}
                  </div>

                  {/* Buying Rates Chips with Stickers */}
                  <div className="mt-4 pt-3 border-t border-neutral-100">
                    <span className="text-caption font-semibold text-neutral-500 block mb-2">
                      {L("আনুমানিক কেনার দর (টাকা / কেজি):", "Indicative Buying Rates (BDT / kg):")}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(dealer.buyingRates).map(([cat, rate]) => (
                        <div
                          key={cat}
                          className="flex items-center gap-2 rounded-xl border border-[#DFECE5] bg-white px-2 py-1 shadow-sm"
                        >
                          <MaterialCategorySticker category={cat} className="h-8 w-9" />
                          <div className="min-w-0">
                            <span className="block text-[11px] font-bold text-neutral-700 truncate">{cat}</span>
                            <strong className="font-data text-caption font-extrabold text-[#15803D]">৳{rate}/kg</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-neutral-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenSaleModal(dealer)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 text-body-sm font-semibold text-white hover:bg-primary-700 transition-colors"
                  >
                    <span>{locale === "bn" ? "সংগ্রহ করা মাল বিক্রি করুন" : "Sell Collected Stock"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Commercial Sales History */}
      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-neutral-200 px-5 py-4">
          <h2 className="font-heading text-h3 font-bold text-neutral-900">
            {L("সাম্প্রতিক ডিলার বিক্রি", "Recent Commercial Sales (Pathway A)")}
          </h2>
          <p className="text-caption text-neutral-500">
            {L("সংগ্রহ করা মাল সরাসরি ডিলার ও রিসাইক্লারের কাছে বিক্রি", "Direct sales of collected stock to scrap dealers and recyclers")}
          </p>
        </div>

        {transactions.length === 0 ? (
          <div className="p-6 text-center text-body-sm text-neutral-500">
            {L("এখনো কোনো ডিলার বিক্রি নেই। মাল বিক্রি করতে ওপর থেকে একজন ক্রেতা বাছুন।", "No commercial sales recorded yet. Select a buyer above to sell your collected stock.")}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading text-body font-bold text-neutral-900">
                      {tx.dealer?.dealerProfile?.businessName || tx.dealer?.fullName || L("ভাঙারি ক্রেতা", "Scrap Buyer")}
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
                  <p className="text-body-sm text-neutral-600 mt-1">
                    {Array.isArray(tx.materials)
                      ? tx.materials.map((m) => `${matName(m.material)} ${fmt.kg(m.weightKg)} × ৳${fmt.num(m.pricePerKg)}`).join(" · ")
                      : ""}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="font-data text-data-base font-bold text-primary-700 block">
                    ৳{tx.totalAmountBdt}
                  </span>
                  <span className="font-data text-caption text-neutral-500">
                    {tx.totalWeightKg} kg · {tx.paymentMethod}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </CollectorMain>
  );
}

/** Purchase offers dealers made for this collector's stock: agree (then deliver) or decline. */
function DealerOffers({ offers, onAnswered }: { offers: DealerTransactionItem[]; onAnswered: () => void }) {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  if (offers.length === 0) return null;

  const answer = async (id: string, agree: boolean) => {
    setBusy(id);
    setError(null);
    try {
      await (agree ? agreeDealerOffer(id) : declineDealerOffer(id));
      onAnswered();
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-2xl border-2 border-warning-500/50 bg-warning-50 p-4 sm:p-5">
      <h2 className="font-heading text-[18px] font-bold text-neutral-900">{L("ডিলারদের প্রস্তাব", "Offers from dealers")}</h2>
      <p className="mt-1 text-[14px] text-neutral-700">{L("রাজি হলে মাল ডিলারের কাছে নিয়ে যান; তারা ওজন করে টাকা দেবেন।", "If you agree, take the material to the dealer; they weigh it and pay you.")}</p>
      {error && <p className="mt-2 text-[14px] text-error-700">{error}</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {offers.map((o) => (
          <li key={o.id} className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-neutral-900">{o.dealer?.dealerProfile?.businessName || o.dealer?.fullName || L("ডিলার", "Dealer")}</p>
              <p className="text-[14px] text-neutral-700">
                {o.materials.map((m) => `${mat(m.material)} ${f.kg(m.weightKg)} × ৳${f.num(m.pricePerKg)}`).join(" · ")}
              </p>
              <p className="mt-1 text-[17px] font-bold tabular-nums text-primary-800">{f.taka(o.totalAmountBdt)}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button type="button" disabled={busy === o.id} onClick={() => void answer(o.id, true)} className="min-h-[48px] rounded-lg bg-primary-700 px-4 text-[16px] font-semibold text-white disabled:opacity-60">
                {L("রাজি", "Agree")}
              </button>
              <button type="button" disabled={busy === o.id} onClick={() => void answer(o.id, false)} className="min-h-[48px] rounded-lg border-2 border-neutral-300 bg-white px-4 text-[16px] font-semibold text-neutral-800 disabled:opacity-60">
                {L("না", "Decline")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

