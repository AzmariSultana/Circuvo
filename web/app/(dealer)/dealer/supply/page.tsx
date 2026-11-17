"use client";

import { dealerRate, familyOf, useMaterials } from "@/lib/materials";
import { useL } from "@/lib/useL";

import * as React from "react";
import { MapPin, PackageSearch, Phone, Star, Truck } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { getCollectorSupply, getDealerDashboard, type CollectorSupplyItem, type WasteCategory } from "@/lib/api/dealers";
import { makeDealerOffer } from "@/lib/api/launch";
import { Field, Modal, PrimaryButton, SecondaryButton, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { cn } from "@/lib/utils";

export default function DealerSupplyPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [offerFor, setOfferFor] = React.useState<CollectorSupplyItem | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [supply, setSupply] = React.useState<CollectorSupplyItem[]>([]);
  const [materialFilter, setMaterialFilter] = React.useState<string>("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    getCollectorSupply()
      .then((res) => setSupply(res.supply ?? []))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : L("কালেক্টরদের মালের তালিকা আনা যায়নি।", "Failed to load collector supply.")),
      )
      .finally(() => setIsLoading(false));
  }, [L]);

  const filtered = React.useMemo(() => {
    if (materialFilter === "ALL") return supply;
    return supply.filter((s) => s.materials.some((m) => familyOf(m.material) === materialFilter));
  }, [supply, materialFilter]);

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden flex flex-col gap-4 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-h1 font-bold text-neutral-900">
            {L("কালেক্টরদের কাছে থাকা মাল", "Available Collector Supply")}
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600">
            {L("ঢাকা জুড়ে যাচাইকৃত কালেক্টরদের কাছে কেনার জন্য প্রস্তুত মাল।", "Live recyclable stock held by verified collectors across Dhaka ready for commercial purchase.")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["ALL", "PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMaterialFilter(cat)}
              className={cn(
                "rounded-xl px-3 py-2 text-caption font-semibold transition-colors",
                materialFilter === cat
                  ? "bg-primary-700 text-white shadow-sm"
                  : "border border-[#C5E3D4] bg-white/90 text-neutral-700 hover:bg-white",
              )}
            >
              {cat === "ALL" ? L("সব", "All") : mat(cat)}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center">
          <PackageSearch className="mx-auto h-10 w-10 text-primary-600 mb-3" />
          <h2 className="font-heading text-h3 font-bold text-neutral-900">{L("মিলছে এমন কোনো মাল নেই", "No Matching Stock Available")}</h2>
          <p className="text-body-sm text-neutral-600 mt-1">
            {L("কালেক্টররা বাসা থেকে পিকআপ শেষ করলে তাদের বাছাই করা মাল এখানে নিজে থেকেই দেখাবে।", "When collectors complete household pickups, their sorted inventory appears here automatically.")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.collectorId}
              className="rounded-3xl border border-[#DFECE5] bg-gradient-to-b from-white via-white to-[#F4FAF7] p-5 sm:p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-heading text-h4 font-bold text-neutral-900">
                        {item.collectorName}
                      </h2>
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-[11px] font-bold",
                          item.isAvailable
                            ? "bg-primary-50 text-primary-700"
                            : "bg-neutral-100 text-neutral-600",
                        )}
                      >
                        {item.isAvailable ? L("অনলাইন", "Online") : L("অফলাইন", "Offline")}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-caption text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-primary-600" />
                        {item.serviceArea}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Truck className="h-4 w-4 text-primary-600" />
                        {item.vehicleType}
                      </span>
                      {item.averageRating !== null && (
                        <span className="inline-flex items-center gap-1 font-data font-semibold text-neutral-700">
                          <Star className="h-4 w-4 text-warning-500" />
                          {item.averageRating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-caption text-neutral-500 block">{L("মোট মাল", "Total Stock")}</span>
                    <span className="font-data text-data-lg font-extrabold text-primary-700">
                      {f.kg(item.totalWeightKg)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-neutral-100">
                  <span className="text-caption font-semibold text-neutral-500 block mb-2">
                    {L("হাতে থাকা মাল:", "Materials on Hand:")}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {item.materials.map((m) => (
                      <div
                        key={m.material}
                        className="flex items-center gap-2 rounded-xl border border-[#DFECE5] bg-white px-2 py-1 shadow-sm"
                      >
                        <MaterialCategorySticker category={m.material} className="h-8 w-9" />
                        <div className="min-w-0">
                          <span className="block text-[11px] font-bold text-neutral-700 truncate">
                            {mat(m.material)}
                          </span>
                          <span className="font-data text-caption font-extrabold text-[#15803D]">
                            {f.kg(m.weightKg)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <PrimaryButton className="mt-4 w-full" onClick={() => setOfferFor(item)}>
                {L("কেনার প্রস্তাব দিন", "Make a purchase offer")}
              </PrimaryButton>

              {item.phone && (
                <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between">
                  <span className="text-caption text-neutral-500">{L("কালেক্টরের সাথে সরাসরি যোগাযোগ", "Direct Collector Contact")}</span>
                  <a
                    href={`tel:${item.phone}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 font-data text-caption font-bold text-neutral-800 hover:bg-primary-50 hover:text-primary-700"
                  >
                    <Phone className="h-4 w-4" />
                    {item.phone}
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {notice && <p role="status" className="rounded-xl bg-primary-50 p-4 text-[15px] text-primary-900">{notice}</p>}
      {offerFor && (
        <OfferModal
          item={offerFor}
          onClose={() => setOfferFor(null)}
          onSent={() => {
            setOfferFor(null);
            setNotice(L("প্রস্তাব পাঠানো হয়েছে। কালেক্টর রাজি হলে লেনদেনে দেখাবে।", "Offer sent. It shows in Purchase requests once the collector agrees."));
          }}
        />
      )}
    </div>
  );
}

/** Offer to buy part or all of a collector's listed stock, at your own per-kg rates. */
function OfferModal({ item, onClose, onSent }: { item: CollectorSupplyItem; onClose: () => void; onSent: () => void }) {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const materials = useMaterials();
  const [rows, setRows] = React.useState(() => item.materials.map((m) => ({ material: m.material, max: m.weightKg, weight: "", rate: "" })));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    getDealerDashboard()
      .then((d) => {
        const rates = d.profile?.buyingRates ?? {};
        setRows((rs) => rs.map((r) => ({ ...r, rate: r.rate || String(dealerRate(rates, r.material, materials)) })));
      })
      .catch(() => undefined);
  }, [materials]);

  const items = rows
    .map((r) => ({ material: r.material, weightKg: Number(r.weight), pricePerKg: Number(r.rate) }))
    .filter((i) => i.weightKg > 0 && i.pricePerKg > 0);
  const total = items.reduce((a, i) => a + i.weightKg * i.pricePerKg, 0);
  const tooMuch = rows.some((r) => Number(r.weight) > r.max);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await makeDealerOffer({ collectorId: item.collectorId, items });
      onSent();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${L("প্রস্তাব", "Offer")} · ${item.collectorName}`}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={busy || items.length === 0 || tooMuch} onClick={() => void send()}>
            {busy ? L("পাঠানো হচ্ছে…", "Sending…") : `${L("প্রস্তাব পাঠান", "Send offer")} · ${f.taka(total)}`}
          </PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <p className="text-[14px] text-neutral-600">{L("যে জিনিস কিনতে চান শুধু তার ওজন ও দর লিখুন। কালেক্টর রাজি হলে মাল পৌঁছানোর পর ওজন যাচাই করবেন।", "Fill in only what you want to buy. Once the collector agrees, verify the weight on delivery.")}</p>
      {rows.map((r, i) => (
        <div key={r.material} className="grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 p-3">
          <p className="col-span-2 font-semibold">
            {mat(r.material)} <span className="font-normal text-neutral-600">· {L("আছে", "available")} {f.kg(r.max)}</span>
          </p>
          <Field label={L("কেজি", "kg")}>
            <TextInput type="number" inputMode="decimal" min={0} max={r.max} step="0.1" value={r.weight} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)))} />
          </Field>
          <Field label={L("দর (৳/কেজি)", "Rate (৳/kg)")}>
            <TextInput type="number" inputMode="decimal" min={0} step="0.5" value={r.rate} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)))} />
          </Field>
        </div>
      ))}
      {tooMuch && <p className="text-[14px] text-error-700">{L("কালেক্টরের কাছে যতটা আছে তার বেশি দেওয়া যাবে না।", "You can't offer for more than the collector has.")}</p>}
    </Modal>
  );
}
