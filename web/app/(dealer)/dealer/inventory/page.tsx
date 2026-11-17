"use client";

import * as React from "react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Empty, Field, Modal, Panel, PrimaryButton, SecondaryButton, Stat, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { adjustDealerInventory, getDealerInventory, type DealerInventoryItem } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

/** Stock received from verified purchases; the dealer records outflows (sent to processing, sold on) and where it is stored. */
export default function DealerInventoryPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [items, setItems] = React.useState<DealerInventoryItem[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<DealerInventoryItem | null>(null);

  const load = React.useCallback(() => {
    getDealerInventory()
      .then((r) => setItems(r.inventory))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(load, [load]);

  const totalKg = (items ?? []).reduce((a, i) => a + i.weightKg, 0);
  const totalCost = (items ?? []).reduce((a, i) => a + i.acquisitionCostBdt, 0);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6">
      <PageHeader
        title={L("মজুদ", "Inventory")}
        subtitle={L(
          "যাচাই করা কেনা থেকে মজুদ নিজে থেকেই বাড়ে। বিক্রি বা প্রক্রিয়াকরণে পাঠালে এখানে কমিয়ে দিন।",
          "Stock grows automatically from verified purchases. Reduce it here when you sell on or send material for processing.",
        )}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label={L("মোট মজুদ", "Total stock")} value={f.kg(totalKg)} />
        <Stat label={L("কেনার খরচ (মোট)", "Acquisition cost (total)")} value={f.taka(totalCost)} />
        <Stat label={L("জিনিসের ধরন", "Materials")} value={f.num((items ?? []).filter((i) => i.weightKg > 0).length)} />
      </div>
      <Panel title={L("জিনিস অনুযায়ী মজুদ", "Stock by material")}>
        {items === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : items.length === 0 ? (
          <Empty>{L("এখনো কোনো মজুদ নেই। কালেক্টরের মাল যাচাই করে কিনলে এখানে দেখাবে।", "No stock yet. It appears here after you verify a collector's delivery.")}</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="border-b border-neutral-200 text-neutral-600">
                <tr>
                  <th className="py-2 pr-3 font-semibold">{L("জিনিস", "Material")}</th>
                  <th className="py-2 pr-3 text-right font-semibold">{L("পরিমাণ", "Quantity")}</th>
                  <th className="py-2 pr-3 text-right font-semibold">{L("কেনার খরচ", "Acquisition cost")}</th>
                  <th className="py-2 pr-3 font-semibold">{L("কোথায় রাখা", "Storage location")}</th>
                  <th className="py-2 pr-3 font-semibold">{L("শেষ হালনাগাদ", "Last updated")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-b border-neutral-100">
                    <td className="py-3 pr-3 font-semibold text-neutral-900">{mat(i.material)}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{f.kg(i.weightKg)}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{f.taka(i.acquisitionCostBdt)}</td>
                    <td className="py-3 pr-3 text-neutral-700">{i.storageLocation || "-"}</td>
                    <td className="py-3 pr-3 text-neutral-600">{f.date(i.updatedAt)}</td>
                    <td className="py-3 text-right">
                      <SecondaryButton onClick={() => setEditing(i)}>{L("হালনাগাদ", "Update")}</SecondaryButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {editing && <AdjustModal item={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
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
  const valid = Number.isFinite(kg) && kg >= 0 && reason.trim().length >= 3;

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
      title={`${L("মজুদ হালনাগাদ", "Update stock")} · ${mat(item.material)}`}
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
      <Field label={L("কারণ", "Reason")} hint={L("হিসাবের জন্য রেকর্ড রাখা হয়।", "Kept in the audit record.")}>
        <TextInput value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder={L("যেমন: প্রক্রিয়াকরণে পাঠানো হয়েছে", "e.g. Sent to processing")} />
      </Field>
    </Modal>
  );
}
