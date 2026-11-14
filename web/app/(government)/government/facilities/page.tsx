"use client";

import * as React from "react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Empty, Field, Modal, Panel, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useMaterialLabel } from "@/components/staff/StaffUI";
import { createGovFacility, getGovFacilities, updateGovFacility, type FacilityType, type GovFacility, type GovFacilityInput } from "@/lib/api/launch";
import type { WasteCategory } from "@/lib/api/dealers";
import { useL } from "@/lib/useL";

const CATEGORIES: WasteCategory[] = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"];

/** Authorised Pathway B receiving points in this city corporation. Handovers can only be routed to active ones. */
export default function GovernmentFacilitiesPage() {
  const L = useL();
  const mat = useMaterialLabel();
  const [rows, setRows] = React.useState<GovFacility[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<GovFacility | "new" | null>(null);

  const typeLabel = (t: FacilityType) =>
    ({
      COLLECTION_POINT: L("সংগ্রহকেন্দ্র", "Collection point"),
      TRANSFER_STATION: L("সেকেন্ডারি ট্রান্সফার স্টেশন", "Transfer station (STS)"),
      CONTRACTOR_YARD: L("চুক্তিভিত্তিক ঠিকাদারের ইয়ার্ড", "Contractor yard"),
      PROCESSOR: L("অনুমোদিত প্রক্রিয়াকারী", "Approved processor"),
    })[t];

  const load = React.useCallback(() => {
    getGovFacilities()
      .then((r) => setRows(r.facilities))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(load, [load]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={L("অনুমোদিত কেন্দ্র", "Authorized facilities")}
        subtitle={L(
          "যেসব কেন্দ্রে কালেক্টররা মাল হস্তান্তর করতে পারেন। শুধু লিখিত চুক্তি থাকলে যোগ করুন।",
          "Where collectors may hand over material. Add a facility only when a documented agreement exists.",
        )}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Panel title={L("কেন্দ্রের তালিকা", "Facilities")} action={<PrimaryButton onClick={() => setEditing("new")}>{L("নতুন কেন্দ্র", "Add facility")}</PrimaryButton>}>
        {rows === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : rows.length === 0 ? (
          <Empty>{L("এখনো কোনো অনুমোদিত কেন্দ্র নেই।", "No authorised facilities yet.")}</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {r.name}
                    <Badge tone={r.isActive ? "green" : "neutral"}>{r.isActive ? L("চালু", "Active") : L("বন্ধ", "Inactive")}</Badge>
                    <Badge tone="blue">{typeLabel(r.facilityType)}</Badge>
                  </p>
                  <p className="text-[14px] text-neutral-600">
                    {r.address}
                    {r.ward ? ` · ${L("ওয়ার্ড", "Ward")} ${r.ward}` : ""}
                  </p>
                  <p className="text-[13px] text-neutral-600">
                    {r.acceptedCategories.map(mat).join(", ") || L("সব জিনিস", "All materials")}
                    {r.agreementReference ? ` · ${L("চুক্তি", "Agreement")}: ${r.agreementReference}` : ` · ${L("চুক্তির তথ্য নেই", "No agreement on file")}`}
                    {r._count ? ` · ${L(`${r._count.handovers}টি হস্তান্তর`, `${r._count.handovers} handovers`)}` : ""}
                  </p>
                </div>
                <SecondaryButton onClick={() => setEditing(r)}>{L("সম্পাদনা", "Edit")}</SecondaryButton>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {editing && (
        <FacilityForm
          initial={editing === "new" ? null : editing}
          typeLabel={typeLabel}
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

function FacilityForm({ initial, typeLabel, onClose, onSaved }: { initial: GovFacility | null; typeLabel: (t: FacilityType) => string; onClose: () => void; onSaved: () => void }) {
  const L = useL();
  const mat = useMaterialLabel();
  const [v, setV] = React.useState<GovFacilityInput>({
    name: initial?.name ?? "",
    facilityType: initial?.facilityType ?? "COLLECTION_POINT",
    ward: initial?.ward ?? "",
    address: initial?.address ?? "",
    acceptedCategories: initial?.acceptedCategories ?? [],
    contactName: initial?.contactName ?? "",
    contactPhone: initial?.contactPhone ?? "",
    agreementReference: initial?.agreementReference ?? "",
    agreementDocumentUrl: initial?.agreementDocumentUrl ?? "",
    isActive: initial?.isActive ?? true,
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const set = <K extends keyof GovFacilityInput>(k: K, val: GovFacilityInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const docOk = !v.agreementDocumentUrl || v.agreementDocumentUrl.startsWith("https://");
  const valid = v.name.trim().length >= 2 && v.address.trim().length >= 3 && docOk;

  const save = async () => {
    setBusy(true);
    setError(null);
    const body = {
      ...v,
      ward: v.ward?.trim() || null,
      contactName: v.contactName?.trim() || null,
      contactPhone: v.contactPhone?.trim() || null,
      agreementReference: v.agreementReference?.trim() || null,
      agreementDocumentUrl: v.agreementDocumentUrl?.trim() || null,
    };
    try {
      await (initial ? updateGovFacility(initial.id, body) : createGovFacility(body));
      onSaved();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={initial ? L("কেন্দ্র সম্পাদনা", "Edit facility") : L("নতুন কেন্দ্র", "New facility")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={!valid || busy} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Field label={L("নাম", "Name")}>
        <TextInput value={v.name} maxLength={160} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field label={L("ধরন", "Type")}>
        <Select value={v.facilityType} onChange={(e) => set("facilityType", e.target.value as FacilityType)}>
          {(["COLLECTION_POINT", "TRANSFER_STATION", "CONTRACTOR_YARD", "PROCESSOR"] as const).map((t) => (
            <option key={t} value={t}>{typeLabel(t)}</option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label={L("ওয়ার্ড", "Ward")}>
          <TextInput value={v.ward ?? ""} maxLength={60} onChange={(e) => set("ward", e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label={L("ঠিকানা", "Address")}>
            <TextInput value={v.address} maxLength={300} onChange={(e) => set("address", e.target.value)} />
          </Field>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[14px] font-semibold text-neutral-800">{L("যে মাল নেয় (কিছু না বাছলে সব)", "Accepted materials (none = all)")}</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = v.acceptedCategories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => set("acceptedCategories", on ? v.acceptedCategories.filter((x) => x !== c) : [...v.acceptedCategories, c])}
                className={`min-h-[40px] rounded-lg border px-3 text-[14px] font-semibold ${on ? "border-primary-600 bg-primary-50 text-primary-800" : "border-neutral-300 bg-white text-neutral-700"}`}
              >
                {mat(c)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={L("যোগাযোগের ব্যক্তি", "Contact person")}>
          <TextInput value={v.contactName ?? ""} maxLength={120} onChange={(e) => set("contactName", e.target.value)} />
        </Field>
        <Field label={L("ফোন", "Phone")}>
          <TextInput type="tel" value={v.contactPhone ?? ""} maxLength={30} onChange={(e) => set("contactPhone", e.target.value)} />
        </Field>
      </div>
      <Field label={L("চুক্তির নম্বর / রেফারেন্স", "Agreement reference")}>
        <TextInput value={v.agreementReference ?? ""} maxLength={160} onChange={(e) => set("agreementReference", e.target.value)} />
      </Field>
      <Field label={L("চুক্তির নথির লিংক (https)", "Agreement document link (https)")}>
        <TextInput type="url" value={v.agreementDocumentUrl ?? ""} maxLength={500} onChange={(e) => set("agreementDocumentUrl", e.target.value)} placeholder="https://" />
      </Field>
      <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
        <input type="checkbox" className="h-5 w-5 accent-primary-700" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} />
        {L("চালু (হস্তান্তর পাঠানো যাবে)", "Active (handovers can be routed here)")}
      </label>
    </Modal>
  );
}
