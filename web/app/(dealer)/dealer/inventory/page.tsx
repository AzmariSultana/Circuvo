"use client";

import * as React from "react";
import { Warehouse } from "lucide-react";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, Modal, PrimaryButton, SecondaryButton, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { adjustDealerInventory, getDealerInventory, type DealerInventoryItem } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

const LIST_PREVIEW = 8;

/** Stock received from verified purchases; the dealer records outflows (sent to processing, sold on) and where it is stored. */
export default function DealerInventoryPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [items, setItems] = React.useState<DealerInventoryItem[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<DealerInventoryItem | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const load = React.useCallback(() => {
    setError(null);
    getDealerInventory()
      .then((r) => setItems(r.inventory ?? []))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(load, [load]);

  const sorted = [...(items ?? [])].sort((a, b) => b.weightKg - a.weightKg);
  const visible = showAll ? sorted : sorted.slice(0, LIST_PREVIEW);
  const totalKg = sorted.reduce((a, i) => a + i.weightKg, 0);
  const totalCost = sorted.reduce((a, i) => a + i.acquisitionCostBdt, 0);
  const inStock = sorted.filter((i) => i.weightKg > 0).length;

  const kpis = [
    { key: "kg", label: L("মোট মজুদ", "Total stock"), value: f.kg(totalKg), sub: L("এখন গুদামে", "In store now") },
    { key: "cost", label: L("কেনার খরচ", "Cost of stock"), value: f.taka(totalCost), sub: L("কালেক্টরদের যা দিয়েছেন", "What you paid collectors") },
    { key: "types", label: L("মালের ধরন", "Materials"), value: f.num(inStock), sub: L("যেগুলো মজুদে আছে", "Currently in stock") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("মজুদ", "Inventory")}</h1>
          <p className={portalType.pageIntro}>
            {L("যাচাই করা কেনা থেকে মজুদ নিজে থেকেই বাড়ে। বিক্রি বা প্রক্রিয়াকরণে পাঠালে এখানে কমিয়ে দিন।", "Stock grows on its own from verified purchases. Reduce it here when you sell on or send it for processing.")}
          </p>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section
        aria-label={L("মূল হিসাব", "Key numbers")}
        className="grid grid-cols-1 divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {kpis.map((k) => (
          <div key={k.key} className="px-5 py-5 sm:px-6">
            <p className={portalType.statLabel}>{k.label}</p>
            {items === null ? (
              error ? <p className={`${portalType.statValue} text-neutral-300`}>–</p> : <div className="mt-2 h-7 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
            )}
            <p className="mt-0.5 truncate text-caption font-semibold text-[#147D64]">{k.sub}</p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("মাল অনুযায়ী মজুদ", "Stock by material")}</h2>
          <p className={portalType.sectionIntro}>{L("বিক্রি বা প্রক্রিয়াকরণে পাঠালে পরিমাণ হালনাগাদ করুন", "Update the quantity when stock leaves your store")}</p>
        </div>

        {items === null ? (
          error ? <div className="h-4" /> : <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
            <Warehouse className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">
              {L("এখনো কোনো মজুদ নেই। কালেক্টরের মাল ওজন করে কিনলে এখানে দেখাবে।", "No stock yet. It shows here after you weigh and accept a collector's delivery.")}
            </p>
          </div>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-neutral-100">
              {visible.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <MaterialCategorySticker category={i.material} className="h-8 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-semibold text-neutral-900">{mat(i.material)}</p>
                    <p className="truncate text-caption text-neutral-500">
                      {i.storageLocation || L("জায়গা দেওয়া হয়নি", "No location set")} · {L("হালনাগাদ", "Updated")} {f.date(i.updatedAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-body-sm font-bold tabular-nums text-neutral-900">{f.kg(i.weightKg)}</p>
                    <p className="text-caption tabular-nums text-neutral-500">{f.taka(i.acquisitionCostBdt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(i)}
                    className="inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:border-[#147D64] hover:text-[#147D64]"
                  >
                    {L("হালনাগাদ", "Update")}
                  </button>
                </li>
              ))}
            </ul>
            {sorted.length > LIST_PREVIEW ? (
              <div className="flex justify-center border-t border-neutral-100 py-2">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
                >
                  {showAll ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
                </button>
              </div>
            ) : (
              <div className="h-2" />
            )}
          </>
        )}
      </section>

      {editing && (
        <AdjustModal
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function AdjustModal({ item, onClose, onSaved }: { item: DealerInventoryItem; onClose: () => void; onSaved: () => void }) {
  const L = useL();
  const mat = useMaterialLabel();
  const [weight, setWeight] = React.useState(String(item.weightKg));
  const [location, setLocation] = React.useState(item.storageLocation ?? "");
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const kg = Number(weight);
  // An empty box must not count as 0 kg (that would wipe the stock); the server caps it at 1,000,000 kg.
  const weightValid = weight.trim() !== "" && Number.isFinite(kg) && kg >= 0 && kg <= 1_000_000;
  const valid = weightValid && reason.trim().length >= 3;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await adjustDealerInventory(item.material, { weightKg: kg, storageLocation: location.trim() || null, reason: reason.trim() });
      onSaved();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={L(`মজুদ হালনাগাদ · ${mat(item.material)}`, `Update stock · ${mat(item.material)}`)}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={!valid || busy} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Field label={L("এখনকার পরিমাণ (কেজি)", "Current quantity (kg)")}>
        <TextInput type="number" inputMode="decimal" min={0} step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
      </Field>
      <Field label={L("কোথায় রাখা", "Storage location")}>
        <TextInput value={location} maxLength={160} onChange={(e) => setLocation(e.target.value)} placeholder={L("যেমন: গুদাম ২, তেজগাঁও", "e.g. Warehouse 2, Tejgaon")} />
      </Field>
      {!weightValid && weight.trim() !== "" && (
        <p className="text-body-sm text-error-700">{L("পরিমাণ ০ থেকে ১০,০০,০০০ কেজির মধ্যে দিন।", "Enter a quantity between 0 and 1,000,000 kg.")}</p>
      )}
      <Field label={L("কারণ", "Reason")} hint={L("কমপক্ষে ৩ অক্ষর। হিসাবের জন্য রেকর্ড রাখা হয়।", "At least 3 characters. Kept in the audit record.")}>
        <TextInput value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder={L("যেমন: প্রক্রিয়াকরণে পাঠানো হয়েছে", "e.g. Sent to processing")} />
      </Field>
    </Modal>
  );
}
