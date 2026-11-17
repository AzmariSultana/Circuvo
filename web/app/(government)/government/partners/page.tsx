"use client";

import * as React from "react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Empty, Field, Modal, Panel, PrimaryButton, SecondaryButton, Select, TextArea, TextInput, errorText } from "@/components/staff/StaffUI";
import { createGovPartner, getGovPartners, updateGovPartner, type GovPartner, type GovPartnerInput, type PartnerType } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

/** Institutional partners (NGOs, contractors, recyclers, agencies) with their agreements and linked programmes. */
export default function GovernmentPartnersPage() {
  const L = useL();
  const [rows, setRows] = React.useState<GovPartner[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<GovPartner | "new" | null>(null);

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
    <div className="flex flex-col gap-5">
      <PageHeader
        title={L("অংশীদার", "Partners")}
        subtitle={L("অনুমোদিত অংশীদার, তাদের চুক্তি ও যুক্ত সংগ্রহ কার্যক্রম।", "Approved institutional partners, their agreements and linked collection programmes.")}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Panel title={L("অংশীদারের তালিকা", "Partner list")} action={<PrimaryButton onClick={() => setEditing("new")}>{L("নতুন অংশীদার", "Add partner")}</PrimaryButton>}>
        {rows === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : rows.length === 0 ? (
          <Empty>{L("এখনো কোনো অংশীদার নেই।", "No partners yet.")}</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {p.name}
                    <Badge tone={p.status === "ACTIVE" ? "green" : p.status === "PENDING" ? "amber" : "neutral"}>{statusLabel(p.status)}</Badge>
                    <Badge tone="blue">{typeLabel(p.partnerType)}</Badge>
                    {!p.cityCorporation && <Badge>{L("জাতীয়", "National")}</Badge>}
                  </p>
                  <p className="text-[14px] text-neutral-600">
                    {[p.contactName, p.contactPhone, p.contactEmail].filter(Boolean).join(" · ") || "-"}
                  </p>
                  <p className="text-[13px] text-neutral-600">
                    {p.agreementReference ? `${L("চুক্তি", "Agreement")}: ${p.agreementReference}` : L("চুক্তির তথ্য নেই", "No agreement on file")}
                    {p.programs?.length ? ` · ${L("কার্যক্রম", "Programmes")}: ${p.programs.map((x) => x.title).join(", ")}` : ""}
                  </p>
                </div>
                {p.cityCorporation && <SecondaryButton onClick={() => setEditing(p)}>{L("সম্পাদনা", "Edit")}</SecondaryButton>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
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
  const valid = v.name.trim().length >= 2 && (!v.agreementDocumentUrl || v.agreementDocumentUrl.startsWith("https://"));

  const save = async () => {
    setBusy(true);
    setError(null);
    const blank = (s: string | null) => (s?.trim() ? s.trim() : null);
    const body = {
      ...v,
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
