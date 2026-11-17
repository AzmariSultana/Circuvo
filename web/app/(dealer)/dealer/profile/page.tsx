"use client";

import { useMaterialLabel } from "@/components/staff/StaffUI";
import { dealerRate, useMaterials } from "@/lib/materials";
import { useL } from "@/lib/useL";

import * as React from "react";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import {
  getDealerDashboard,
  updateDealerProfile,
  type WasteCategory,
} from "@/lib/api/dealers";

const ALL_CATEGORIES: WasteCategory[] = [
  "PLASTIC",
  "PAPER",
  "METAL",
  "GLASS",
  "ELECTRONIC",
  "OTHER",
];

export default function DealerProfilePage() {
  const L = useL();
  const matName = useMaterialLabel();
  const materials = useMaterials();
  // A rate per family plus every sub-type on sale (copper must not default to the metal rate).
  const rateKeys = materials.length
    ? materials.filter((m) => m.isActive && m.family !== "ORGANIC").map((m) => m.key)
    : ALL_CATEGORIES;
  const [businessName, setBusinessName] = React.useState("");
  const [businessType, setBusinessType] = React.useState<"SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR">("SCRAP_DEALER");
  const [tradeLicenseNumber, setTradeLicenseNumber] = React.useState("");
  const [serviceArea, setServiceArea] = React.useState("");
  const [formattedAddress, setFormattedAddress] = React.useState("");
  const [verificationStatus, setVerificationStatus] = React.useState<string>("PENDING");
  const [buyingRates, setBuyingRates] = React.useState<Record<string, number>>({
    PLASTIC: 32,
    PAPER: 18,
    METAL: 58,
    GLASS: 8,
    ELECTRONIC: 120,
    OTHER: 12,
  });

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = React.useState(false);

  React.useEffect(() => {
    setIsLoading(true);
    getDealerDashboard()
      .then((res) => {
        const p = res.profile;
        setBusinessName(p.businessName || "");
        setBusinessType((p.businessType as "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR") || "SCRAP_DEALER");
        setTradeLicenseNumber(p.tradeLicenseNumber || "");
        setServiceArea(p.serviceArea || L("ঢাকা", "Dhaka"));
        setFormattedAddress(p.formattedAddress || "");
        setVerificationStatus(p.verificationStatus);
        if (p.buyingRates) {
          setBuyingRates((prev) => ({ ...prev, ...p.buyingRates }));
        }
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : L("ডিলারের প্রোফাইল আনা যায়নি।", "Failed to load dealer profile.")),
      )
      .finally(() => setIsLoading(false));
  }, [L]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSavedSuccess(false);
    try {
      await updateDealerProfile({
        businessName,
        businessType,
        tradeLicenseNumber,
        serviceArea,
        formattedAddress,
        acceptedCategories: ALL_CATEGORIES,
        buyingRates,
      });
      setSavedSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("ডিলারের প্রোফাইল সংরক্ষণ করা যায়নি।", "Failed to save dealer profile."));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-neutral-200 bg-white p-6" />;
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E1F5EB] text-[#00734D] border border-[#BFDFCF] shadow-sm">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-heading text-h2 font-bold text-neutral-900">
                {L("ব্যবসার প্রোফাইল ও কেনার দর", "Business profile & buying rates")}
              </h1>
              <p className="text-body-sm text-neutral-600">
                {L("প্রতিষ্ঠানের তথ্য ও কালেক্টরদের দেখানো কেজি প্রতি কেনার দর ঠিক করুন।", "Configure your enterprise details and live per-kg buying rates visible to collectors.")}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-primary-700 border border-[#C6E7D7] shadow-sm">
            <ShieldCheck className="h-4 w-4" />
            {verificationStatus}
          </span>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {savedSuccess && (
        <div className="rounded-2xl border border-primary-300 bg-primary-50 p-4 text-body-sm font-semibold text-primary-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-primary-700" />
          <span>{L("আপনার ব্যবসার প্রোফাইল ও কেনার দর হালনাগাদ হয়েছে।", "Your business profile and buying rates have been updated.")}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-6">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <h2 className="font-heading text-h3 font-bold text-neutral-900">
            {L("প্রতিষ্ঠানের তথ্য", "Enterprise Information")}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                {L("ব্যবসা / প্রতিষ্ঠানের নাম", "Business / Enterprise Name")}
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                {L("প্রতিষ্ঠানের ধরন", "Facility Type")}
              </label>
              <select
                value={businessType}
                onChange={(e) =>
                  setBusinessType(e.target.value as "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR")
                }
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              >
                <option value="SCRAP_DEALER">{L("ভাঙারি ডিলার", "Scrap Dealer (Bhangari Hub)")}</option>
                <option value="RECYCLER">{L("শিল্প রিসাইক্লার / প্রক্রিয়াকারী", "Industrial Recycler / Processor")}</option>
                <option value="AGGREGATOR">{L("পাইকারি সংগ্রাহক", "Wholesale Aggregator")}</option>
              </select>
            </div>

            <div>
              <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                {L("ট্রেড লাইসেন্স নম্বর", "Trade License Number")}
              </label>
              <input
                type="text"
                value={tradeLicenseNumber}
                onChange={(e) => setTradeLicenseNumber(e.target.value)}
                placeholder="TRAD/DNCC/..."
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                {L("সেবা এলাকা", "Service Area / Zones")}
              </label>
              <input
                type="text"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                placeholder={L("যেমন: তেজগাঁও / মিরপুর / উত্তরা", "e.g., Tejgaon / Mirpur / Uttara")}
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
              {L("ডিপো / প্রতিষ্ঠানের ঠিকানা", "Depot / Facility Address")}
            </label>
            <input
              type="text"
              value={formattedAddress}
              onChange={(e) => setFormattedAddress(e.target.value)}
              placeholder={L("ঢাকায় ডিপোর পূর্ণ ঠিকানা", "Full depot address in Dhaka")}
              className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <h2 className="font-heading text-h3 font-bold text-neutral-900">
              {L("প্রকাশিত কেনার দর (টাকা / কেজি)", "Published Buying Rates (BDT per kg)")}
            </h2>
            <p className="text-caption text-neutral-500">
              {L("কালেক্টররা মাল বিক্রির জায়গা বাছার সময় ভাঙারি ক্রেতার তালিকায় এই দর দেখেন।", "Collectors see these indicative rates in the Scrap Buyers Directory when choosing where to sell their stock.")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rateKeys.map((cat) => (
              <div key={cat} className="rounded-2xl border border-[#DCEFE4] bg-[#F7FCF9] p-4 shadow-sm">
                <label className="flex items-center gap-2.5 font-heading text-body-sm font-bold text-neutral-900 mb-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#D4ECE0] p-1">
                    <MaterialCategorySticker category={cat} className="h-7 w-7" />
                  </span>
                  <span>{matName(cat)} ({L("৳ / কেজি", "৳ / kg")})</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="5000"
                  value={buyingRates[cat] ?? ""}
                  placeholder={String(dealerRate(buyingRates, cat, materials))}
                  onChange={(e) =>
                    setBuyingRates((prev) => {
                      const next = { ...prev };
                      // Empty = no own rate: the sub-type falls back to today's catalogue price.
                      if (e.target.value === "") delete next[cat];
                      else next[cat] = Math.max(0, Number(e.target.value));
                      return next;
                    })
                  }
                  className="w-full rounded-xl border border-[#C6E7D7] bg-white px-3 py-2 font-data text-body text-neutral-900"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-primary-600 px-6 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : L("প্রোফাইল ও দর সংরক্ষণ করুন", "Save Profile & Rates")}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
