"use client";

import { useL } from "@/lib/useL";
import { agreeDealerOffer, declineDealerOffer } from "@/lib/api/launch";
import { errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { dealerRate, useMaterials } from "@/lib/materials";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Building2, CheckCircle2, ChevronDown, MapPin, Phone, ShieldCheck, ArrowRight, Clock, XCircle } from "lucide-react";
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
import { portalType } from "@/components/portalType";

interface StockItem {
  id: string;
  material: WasteCategory;
  weightKg: number;
  availableKg?: number;
  committedKg?: number;
}

export default function CollectorScrapBuyersPage() {
  const locale = useLocale();
  const L = useL();
  const saleCardRef = React.useRef<HTMLElement>(null);
  const fmt = useFormat();
  const tGroups = useTranslations("sell.groups");
  const shortMaterial = (cat: string) => (tGroups.has(cat as "PAPER") ? tGroups(cat as "PAPER") : matName(cat));
  // "SCRAP_DEALER" -> "Scrap dealer" / "ভাঙারি ডিলার"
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
  const matName = useMaterialLabel();
  const materials = useMaterials();
  const [dealers, setDealers] = React.useState<DealerDirectoryItem[]>([]);
  const [stock, setStock] = React.useState<StockItem[]>([]);
  const [transactions, setTransactions] = React.useState<DealerTransactionItem[]>([]);
  const [showAllSales, setShowAllSales] = React.useState(false);
  // Dealer rows show a summary; Details opens address, phone and rates.
  const [openDealerId, setOpenDealerId] = React.useState<string | null>(null);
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
      // Server messages are English; Bangla mode gets a Bangla line instead.
      setError(
        L(
          "ক্রেতাদের তালিকা আনা যায়নি। আবার চেষ্টা করুন।",
          err instanceof Error && err.message ? err.message : "Failed to load scrap buyers directory.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [L]);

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
    // The sale card sits above the dealer list; bring it into view on phones.
    requestAnimationFrame(() => saleCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDealer || isSubmitting) return;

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
      setError(
        L(
          "বিক্রির অনুরোধ পাঠানো যায়নি। ওজন মিলিয়ে আবার চেষ্টা করুন।",
          err instanceof Error && err.message ? err.message : "Could not submit sale transaction.",
        ),
      );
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
      <section className={`${portalType.headerCard} flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between`}>
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-primary-700 border border-[#C6E7D7] shadow-sm mb-3">
            <span>{L("ডিলারের কাছে বিক্রি", "Sell to dealers")}</span>
          </div>
          <h1 className={portalType.pageTitle}>
            {locale === "bn" ? "স্ক্র্যাপ ক্রেতা ও রিসাইক্লার ডিরেক্টরি" : "Scrap buyers and recyclers"}
          </h1>
          <p className={portalType.pageIntro}>
            {locale === "bn"
              ? "যাচাইকৃত ডিলার ও রিসাইক্লিং প্রতিষ্ঠানের প্রতি কেজি দর তুলনা করুন এবং আপনার সংগৃহীত স্টক সরাসরি বিক্রি করুন।"
              : "Compare per-kg buying rates from verified scrap dealers & recyclers across Dhaka and sell your collected stock."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-[#D4ECE0] bg-white/95 px-4 py-3 shadow-sm">
            <span className="block text-caption font-medium text-neutral-500">{L("হাতে থাকা মাল", "Stock on hand")}</span>
            <span className="font-data text-data-lg font-bold tabular-nums text-neutral-900">
              {fmt.num(totalStockKg)} <span className="font-body text-body-sm font-semibold text-neutral-500">{L("কেজি", "kg")}</span>
            </span>
          </div>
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
        <section ref={saleCardRef} className="scroll-mt-24 rounded-3xl border border-[#147D64] bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 mb-4">
            <div className="min-w-0 break-words">
              <span className="text-caption font-semibold text-[#147D64]">
                {L("ডিলারের কাছে বিক্রি লিখুন", "Record a sale to a dealer")}
              </span>
              <h2 className={`${portalType.sectionTitle} mt-0.5`}>
                {L(`${selectedDealer.businessName}-এর কাছে মাল বিক্রি`, `Sell stock to ${selectedDealer.businessName}`)}
              </h2>
              <p className="text-body-sm text-neutral-600">{selectedDealer.formattedAddress}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDealer(null)}
              className="min-h-[40px] shrink-0 rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-600 hover:bg-neutral-50"
            >
              {L("বাতিল", "Cancel")}
            </button>
          </div>

          {totalStockKg <= 0 ? (
            <div className="rounded-xl bg-neutral-50 p-4 text-body-sm text-neutral-600">
              {L("এখন আপনার হাতে কোনো মাল নেই। আগে বাসা থেকে পিকআপ শেষ করুন।", "You currently have 0 kg of collected stock on hand. Complete household pickups first to accumulate stock.")}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitSale(e)} className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-neutral-200">
                <div className="hidden grid-cols-12 gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-caption text-neutral-500 sm:grid">
                  <span className="col-span-4">{L("মাল", "Material")}</span>
                  <span className="col-span-2 text-right">{L("দর", "Rate")}</span>
                  <span className="col-span-2 text-right">{L("আছে", "Available")}</span>
                  <span className="col-span-2">{L("বিক্রির ওজন (কেজি)", "Weight to sell (kg)")}</span>
                  <span className="col-span-2 text-right">{L("মোট", "Subtotal")}</span>
                </div>
                <ul className="divide-y divide-neutral-100">
                  {stock.map((item) => {
                    const rate = dealerRate(selectedDealer.buyingRates, item.material, materials);
                    const maxSellable = item.availableKg ?? item.weightKg;
                    const val = selectedWeights[item.material] ?? 0;
                    return (
                      <li key={item.material} className="grid grid-cols-2 items-center gap-x-3 gap-y-2 px-4 py-3 text-body-sm sm:grid-cols-12">
                        <span className="col-span-2 flex min-w-0 items-center gap-2 font-semibold text-neutral-900 sm:col-span-4">
                          <MaterialCategorySticker category={item.material} className="h-6 w-7 shrink-0" />
                          <span className="truncate">{matName(item.material)}</span>
                        </span>
                        <span className="tabular-nums text-neutral-700 sm:col-span-2 sm:text-right">
                          ৳{fmt.num(rate)}/{L("কেজি", "kg")}
                        </span>
                        <span className="text-right tabular-nums text-neutral-500 sm:col-span-2">
                          {fmt.kg(maxSellable)}
                          {(item.committedKg ?? 0) > 0 && (
                            <span className="block text-caption text-warning-700">
                              {L(`${fmt.kg(item.committedKg ?? 0)} অন্য বিক্রিতে রাখা`, `${fmt.kg(item.committedKg ?? 0)} set aside`)}
                            </span>
                          )}
                        </span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max={maxSellable}
                          value={val}
                          aria-label={`${L("বিক্রির ওজন (কেজি)", "Weight to sell (kg)")}: ${matName(item.material)}`}
                          onChange={(e) =>
                            setSelectedWeights((prev) => ({
                              ...prev,
                              [item.material]: Math.min(maxSellable, Math.max(0, Number(e.target.value))),
                            }))
                          }
                          className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-body-sm tabular-nums text-neutral-900 focus:border-[#147D64] focus:outline-none sm:col-span-2"
                        />
                        <span className="text-right font-semibold tabular-nums text-neutral-900 sm:col-span-2">{fmt.taka(val * rate)}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-4 py-3 text-body-sm">
                  <span className="font-semibold text-neutral-900">{L("মোট", "Total")}</span>
                  <span className="font-data text-body font-bold tabular-nums text-[#147D64]">
                    {fmt.taka(
                      stock.reduce(
                        (sum, item) =>
                          sum + (selectedWeights[item.material] ?? 0) * dealerRate(selectedDealer.buyingRates, item.material, materials),
                        0,
                      ),
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sale-payment-method" className="block text-body-sm font-semibold text-neutral-800 mb-1">
                    {L("টাকা নেওয়ার উপায়", "How you'll be paid")}
                  </label>
                  <select
                    id="sale-payment-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "MOBILE_BANKING")}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-body-sm text-neutral-900"
                  >
                    <option value="CASH">{locale === "bn" ? "হাতে হাতে নগদ" : "Cash on handover"}</option>
                    <option value="MOBILE_BANKING">{locale === "bn" ? "বিকাশ / নগদ ট্রান্সফার" : "bKash / Nagad transfer"}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sale-notes" className="block text-body-sm font-semibold text-neutral-800 mb-1">
                    {L("নোট (ইচ্ছা হলে)", "Notes (optional)")}
                  </label>
                  <input
                    id="sale-notes"
                    type="text"
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={L("যেমন: বাছাই করা প্লাস্টিক, বিকেল ৪টায় আসছি", "e.g. sorted plastic, arriving at 4 PM")}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-body-sm text-neutral-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white hover:bg-[#0F6550] disabled:opacity-50"
                >
                  <span>{isSubmitting ? (locale === "bn" ? "পাঠানো হচ্ছে…" : "Submitting...") : locale === "bn" ? "ডিলারের কাছে বিক্রি জমা দিন" : "Submit sale to dealer"}</span>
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
        <h2 id="dealers-grid-heading" className={`${portalType.sectionTitle} mb-3`}>
          {L("যাচাইকৃত ভাঙারি ডিলার ও রিসাইক্লার", "Verified scrap dealers and recyclers")} ({fmt.num(dealers.length)})
        </h2>

        {isLoading ? (
          <div className="h-48 animate-pulse rounded-3xl border border-neutral-200 bg-white" />
        ) : dealers.length === 0 ? (
          <p className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-8 text-center text-body-sm text-neutral-600 shadow-sm">
            {error
              ? L("তালিকা আনা যায়নি।", "The list could not be loaded.")
              : L("এখনো কোনো যাচাইকৃত ক্রেতা নেই। পরে আবার দেখুন।", "No verified buyers yet. Please check back later.")}
            {error && (
              <button
                type="button"
                onClick={() => void loadData()}
                className="ml-2 inline-flex min-h-[40px] items-center rounded-full px-3 font-semibold text-[#147D64] hover:bg-[#F4FBF7]"
              >
                {L("আবার চেষ্টা করুন", "Try again")}
              </button>
            )}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            {dealers.map((dealer) => {
              const open = openDealerId === dealer.id;
              return (
                <li key={dealer.id} className="px-5 py-4 sm:px-6">
                  {/* Summary: who, what kind, where; Details and Sell */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF7F0] text-[#147D64]">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-body !font-semibold text-neutral-900">{dealer.businessName}</h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-neutral-500">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#147D64]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {dealer.verificationStatus === "APPROVED" ? L("যাচাইকৃত ক্রেতা", "Verified buyer") : L("নিবন্ধিত ক্রেতা", "Registered buyer")}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{businessTypeLabel(dealer.businessType)}</span>
                          {dealer.serviceArea && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{dealer.serviceArea}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`dealer-details-${dealer.id}`}
                        onClick={() => setOpenDealerId(open ? null : dealer.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:border-primary-300 hover:text-primary-800"
                      >
                        <span>{L("বিস্তারিত", "Details")}</span>
                        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSaleModal(dealer)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
                      >
                        <span>{L("বিক্রি করুন", "Sell")}</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Details: address, phone and buying rates */}
                  {open && (
                    <div id={`dealer-details-${dealer.id}`} className="mt-4 flex flex-col gap-3 border-t border-neutral-100 pt-4 sm:pl-[52px]">
                      {/* contact on one line */}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-body-sm text-neutral-600">
                        <p className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
                          <span>{dealer.formattedAddress}</span>
                        </p>
                        {dealer.phone && (
                          <a href={`tel:${dealer.phone}`} className="inline-flex items-center gap-1.5 hover:text-[#147D64]">
                            <Phone className="h-4 w-4 shrink-0 text-neutral-400" />
                            <span className="tabular-nums">{dealer.phone}</span>
                          </a>
                        )}
                      </div>
                      {/* rates across the full width */}
                      <div className="min-w-0">
                        <p className="text-caption font-medium text-neutral-500">{L("আনুমানিক কেনার দর", "Indicative buying rates")}</p>
                        <ul className="mt-1.5 flex flex-wrap gap-2">
                          {Object.entries(dealer.buyingRates).map(([cat, rate]) => (
                            <li
                              key={cat}
                              title={matName(cat)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#E3F0E9] bg-[#F6FBF8] py-1 pl-1.5 pr-3 text-body-sm"
                            >
                              <MaterialCategorySticker category={cat} className="h-5 w-6 shrink-0" />
                              <span className="text-neutral-700">{shortMaterial(cat)}</span>
                              <span className="font-semibold tabular-nums text-[#147D64]">
                                ৳{fmt.num(Number(rate))}/{L("কেজি", "kg")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Recent Commercial Sales History */}
      <section className="rounded-3xl border border-[#DFECE5] bg-white px-5 pt-5 shadow-sm sm:px-6 sm:pt-6">
        <div>
          <h2 className={portalType.sectionTitle}>
            {L("সাম্প্রতিক ডিলার বিক্রি", "Recent sales to dealers")}
          </h2>
          <p className={portalType.sectionIntro}>
            {L("সংগ্রহ করা মাল সরাসরি ডিলার ও রিসাইক্লারের কাছে বিক্রি", "Direct sales of collected stock to scrap dealers and recyclers")}
          </p>
        </div>

        {transactions.length === 0 ? (
          <div className="py-8 text-center text-body-sm text-neutral-500">
            {L("এখনো কোনো ডিলার বিক্রি নেই। মাল বিক্রি করতে ওপর থেকে একজন ক্রেতা বাছুন।", "No commercial sales recorded yet. Select a buyer above to sell your collected stock.")}
          </div>
        ) : (
          <div className="mt-2 divide-y divide-neutral-100">
            {(showAllSales ? transactions : transactions.slice(0, 5)).map((tx) => (
              <div key={tx.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">
                      {tx.dealer?.dealerProfile?.businessName || tx.dealer?.fullName || L("ভাঙারি ক্রেতা", "Scrap buyer")}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold",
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
                      {tx.status === "ACCEPTED"
                        ? L("সম্পন্ন", "Completed")
                        : tx.status === "REJECTED"
                          ? L("বাতিল", "Declined")
                          : L("অপেক্ষায়", "Pending")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-caption text-neutral-500">
                    {Array.isArray(tx.materials)
                      ? tx.materials.map((m) => `${matName(m.material)} ${fmt.kg(m.weightKg)} × ৳${fmt.num(m.pricePerKg)}`).join(" · ")
                      : ""}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="block text-body font-bold tabular-nums text-neutral-900">
                    {fmt.taka(Number(tx.totalAmountBdt))}
                  </span>
                  <span className="text-caption text-neutral-500">
                    {fmt.kg(Number(tx.totalWeightKg))} ·{" "}
                    {tx.paymentMethod === "CASH"
                      ? L("নগদ", "Cash")
                      : tx.paymentMethod === "MOBILE_BANKING"
                        ? L("বিকাশ / নগদ", "bKash / Nagad")
                        : tx.paymentMethod}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {transactions.length > 5 && (
          <div className="flex justify-center border-t border-neutral-100 py-2">
            <button
              type="button"
              onClick={() => setShowAllSales((v) => !v)}
              className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
            >
              {showAllSales ? L("কম দেখুন", "Show less") : L("আরও দেখুন", "Show more")}
            </button>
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
    <section className="rounded-3xl border border-warning-500/40 bg-warning-50 p-4 sm:p-5">
      <h2 className={`${portalType.sectionTitle} font-heading`}>{L("ডিলারদের প্রস্তাব", "Offers from dealers")}</h2>
      <p className="mt-1 text-[14px] text-neutral-700">{L("রাজি হলে মাল ডিলারের কাছে নিয়ে যান; তারা ওজন করে টাকা দেবেন।", "If you agree, take the material to the dealer; they weigh it and pay you.")}</p>
      {error && <p className="mt-2 text-[14px] text-error-700">{error}</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {offers.map((o) => (
          <li key={o.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-neutral-900">{o.dealer?.dealerProfile?.businessName || o.dealer?.fullName || L("ডিলার", "Dealer")}</p>
              <p className="text-[14px] text-neutral-700">
                {o.materials.map((m) => `${mat(m.material)} ${f.kg(m.weightKg)} × ৳${f.num(m.pricePerKg)}`).join(" · ")}
              </p>
              <p className="mt-1 text-[17px] font-bold tabular-nums text-primary-800">{f.taka(o.totalAmountBdt)}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button type="button" disabled={busy === o.id} onClick={() => void answer(o.id, true)} className="min-h-[44px] rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white hover:bg-[#0F6550] disabled:opacity-60">
                {L("রাজি", "Agree")}
              </button>
              <button type="button" disabled={busy === o.id} onClick={() => void answer(o.id, false)} className="min-h-[44px] rounded-full border border-neutral-200 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60">
                {L("না", "Decline")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

