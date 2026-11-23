"use client";

import { dealerRate, familyOf, useMaterials } from "@/lib/materials";
import { useL } from "@/lib/useL";

import * as React from "react";
import { CheckCircle2, MapPin, PackageSearch, Phone, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { getCollectorSupply, getDealerDashboard, type CollectorSupplyItem, type WasteCategory } from "@/lib/api/dealers";
import { makeDealerOffer } from "@/lib/api/launch";
import { AuthApiError } from "@/lib/api/auth";
import { Modal, PrimaryButton, SecondaryButton, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { cn } from "@/lib/utils";

const LIST_PREVIEW = 8;
const FAMILIES = ["PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC", "ORGANIC", "TEXTILE", "OTHER"];

export default function DealerSupplyPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const tVehicle = useTranslations("collectorProfile.vehicleTypes");
  const locale = useLocale();
  const [offerFor, setOfferFor] = React.useState<CollectorSupplyItem | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [supply, setSupply] = React.useState<CollectorSupplyItem[]>([]);
  const [materialFilter, setMaterialFilter] = React.useState<string>("ALL");
  const [showAll, setShowAll] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    getCollectorSupply()
      .then((res) => setSupply(res.supply ?? []))
      .catch((err: unknown) =>
        setError(errorText(err, L)),
      )
      .finally(() => setIsLoading(false));
  }, [L]);

  const filtered = React.useMemo(() => {
    if (materialFilter === "ALL") return supply;
    return supply.filter((s) => s.materials.some((m) => familyOf(m.material) === materialFilter));
  }, [supply, materialFilter]);

  // Only offer filters for materials someone actually has, with how many collectors hold each.
  const filters = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of supply) {
      for (const fam of new Set(s.materials.map((m) => familyOf(m.material)))) counts.set(fam, (counts.get(fam) ?? 0) + 1);
    }
    return FAMILIES.filter((fam) => counts.has(fam)).map((fam) => ({ key: fam, count: counts.get(fam) ?? 0 }));
  }, [supply]);

  const totalKg = filtered.reduce((sum, s) => sum + s.totalWeightKg, 0);
  const ratingFmt = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const shortArea = (a: string) => a.replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");
  const vehicleLabel = (v: string | null | undefined) => (v ? (tVehicle.has(v) ? tVehicle(v) : v) : "");

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("কালেক্টরদের কাছে থাকা মাল", "Available scrap")}</h1>
          <p className={portalType.pageIntro}>
            {L("যাচাইকৃত কালেক্টরদের কাছে এখন যে বাছাই করা মাল আছে। পছন্দের মালে কেনার প্রস্তাব দিন।", "Sorted stock verified collectors hold right now. Make an offer on what you want to buy.")}
          </p>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {notice && <p role="status" className="rounded-2xl bg-[#EAF7F0] px-4 py-3 text-body-sm font-semibold text-[#147D64]">{notice}</p>}

      {supply.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={L("মাল অনুযায়ী দেখুন", "Filter by material")}>
          {[{ key: "ALL", count: supply.length }, ...filters].map(({ key, count }) => {
            const active = materialFilter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMaterialFilter(key);
                  setShowAll(false);
                }}
                className={cn(
                  "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-colors",
                  active ? "bg-[#147D64] text-white" : "border border-[#DFECE5] bg-white text-neutral-700 hover:bg-[#F4FBF7]",
                )}
              >
                {key === "ALL" ? L("সব", "All") : mat(key)}
                <span className={cn("text-caption tabular-nums", active ? "text-white/80" : "text-neutral-400")}>{f.num(count)}</span>
              </button>
            );
          })}
        </div>
      )}

      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="flex items-end justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 className={portalType.sectionTitle}>{L("কালেক্টর", "Collectors")}</h2>
            <p className={portalType.sectionIntro}>
              {L(`${f.num(filtered.length)} জন · মোট ${f.kg(totalKg)}`, `${f.num(filtered.length)} ${filtered.length === 1 ? "collector" : "collectors"} · ${f.kg(totalKg)} in total`)}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
            <PackageSearch className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">
              {L("এখন কোনো মাল নেই। কালেক্টররা পিকআপ শেষ করলে তাদের বাছাই করা মাল এখানে নিজে থেকেই দেখাবে।", "Nothing listed right now. When collectors finish pickups, their sorted stock shows here on its own.")}
            </p>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100">
            {(showAll ? filtered : filtered.slice(0, LIST_PREVIEW)).map((item) => (
              <li key={item.collectorId} className="flex flex-col gap-3 px-5 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">{item.collectorName}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-caption font-semibold",
                        item.isAvailable ? "bg-[#EAF7F0] text-[#147D64]" : "bg-neutral-100 text-neutral-500",
                      )}
                    >
                      {item.isAvailable ? L("অনলাইন", "Online") : L("অফলাইন", "Offline")}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-neutral-500">
                    {item.serviceArea && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {shortArea(item.serviceArea)}
                      </span>
                    )}
                    {item.vehicleType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{vehicleLabel(item.vehicleType)}</span>
                      </>
                    )}
                    {item.averageRating !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                          {ratingFmt.format(item.averageRating)}
                        </span>
                      </>
                    )}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                    {item.materials.map((m) => (
                      <span key={m.material} className="inline-flex items-center gap-1 rounded-full bg-[#F4FBF7] py-0.5 pl-1.5 pr-2.5 text-caption text-neutral-600">
                        <MaterialCategorySticker category={m.material} className="h-4 w-5 shrink-0" />
                        {mat(m.material)}
                        <span className="font-semibold tabular-nums text-neutral-800">{f.kg(m.weightKg)}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 lg:justify-end">
                  <div className="lg:text-right">
                    <p className="text-caption text-neutral-500">{L("মোট", "Total")}</p>
                    <p className="text-body-sm font-bold tabular-nums text-neutral-900">{f.kg(item.totalWeightKg)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        title={item.phone}
                        aria-label={L(`${item.collectorName}-কে কল করুন`, `Call ${item.collectorName}`)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition-colors hover:border-[#147D64] hover:text-[#147D64]"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    {item.hasPendingOffer ? (
                      <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#EAF7F0] px-4 text-body-sm font-semibold text-[#147D64]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {L("প্রস্তাব পাঠানো হয়েছে", "Offer sent")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOfferFor(item)}
                        className="inline-flex min-h-[36px] items-center rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
                      >
                        {L("প্রস্তাব দিন", "Make offer")}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!isLoading && filtered.length > LIST_PREVIEW ? (
          <div className="flex justify-center border-t border-neutral-100 py-2">
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
            >
              {showAll ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
            </button>
          </div>
        ) : null}
      </section>

      {offerFor && (
        <OfferModal
          item={offerFor}
          onClose={() => setOfferFor(null)}
          onSent={() => {
            const sentTo = offerFor.collectorId;
            setSupply((rows) => rows.map((r) => (r.collectorId === sentTo ? { ...r, hasPendingOffer: true } : r)));
            setOfferFor(null);
            setNotice(L("প্রস্তাব পাঠানো হয়েছে। এটি কেনার অনুরোধে আছে; কালেক্টর রাজি হলে ওজন করতে পারবেন।", "Offer sent. It's in Purchase requests; you can weigh it once the collector agrees."));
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
  // A weight with no usable rate would be silently dropped from the offer; the server caps rates at ৳5000/kg.
  const badRate = rows.some((r) => Number(r.weight) > 0 && !(Number(r.rate) > 0 && Number(r.rate) <= 5000));
  const badWeight = rows.some((r) => r.weight.trim() !== "" && !(Number(r.weight) >= 0));

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await makeDealerOffer({ collectorId: item.collectorId, items });
      onSent();
    } catch (e) {
      // Sent earlier (another tab or a double tap): show it as sent instead of an error.
      if (e instanceof AuthApiError && e.code === "OFFER_ALREADY_EXISTS") return onSent();
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const cell =
    "h-10 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-right text-body-sm tabular-nums text-neutral-900 outline-none transition-colors focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15";

  return (
    <Modal
      title={L(`${item.collectorName}-কে প্রস্তাব`, `Offer to ${item.collectorName}`)}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={busy || items.length === 0 || tooMuch || badRate || badWeight} onClick={() => void send()}>
            {busy ? L("পাঠানো হচ্ছে…", "Sending…") : L("প্রস্তাব পাঠান", "Send offer")}
          </PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <p className="text-body-sm text-neutral-600">
        {L("যা কিনতে চান শুধু তার ওজন লিখুন। কালেক্টর রাজি হলে মাল পৌঁছানোর পর ওজন মিলিয়ে নেবেন।", "Enter the weight only for what you want. Once the collector agrees, you check the weight on delivery.")}
      </p>

      <div className="overflow-hidden rounded-xl border border-neutral-200">
        <div className="grid grid-cols-[minmax(0,1fr)_68px_60px_64px] items-center gap-2 bg-neutral-50 sm:grid-cols-[minmax(0,1fr)_88px_80px_76px] px-3 py-2 text-caption font-semibold text-neutral-500">
          <span>{L("মাল", "Material")}</span>
          <span className="text-right">{L("কেজি", "kg")}</span>
          <span className="text-right">{L("৳/কেজি", "৳/kg")}</span>
          <span className="text-right">{L("দাম", "Amount")}</span>
        </div>
        <ul className="divide-y divide-neutral-100">
          {rows.map((r, i) => {
            const over = Number(r.weight) > r.max;
            const sub = Number(r.weight) > 0 && Number(r.rate) > 0 ? Number(r.weight) * Number(r.rate) : 0;
            return (
              <li key={r.material} className="grid grid-cols-[minmax(0,1fr)_68px_60px_64px] items-center gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_88px_80px_76px]">
                <div className="flex min-w-0 items-center gap-2">
                  <MaterialCategorySticker category={r.material} className="hidden h-6 w-7 shrink-0 sm:block" />
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-semibold text-neutral-900">{mat(r.material)}</p>
                    <button
                      type="button"
                      onClick={() => setRow(i, { weight: String(r.max) })}
                      className="text-caption text-neutral-500 hover:text-[#147D64]"
                      title={L("সবটা নিন", "Take all")}
                    >
                      {L("আছে", "Has")} {f.kg(r.max)} · <span className="font-semibold text-[#147D64]">{L("সব", "All")}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={r.max}
                  step="0.1"
                  placeholder="0"
                  aria-label={L(`${mat(r.material)}: কেজি`, `${mat(r.material)}: kg`)}
                  value={r.weight}
                  onChange={(e) => setRow(i, { weight: e.target.value })}
                  className={cn(cell, over && "border-error-500 focus:border-error-500 focus:ring-error-500/15")}
                />
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.5"
                  aria-label={L(`${mat(r.material)}: কেজি প্রতি দর`, `${mat(r.material)}: rate per kg`)}
                  value={r.rate}
                  onChange={(e) => setRow(i, { rate: e.target.value })}
                  className={cell}
                />
                <span className={cn("text-right text-body-sm tabular-nums", sub > 0 ? "font-semibold text-neutral-900" : "text-neutral-400")}>
                  {f.taka(sub)}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-neutral-200 bg-[#F4FBF7] px-3 py-2.5">
          <span className="text-body-sm font-semibold text-neutral-700">{L("মোট", "Total")}</span>
          <span className="text-body font-bold tabular-nums text-[#147D64]">{f.taka(total)}</span>
        </div>
      </div>

      {tooMuch && (
        <p className="text-body-sm text-error-700">{L("কালেক্টরের কাছে যতটা আছে তার বেশি দেওয়া যাবে না।", "You can't offer for more than the collector has.")}</p>
      )}
      {badWeight && <p className="text-body-sm text-error-700">{L("ওজন শূন্য বা তার বেশি হতে হবে।", "Weight must be zero or more.")}</p>}
      {badRate && (
        <p className="text-body-sm text-error-700">
          {L("যে মালের ওজন দিয়েছেন তার কেজি প্রতি দর ১ থেকে ৫০০০ টাকার মধ্যে দিন।", "Give a rate between ৳1 and ৳5,000 per kg for each material you entered a weight for.")}
        </p>
      )}
    </Modal>
  );
}
