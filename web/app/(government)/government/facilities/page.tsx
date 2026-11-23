"use client";

import * as React from "react";
import { Plus, Warehouse } from "lucide-react";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, Modal, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { createGovFacility, getGovFacilities, updateGovFacility, type FacilityType, type GovFacility, type GovFacilityInput } from "@/lib/api/launch";
import type { WasteCategory } from "@/lib/api/dealers";
import { useL } from "@/lib/useL";

const LIST_PREVIEW = 10;
const CATEGORIES: WasteCategory[] = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"];

/** Authorised Pathway B receiving points in this city corporation. Handovers can only be routed to active ones. */
export default function GovernmentFacilitiesPage() {
  const L = useL();
  const mat = useMaterialLabel();
  const f = useFormat();
  const [rows, setRows] = React.useState<GovFacility[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<GovFacility | "new" | null>(null);
  const [showAll, setShowAll] = React.useState(false);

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
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{L("অনুমোদিত কেন্দ্র", "Facilities")}</h1>
            <p className={portalType.pageIntro}>{L("যেসব কেন্দ্রে কালেক্টররা মাল হস্তান্তর করতে পারেন। শুধু লিখিত চুক্তি থাকলে যোগ করুন।", "Where collectors may hand over material. Add a facility only when a written agreement exists.")}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {L("নতুন কেন্দ্র", "Add facility")}
          </button>
        </div>
      </section>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("কেন্দ্রের তালিকা", "All facilities")}</h2>
          <p className={portalType.sectionIntro}>
            {rows === null
              ? error
                ? L("তালিকা আনা যায়নি", "Could not load the list")
                : L("আনা হচ্ছে…", "Loading…")
              : L(
                  `${f.num(rows.length)}টি কেন্দ্র · ${f.num(rows.filter((r) => r.isActive).length)}টি চালু`,
                  `${f.num(rows.length)} ${rows.length === 1 ? "facility" : "facilities"} · ${f.num(rows.filter((r) => r.isActive).length)} active`,
                )}
          </p>
        </div>
        {rows === null && error ? (
          <div className="px-5 py-5 sm:px-6">
            <button
              type="button"
              onClick={() => {
                setError(null);
                load();
              }}
              className="inline-flex min-h-[40px] items-center rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              {L("আবার চেষ্টা করুন", "Try again")}
            </button>
          </div>
        ) : rows === null ? (
          <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
            <Warehouse className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">{L("এখনো কোনো অনুমোদিত কেন্দ্র নেই। চুক্তি হলে \"নতুন কেন্দ্র\" দিয়ে যোগ করুন।", "No facilities yet. Use “Add facility” once an agreement is in place.")}</p>
          </div>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
              {(showAll ? rows : rows.slice(0, LIST_PREVIEW)).map((r) => (
                <li key={r.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm font-semibold text-neutral-900">{r.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-caption font-semibold ${r.isActive ? "bg-[#EAF7F0] text-[#147D64]" : "bg-neutral-100 text-neutral-500"}`}>{r.isActive ? L("চালু", "Active") : L("বন্ধ", "Inactive")}</span>
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-medium text-neutral-600">{typeLabel(r.facilityType)}</span>
                    </p>
                    <p className="mt-0.5 text-caption text-neutral-500">
                      {[r.address, r.ward ? `${L("ওয়ার্ড", "Ward")} ${r.ward}` : null].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-caption text-neutral-500">
                      {[
                        r.acceptedCategories.map(mat).join(", ") || L("সব মাল", "All materials"),
                        r.agreementReference ? `${L("চুক্তি", "Agreement")} ${r.agreementReference}` : L("চুক্তির তথ্য নেই", "No agreement on file"),
                        r._count ? L(`${f.num(r._count.handovers)}টি হস্তান্তর`, `${f.num(r._count.handovers)} ${r._count.handovers === 1 ? "handover" : "handovers"}`) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="inline-flex min-h-[36px] shrink-0 items-center self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:border-[#147D64] hover:text-[#147D64] sm:self-auto"
                  >
                    {L("সম্পাদনা", "Edit")}
                  </button>
                </li>
              ))}
            </ul>
            {rows.length > LIST_PREVIEW ? (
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
  const docUrl = v.agreementDocumentUrl?.trim() ?? "";
  const docOk = !docUrl || /^https:\/\/[^\s/]+\.[^\s]+$/.test(docUrl);
  const valid = v.name.trim().length >= 2 && v.address.trim().length >= 3 && docOk;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const body = {
      ...v,
      name: v.name.trim(),
      address: v.address.trim(),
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
        <legend className="mb-1 text-body-sm font-semibold text-neutral-800">{L("যে মাল নেয় (কিছু না বাছলে সব)", "Accepted materials (none = all)")}</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = v.acceptedCategories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => set("acceptedCategories", on ? v.acceptedCategories.filter((x) => x !== c) : [...v.acceptedCategories, c])}
                className={`min-h-[40px] rounded-lg border px-3 text-body-sm font-semibold ${on ? "border-primary-600 bg-primary-50 text-primary-800" : "border-neutral-300 bg-white text-neutral-700"}`}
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
      <label className="flex min-h-[44px] items-center gap-3 text-body-sm">
        <input type="checkbox" className="h-5 w-5 accent-primary-700" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} />
        {L("চালু (হস্তান্তর পাঠানো যাবে)", "Active (handovers can be routed here)")}
      </label>
    </Modal>
  );
}
