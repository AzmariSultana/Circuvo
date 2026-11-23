"use client";

import * as React from "react";
import { Handshake, Plus } from "lucide-react";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, Modal, PrimaryButton, SecondaryButton, Select, TextArea, TextInput, errorText, useFormat } from "@/components/staff/StaffUI";
import { createGovPartner, getGovPartners, updateGovPartner, type GovPartner, type GovPartnerInput, type PartnerType } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

const LIST_PREVIEW = 10;

/** Institutional partners (NGOs, contractors, recyclers, agencies) with their agreements and linked programmes. */
export default function GovernmentPartnersPage() {
  const L = useL();
  const f = useFormat();
  const [rows, setRows] = React.useState<GovPartner[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<GovPartner | "new" | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const typeLabel = (t: PartnerType) =>
    ({
      NGO: L("এনজিও", "NGO"),
      RECYCLER: L("রিসাইক্লার", "Recycler"),
      CONTRACTOR: L("ঠিকাদার", "Contractor"),
      AGENCY: L("সরকারি সংস্থা", "Government agency"),
      CORPORATE: L("প্রতিষ্ঠান", "Company"),
      COMMUNITY: L("কমিউনিটি সংগঠন", "Community group"),
    })[t];
  const statusLabel = (s: GovPartner["status"]) => ({ PENDING: L("অপেক্ষমাণ", "Pending"), ACTIVE: L("সক্রিয়", "Active"), ENDED: L("শেষ", "Ended") })[s];

  const load = React.useCallback(() => {
    getGovPartners()
      .then((r) => setRows(r.partners))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(load, [load]);

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{L("অংশীদার", "Partners")}</h1>
            <p className={portalType.pageIntro}>{L("অনুমোদিত অংশীদার, তাদের চুক্তি ও যুক্ত সংগ্রহ কার্যক্রম।", "Approved partners, their agreements and the collection programs they run.")}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {L("নতুন অংশীদার", "Add partner")}
          </button>
        </div>
      </section>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("অংশীদারের তালিকা", "All partners")}</h2>
          <p className={portalType.sectionIntro}>
            {rows === null
              ? error
                ? L("তালিকা আনা যায়নি", "Could not load the list")
                : L("আনা হচ্ছে…", "Loading…")
              : L(
                  `${f.num(rows.length)} জন অংশীদার · ${f.num(rows.filter((p) => p.status === "ACTIVE").length)} জন সক্রিয়`,
                  `${f.num(rows.length)} ${rows.length === 1 ? "partner" : "partners"} · ${f.num(rows.filter((p) => p.status === "ACTIVE").length)} active`,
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
            <Handshake className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">{L("এখনো কোনো অংশীদার নেই। চুক্তি হলে \"নতুন অংশীদার\" দিয়ে যোগ করুন।", "No partners yet. Use “Add partner” once an agreement is in place.")}</p>
          </div>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
              {(showAll ? rows : rows.slice(0, LIST_PREVIEW)).map((p) => (
                <li key={p.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm font-semibold text-neutral-900">{p.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-caption font-semibold ${p.status === "ACTIVE" ? "bg-[#EAF7F0] text-[#147D64]" : p.status === "PENDING" ? "bg-warning-50 text-warning-700" : "bg-neutral-100 text-neutral-500"}`}>{statusLabel(p.status)}</span>
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-medium text-neutral-600">{typeLabel(p.partnerType)}</span>
                      {!p.cityCorporation && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-medium text-neutral-600">{L("জাতীয়", "National")}</span>}
                    </p>
                    <p className="mt-0.5 text-caption text-neutral-500">{[p.contactName, p.contactPhone, p.contactEmail].filter(Boolean).join(" · ") || L("যোগাযোগের তথ্য নেই", "No contact on file")}</p>
                    <p className="text-caption text-neutral-500">
                      {[
                        p.agreementReference ? `${L("চুক্তি", "Agreement")} ${p.agreementReference}` : L("চুক্তির তথ্য নেই", "No agreement on file"),
                        p.programs?.length ? `${L("কার্যক্রম", "Programs")}: ${p.programs.map((x) => x.title).join(", ")}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {p.cityCorporation && (
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="inline-flex min-h-[36px] shrink-0 items-center self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:border-[#147D64] hover:text-[#147D64] sm:self-auto"
                    >
                      {L("সম্পাদনা", "Edit")}
                    </button>
                  )}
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
        <PartnerForm
          initial={editing === "new" ? null : editing}
          typeLabel={typeLabel}
          statusLabel={statusLabel}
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

function PartnerForm({
  initial,
  typeLabel,
  statusLabel,
  onClose,
  onSaved,
}: {
  initial: GovPartner | null;
  typeLabel: (t: PartnerType) => string;
  statusLabel: (s: GovPartner["status"]) => string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const L = useL();
  const [v, setV] = React.useState<GovPartnerInput>({
    name: initial?.name ?? "",
    partnerType: initial?.partnerType ?? "NGO",
    contactName: initial?.contactName ?? "",
    contactEmail: initial?.contactEmail ?? "",
    contactPhone: initial?.contactPhone ?? "",
    agreementReference: initial?.agreementReference ?? "",
    agreementDocumentUrl: initial?.agreementDocumentUrl ?? "",
    status: initial?.status ?? "ACTIVE",
    notes: initial?.notes ?? "",
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const set = <K extends keyof GovPartnerInput>(k: K, val: GovPartnerInput[K]) => setV((x) => ({ ...x, [k]: val }));
  // Same checks the server makes, so Save stays off instead of failing with a generic error.
  const docUrl = v.agreementDocumentUrl?.trim() ?? "";
  const email = v.contactEmail?.trim() ?? "";
  const docOk = !docUrl || /^https:\/\/[^\s/]+\.[^\s]+$/.test(docUrl);
  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const valid = v.name.trim().length >= 2 && docOk && emailOk;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const blank = (s: string | null) => (s?.trim() ? s.trim() : null);
    const body = {
      ...v,
      name: v.name.trim(),
      contactName: blank(v.contactName),
      contactEmail: blank(v.contactEmail),
      contactPhone: blank(v.contactPhone),
      agreementReference: blank(v.agreementReference),
      agreementDocumentUrl: blank(v.agreementDocumentUrl),
      notes: blank(v.notes),
    };
    try {
      await (initial ? updateGovPartner(initial.id, body) : createGovPartner(body));
      onSaved();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={initial ? L("অংশীদার সম্পাদনা", "Edit partner") : L("নতুন অংশীদার", "New partner")}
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={L("ধরন", "Type")}>
          <Select value={v.partnerType} onChange={(e) => set("partnerType", e.target.value as PartnerType)}>
            {(["NGO", "RECYCLER", "CONTRACTOR", "AGENCY", "CORPORATE", "COMMUNITY"] as const).map((t) => (
              <option key={t} value={t}>{typeLabel(t)}</option>
            ))}
          </Select>
        </Field>
        <Field label={L("অবস্থা", "Status")}>
          <Select value={v.status} onChange={(e) => set("status", e.target.value as GovPartner["status"])}>
            {(["PENDING", "ACTIVE", "ENDED"] as const).map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label={L("যোগাযোগের ব্যক্তি", "Contact person")}>
          <TextInput value={v.contactName ?? ""} maxLength={120} onChange={(e) => set("contactName", e.target.value)} />
        </Field>
        <Field label={L("ফোন", "Phone")}>
          <TextInput type="tel" value={v.contactPhone ?? ""} maxLength={30} onChange={(e) => set("contactPhone", e.target.value)} />
        </Field>
        <Field label={L("ইমেইল", "Email")}>
          <TextInput type="email" value={v.contactEmail ?? ""} maxLength={200} onChange={(e) => set("contactEmail", e.target.value)} />
        </Field>
      </div>
      <Field label={L("চুক্তির নম্বর / রেফারেন্স", "Agreement reference")}>
        <TextInput value={v.agreementReference ?? ""} maxLength={160} onChange={(e) => set("agreementReference", e.target.value)} />
      </Field>
      <Field label={L("চুক্তির নথির লিংক (https)", "Agreement document link (https)")}>
        <TextInput type="url" value={v.agreementDocumentUrl ?? ""} maxLength={500} onChange={(e) => set("agreementDocumentUrl", e.target.value)} placeholder="https://" />
      </Field>
      <Field label={L("নোট", "Notes")}>
        <TextArea value={v.notes ?? ""} maxLength={1000} onChange={(e) => set("notes", e.target.value)} />
      </Field>
    </Modal>
  );
}
