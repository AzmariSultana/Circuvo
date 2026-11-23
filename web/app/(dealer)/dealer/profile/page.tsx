"use client";

import { errorText, useMaterialLabel } from "@/components/staff/StaffUI";
import { dealerRate, useMaterials } from "@/lib/materials";
import { useL } from "@/lib/useL";

import * as React from "react";
import { CheckCircle2, Clock, ShieldAlert, ShieldCheck } from "lucide-react";
import { Input } from "@/components/Input";
import { Select } from "@/components/Select";
import { portalType } from "@/components/portalType";
import { cn } from "@/lib/utils";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import {
  getDealerDashboard,
  updateDealerProfile,
  type WasteCategory,
} from "@/lib/api/dealers";
import { useDealerAccount } from "@/lib/dealerAccount";

type BusinessType = "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR";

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
  const { refetchAccount } = useDealerAccount();
  // A rate per family plus every sub-type on sale (copper must not default to the metal rate).
  const rateKeys = materials.length
    ? materials.filter((m) => m.isActive && m.family !== "ORGANIC").map((m) => m.key)
    : ALL_CATEGORIES;
  const [businessName, setBusinessName] = React.useState("");
  const [businessType, setBusinessType] = React.useState<BusinessType>("SCRAP_DEALER");
  const [tradeLicenseNumber, setTradeLicenseNumber] = React.useState("");
  const [serviceArea, setServiceArea] = React.useState("");
  const [formattedAddress, setFormattedAddress] = React.useState("");
  const [verificationStatus, setVerificationStatus] = React.useState<string>("PENDING");
  const [rejectionReason, setRejectionReason] = React.useState<string | null>(null);
  // Values the admin approved: changing one of these sends the business back to review.
  const [approved, setApproved] = React.useState({ businessName: "", businessType: "", tradeLicenseNumber: "" });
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
  // If the profile never loaded, saving would overwrite it with the empty form and default rates.
  const [loadFailed, setLoadFailed] = React.useState(false);

  React.useEffect(() => {
    setIsLoading(true);
    getDealerDashboard()
      .then((res) => {
        const p = res.profile;
        setBusinessName(p.businessName || "");
        setBusinessType((p.businessType as BusinessType) || "SCRAP_DEALER");
        setTradeLicenseNumber(p.tradeLicenseNumber || "");
        setServiceArea(p.serviceArea || L("ঢাকা", "Dhaka"));
        setFormattedAddress(p.formattedAddress || "");
        setVerificationStatus(p.verificationStatus);
        setRejectionReason(p.verificationRejectionReason);
        setApproved({ businessName: p.businessName || "", businessType: p.businessType || "", tradeLicenseNumber: p.tradeLicenseNumber || "" });
        if (p.buyingRates) {
          setBuyingRates((prev) => ({ ...prev, ...p.buyingRates }));
        }
      })
      .catch((err: unknown) => {
        setError(errorText(err, L));
        setLoadFailed(true);
      })
      .finally(() => setIsLoading(false));
  }, [L]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loadFailed || isSaving) return;
    setIsSaving(true);
    setError(null);
    setSavedSuccess(false);
    try {
      const res = await updateDealerProfile({
        businessName,
        businessType,
        tradeLicenseNumber,
        serviceArea,
        formattedAddress,
        acceptedCategories: ALL_CATEGORIES,
        buyingRates,
      });
      setVerificationStatus(res.profile.verificationStatus);
      setRejectionReason(res.profile.verificationRejectionReason);
      setSavedSuccess(true);
      refetchAccount();
    } catch (err: unknown) {
      setError(errorText(err, L));
    } finally {
      setIsSaving(false);
    }
  };

  const status =
    verificationStatus === "APPROVED"
      ? { text: L("যাচাইকৃত ব্যবসা", "Verified business"), cls: "bg-[#EAF7F0] text-[#147D64]", Icon: ShieldCheck }
      : verificationStatus === "REJECTED"
        ? { text: L("যাচাই হয়নি", "Not verified"), cls: "bg-error-50 text-error-700", Icon: ShieldAlert }
        : { text: L("যাচাইয়ের অপেক্ষায়", "Verification pending"), cls: "bg-warning-50 text-warning-700", Icon: Clock };

  const typeOptions = [
    { value: "SCRAP_DEALER", label: L("ভাঙারি ডিলার", "Scrap dealer") },
    { value: "RECYCLER", label: L("রিসাইক্লার / প্রক্রিয়াকারী", "Recycler / processor") },
    { value: "AGGREGATOR", label: L("পাইকারি সংগ্রাহক", "Wholesale aggregator") },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-32 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-white to-[#EAF7F1]" />
        <div className="h-64 rounded-3xl border border-[#DFECE5] bg-white" />
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{L("দর ও প্রোফাইল", "Rates & profile")}</h1>
            <p className={portalType.pageIntro}>
              {L("ব্যবসার তথ্য আর কেজি প্রতি কেনার দর। কালেক্টররা ভাঙারি ক্রেতার তালিকায় এগুলো দেখেন।", "Your business details and per-kg buying rates. Collectors see them in the scrap buyers list.")}
            </p>
          </div>
          <span className={cn("inline-flex shrink-0 items-center gap-1 self-start rounded-full px-2.5 py-1 text-caption font-semibold", status.cls)}>
            <status.Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {status.text}
          </span>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {verificationStatus !== "APPROVED" ? (
        <section
          role="status"
          className={cn(
            "rounded-2xl border px-5 py-4 text-body-sm",
            verificationStatus === "REJECTED" ? "border-error-500/30 bg-error-50" : "border-warning-500/30 bg-warning-50",
          )}
        >
          <p className="font-semibold text-neutral-900">
            {verificationStatus === "REJECTED"
              ? L("আপনার ব্যবসা এখনো অনুমোদিত হয়নি", "Your business isn't approved yet")
              : L("অ্যাডমিনের অনুমোদনের পর পোর্টাল খুলবে", "Your portal opens once an admin approves it")}
          </p>
          <p className="mt-1 text-neutral-700">
            {verificationStatus === "REJECTED"
              ? L("নিচের তথ্য ঠিক করে সংরক্ষণ করুন, আবার যাচাইয়ে যাবে।", "Fix the details below and save. It goes back for review.")
              : L(
                  "ব্যবসার নাম, ট্রেড লাইসেন্স নম্বর আর ঠিকানা দিয়ে সংরক্ষণ করুন। অনুমোদন হলে ইমেইল ও নোটিফিকেশনে জানাব।",
                  "Add your business name, trade licence number and address, then save. We'll email and notify you once it's approved.",
                )}
          </p>
          {verificationStatus === "REJECTED" && rejectionReason?.trim() && (
            <p className="mt-2 rounded-xl border border-error-500/30 bg-white px-3 py-2 text-error-700">
              <span className="font-semibold text-neutral-900">{L("অ্যাডমিনের কারণ", "Reason from admin")}: </span>
              {rejectionReason}
            </p>
          )}
        </section>
      ) : (
        (businessName !== approved.businessName ||
          businessType !== approved.businessType ||
          tradeLicenseNumber !== approved.tradeLicenseNumber) && (
          <p role="status" className="rounded-2xl border border-warning-500/30 bg-warning-50 px-5 py-3 text-body-sm text-warning-700">
            {L(
              "ব্যবসার নাম, ধরন বা ট্রেড লাইসেন্স বদলালে অ্যাডমিন আবার যাচাই না করা পর্যন্ত পোর্টাল বন্ধ থাকবে।",
              "Changing your business name, type or trade licence pauses your portal until an admin checks it again.",
            )}
          </p>
        )
      )}

      <section className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("ব্যবসার তথ্য", "Business details")}</h2>
          <p className={portalType.sectionIntro}>{L("যাচাইয়ের জন্য ট্রেড লাইসেন্স আর ঠিকানা দিন", "Add your trade licence and address for verification")}</p>
        </div>
        <div className="grid grid-cols-1 items-start gap-4 px-5 pb-5 pt-4 sm:grid-cols-2 sm:px-6 sm:pb-6 lg:grid-cols-3">
          <Input
            label={L("ব্যবসার নাম", "Business name")}
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
          <Select
            label={L("ব্যবসার ধরন", "Business type")}
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as BusinessType)}
            options={typeOptions}
          />
          <Input
            label={L("ট্রেড লাইসেন্স নম্বর", "Trade licence number")}
            value={tradeLicenseNumber}
            onChange={(e) => setTradeLicenseNumber(e.target.value)}
            placeholder="TRAD/DNCC/..."
          />
          <Input
            label={L("সেবা এলাকা", "Service area")}
            value={serviceArea}
            onChange={(e) => setServiceArea(e.target.value)}
            placeholder={L("যেমন: তেজগাঁও, মিরপুর", "e.g. Tejgaon, Mirpur")}
          />
          <Input
            label={L("ডিপোর ঠিকানা", "Depot address")}
            value={formattedAddress}
            onChange={(e) => setFormattedAddress(e.target.value)}
            placeholder={L("ঢাকায় ডিপোর পূর্ণ ঠিকানা", "Full depot address in Dhaka")}
            wrapperClassName="sm:col-span-2"
          />
        </div>
      </section>

      <section className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("কেনার দর", "Buying rates")}</h2>
          <p className={portalType.sectionIntro}>
            {L("কেজি প্রতি টাকা। ফাঁকা রাখলে আজকের বাজারদর ধরা হবে।", "Taka per kg. Leave a box empty to use today's market price.")}
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-x-8 px-5 pb-3 pt-2 sm:px-6 md:grid-cols-2">
          {rateKeys.map((cat) => (
            <li key={cat} className="flex items-center gap-3 border-b border-neutral-100 py-2.5">
              <MaterialCategorySticker category={cat} className="h-7 w-8 shrink-0" />
              <label htmlFor={`rate-${cat}`} className="min-w-0 flex-1 truncate text-body-sm font-medium text-neutral-800">
                {matName(cat)}
              </label>
              <div className="relative w-32 shrink-0">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-body-sm text-neutral-400">৳</span>
                <input
                  id={`rate-${cat}`}
                  type="number"
                  inputMode="decimal"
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
                  className="h-10 w-full rounded-lg border border-neutral-200 bg-white pl-7 pr-11 text-right text-body-sm tabular-nums text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-caption text-neutral-400">/{L("কেজি", "kg")}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* One save for both sections */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        {savedSuccess && (
          <p role="status" className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-[#147D64]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {L("সংরক্ষণ হয়েছে", "Saved")}
          </p>
        )}
        <button
          type="submit"
          disabled={isSaving || loadFailed}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:bg-neutral-100 disabled:text-neutral-500"
        >
          {isSaving ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ করুন", "Save changes")}
        </button>
      </div>
    </form>
  );
}
