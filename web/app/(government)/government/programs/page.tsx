"use client";

import { Field, Modal, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { getGovPartners, getGovProgram, updateGovProgram, type GovPartner, type GovProgramDetail } from "@/lib/api/launch";
import type { WasteCategory } from "@/lib/api/dealers";
import { useL } from "@/lib/useL";

import * as React from "react";
import { Building2, CheckCircle2, ClipboardCheck, MapPin, Plus, ShieldCheck } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import {
  createGovernmentProgram,
  getGovernmentFacilities,
  getGovernmentPrograms,
  type AuthorizedFacilityItem,
  type GovernmentProgramItem,
} from "@/lib/api/government";
import { cn } from "@/lib/utils";

export default function GovernmentProgramsPage() {
  const L = useL();
  const [programs, setPrograms] = React.useState<GovernmentProgramItem[]>([]);
  const [facilities, setFacilities] = React.useState<AuthorizedFacilityItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [agency, setAgency] = React.useState(L("ঢাকা উত্তর সিটি কর্পোরেশন (DNCC)", "Dhaka North City Corporation (DNCC)"));
  const [targetArea, setTargetArea] = React.useState("");
  const [targetWeightKg, setTargetWeightKg] = React.useState(500);
  const [description, setDescription] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [partnerIds, setPartnerIds] = React.useState<string[]>([]);
  const [partners, setPartners] = React.useState<GovPartner[]>([]);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const mat = useMaterialLabel();
  const f = useFormat();
  React.useEffect(() => {
    getGovPartners().then((r) => setPartners(r.partners.filter((p) => p.status === "ACTIVE"))).catch(() => undefined);
  }, []);

  const loadAll = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [progRes, facRes] = await Promise.all([
        getGovernmentPrograms(),
        getGovernmentFacilities(),
      ]);
      setPrograms(progRes.programs ?? []);
      setFacilities(facRes.facilities ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("সংগ্রহ কার্যক্রম আনা যায়নি।", "Failed to load municipal programs."));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await createGovernmentProgram({
        title,
        agency,
        targetArea,
        targetWeightKg: Number(targetWeightKg),
        description: description.trim() || undefined,
        categories,
        partnerIds,
      });
      setCategories([]);
      setPartnerIds([]);
      setTitle("");
      setTargetArea("");
      setDescription("");
      setShowCreateForm(false);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : L("সংগ্রহ কার্যক্রম তৈরি করা যায়নি।", "Could not create collection program."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden flex flex-col gap-4 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-primary-700 border border-[#C6E7D7] shadow-sm mb-3">
            {L("কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ · তদারকি", "Solid Waste Management Rules 2021 · Municipal Oversight")}
          </span>
          <h1 className="font-heading text-h1 font-bold text-neutral-900">
            {L("অনুমোদিত সংগ্রহ কার্যক্রম ও কেন্দ্র", "Authorized collection programmes & facilities")}
          </h1>
          <p className="mt-1 text-body-sm text-neutral-600 max-w-2xl">
            {L("ওয়ার্ডভিত্তিক উৎসে বাছাই কার্যক্রম ও অনুমোদিত রিসাইক্লিং প্রতিষ্ঠান তদারকি করুন।", "Monitor ward-level source-segregation campaigns and authorized downstream recycling facilities.")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white shadow-sm hover:bg-primary-800"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreateForm ? L("বাতিল", "Cancel") : L("নতুন কার্যক্রম শুরু করুন", "Launch New Program")}</span>
        </button>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {showCreateForm && (
        <section className="rounded-2xl border-2 border-primary-600 bg-white p-5 sm:p-6 shadow-sm">
          <h2 className="font-heading text-h3 font-bold text-neutral-900 mb-4">
            {L("নতুন সংগ্রহ কার্যক্রম তৈরি করুন", "Create Authorized Municipal Collection Program")}
          </h2>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                  {L("কার্যক্রমের নাম", "Program Title")}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={L("যেমন: প্লাস্টিক সংগ্রহ অভিযান — উত্তরা সেক্টর ৭", "e.g., Plastic Recovery Drive — Uttara Sector 7")}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                  {L("পৃষ্ঠপোষক সংস্থা", "Sponsoring Agency")}
                </label>
                <input
                  type="text"
                  required
                  value={agency}
                  onChange={(e) => setAgency(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                  {L("লক্ষ্য ওয়ার্ড / এলাকা", "Target Ward / Area")}
                </label>
                <input
                  type="text"
                  required
                  value={targetArea}
                  onChange={(e) => setTargetArea(e.target.value)}
                  placeholder={L("যেমন: মিরপুর / ওয়ার্ড ১১", "e.g., Mirpur / Ward 11")}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                  {L("লক্ষ্য সংগ্রহ (কেজি)", "Target Recovery Weight (kg)")}
                </label>
                <input
                  type="number"
                  required
                  min="50"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 font-data text-body-sm text-neutral-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-body-sm font-semibold text-neutral-800 mb-1">
                {L("কার্যক্রমের পরিধি ও নির্দেশনা", "Programme scope & guidelines")}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={L("কোন মাল ও কীভাবে সংগ্রহ হবে তার সংক্ষিপ্ত বিবরণ", "Brief description of target materials and collection protocol")}
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              />
            </div>
            <fieldset>
              <legend className="mb-1 block text-body-sm font-semibold text-neutral-800">{L("যে মাল সংগ্রহ হবে", "Target materials")}</legend>
              <div className="flex flex-wrap gap-2">
                {PROGRAM_CATEGORIES.map((c) => {
                  const on = categories.includes(c);
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => setCategories((x) => (on ? x.filter((y) => y !== c) : [...x, c]))}
                      className={cn("min-h-[40px] rounded-lg border px-3 text-body-sm font-semibold", on ? "border-primary-600 bg-primary-50 text-primary-800" : "border-neutral-300 bg-white text-neutral-700")}>
                      {mat(c)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {partners.length > 0 && (
              <fieldset>
                <legend className="mb-1 block text-body-sm font-semibold text-neutral-800">{L("অংশীদার", "Partners")}</legend>
                <div className="flex flex-wrap gap-2">
                  {partners.map((p) => {
                    const on = partnerIds.includes(p.id);
                    return (
                      <button key={p.id} type="button" aria-pressed={on} onClick={() => setPartnerIds((x) => (on ? x.filter((y) => y !== p.id) : [...x, p.id]))}
                        className={cn("min-h-[40px] rounded-lg border px-3 text-body-sm font-semibold", on ? "border-primary-600 bg-primary-50 text-primary-800" : "border-neutral-300 bg-white text-neutral-700")}>
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-primary-600 px-6 py-3 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {isSubmitting ? L("তৈরি হচ্ছে…", "Creating…") : L("সংগ্রহ কার্যক্রম প্রকাশ করুন", "Publish Collection Program")}
              </button>
            </div>
          </form>
        </section>
      )}

      {detailId && <ProgramDetailModal id={detailId} partners={partners} onClose={() => setDetailId(null)} onSaved={() => void loadAll()} />}

      {/* Programs Grid */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <ClipboardCheck className="h-5 w-5 text-primary-700" />
          <h2 className="font-heading text-h3 font-bold text-neutral-900">
            {L("চলমান ও সম্পন্ন কার্যক্রম", "Active & completed programmes")} ({f.num(programs.length)})
          </h2>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {programs.map((prog) => {
              const pct = Math.min(
                100,
                Math.round((prog.collectedWeightKg / Math.max(1, prog.targetWeightKg)) * 100),
              );
              return (
                <div
                  key={prog.id}
                  className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-heading text-h4 font-bold text-neutral-900">
                        {prog.title}
                      </h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-3 py-1 text-[11px] font-bold",
                          prog.status === "COMPLETED"
                            ? "bg-primary-50 text-primary-700"
                            : "bg-info-50 text-info-700",
                        )}
                      >
                        {programStatusLabel(prog.status, L)}
                      </span>
                    </div>
                    <p className="text-caption font-semibold text-primary-700 mt-1">{prog.agency}</p>
                    {prog.description && (
                      <p className="text-body-sm text-neutral-600 mt-2">{prog.description}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-caption font-semibold text-neutral-700 mb-1">
                      <span className="font-data">
                        {f.kg(prog.collectedWeightKg)} / {f.kg(prog.targetWeightKg)}
                      </span>
                      <span className="font-data text-primary-700">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <button type="button" onClick={() => setDetailId(prog.id)} className="mt-3 min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50">
                      {L("বিবরণ ও হালনাগাদ", "Details & update")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Authorized Recycling Facilities */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="h-5 w-5 text-primary-700" />
          <div>
            <h2 className="font-heading text-h3 font-bold text-neutral-900">
              Authorized Downstream Recycling Facilities &amp; Dealers ({facilities.length})
            </h2>
            <p className="text-caption text-neutral-500">
              {L("ঢাকায় নিবন্ধিত বাণিজ্যিক রিসাইক্লার ও ভাঙারি কেন্দ্র", "Registered Pathway A commercial processors and scrap hubs operating in Dhaka")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {facilities.map((fac) => (
            <div
              key={fac.id}
              className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-body font-bold text-neutral-900">{fac.name}</h3>
                  <p className="text-caption text-neutral-500 mt-1 flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {fac.serviceArea} · {fac.address}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-3 py-1 text-[11px] font-bold text-primary-700">
                  {fac.verificationStatus === "APPROVED" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <ShieldCheck className="h-3 w-3" />
                  )}
                  {fac.verificationStatus}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200/70 text-caption text-neutral-600">
                <span>{L("ধরন:", "Type:")} <strong>{fac.type}</strong></span>
                {fac.tradeLicenseNumber && (
                  <span className="font-data">License: {fac.tradeLicenseNumber}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const PROGRAM_CATEGORIES: WasteCategory[] = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"];

function programStatusLabel(s: string, L: (bn: string, en: string) => string) {
  return (
    { PLANNED: L("পরিকল্পিত", "Planned"), ONGOING: L("চলমান", "Ongoing"), COMPLETED: L("সম্পন্ন", "Completed"), CANCELLED: L("বাতিল", "Cancelled") } as Record<string, string>
  )[s] ?? s;
}

/** Programme overview: targets, partners, verified handovers, timeline; editable for the owning city. */
function ProgramDetailModal({ id, partners, onClose, onSaved }: { id: string; partners: GovPartner[]; onClose: () => void; onSaved: () => void }) {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [d, setD] = React.useState<GovProgramDetail | null>(null);
  const [status, setStatus] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [pIds, setPIds] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    getGovProgram(id)
      .then((r) => {
        setD(r);
        setStatus(r.program.status);
        setTarget(String(r.program.targetWeightKg));
        setEndDate(r.program.endDate.slice(0, 10));
        setPIds(r.program.partners.map((p) => p.id));
      })
      .catch((e) => setError(errorText(e, L)));
  }, [id, L]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateGovProgram(id, {
        status,
        targetWeightKg: Number(target),
        endDate: new Date(`${endDate}T23:59:00+06:00`).toISOString(),
        partnerIds: pIds,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  const p = d?.program;
  return (
    <Modal
      title={p?.title ?? L("কার্যক্রম", "Programme")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বন্ধ করুন", "Close")}</SecondaryButton>
          {d?.editable && <PrimaryButton disabled={busy || !(Number(target) > 0) || !endDate} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>}
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!p ? (
        <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-[14px]">
            <div><dt className="text-neutral-600">{L("সংস্থা", "Agency")}</dt><dd className="font-semibold">{p.agency}</dd></div>
            <div><dt className="text-neutral-600">{L("এলাকা", "Area")}</dt><dd className="font-semibold">{p.targetArea}</dd></div>
            <div><dt className="text-neutral-600">{L("সময়", "Timeline")}</dt><dd>{f.date(p.startDate)} – {f.date(p.endDate)}</dd></div>
            <div><dt className="text-neutral-600">{L("মাল", "Materials")}</dt><dd>{p.categories.map(mat).join(", ") || L("সব", "All")}</dd></div>
            <div><dt className="text-neutral-600">{L("সংগৃহীত (প্রোগ্রাম হিসাব)", "Collected (programme tally)")}</dt><dd className="font-semibold tabular-nums">{f.kg(p.collectedWeightKg)} / {f.kg(p.targetWeightKg)}</dd></div>
            <div><dt className="text-neutral-600">{L("যাচাইকৃত হস্তান্তর", "Verified handovers")}</dt><dd className="font-semibold tabular-nums">{f.kg(d.verifiedHandoverKg)} · {f.num(p.handovers.length)}</dd></div>
          </dl>
          {p.description && <p className="text-[14px] text-neutral-700">{p.description}</p>}
          <div>
            <p className="mb-1 font-semibold">{L("অংশীদার", "Partners")}</p>
            <p className="text-[14px] text-neutral-700">{p.partners.map((x) => x.name).join(", ") || "—"}</p>
          </div>
          {d.editable && (
            <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label={L("অবস্থা", "Status")}>
                  <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                    {["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"].map((s) => <option key={s} value={s}>{programStatusLabel(s, L)}</option>)}
                  </Select>
                </Field>
                <Field label={L("লক্ষ্য (কেজি)", "Target (kg)")}>
                  <TextInput type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} />
                </Field>
                <Field label={L("শেষ তারিখ", "End date")}>
                  <TextInput type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </Field>
              </div>
              {partners.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {partners.map((x) => {
                    const on = pIds.includes(x.id);
                    return (
                      <button key={x.id} type="button" aria-pressed={on} onClick={() => setPIds((ids) => (on ? ids.filter((y) => y !== x.id) : [...ids, x.id]))}
                        className={cn("min-h-[40px] rounded-lg border px-3 text-[14px] font-semibold", on ? "border-primary-600 bg-primary-50 text-primary-800" : "border-neutral-300 bg-white text-neutral-700")}>
                        {x.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {p.handovers.length > 0 && (
            <div>
              <p className="mb-1 font-semibold">{L("যাচাইকৃত হস্তান্তর", "Verified handovers")}</p>
              <ul className="flex flex-col gap-1 text-[14px]">
                {p.handovers.map((h) => (
                  <li key={h.id} className="flex justify-between border-b border-neutral-100 pb-1">
                    <span>{f.date(h.reviewedAt)} · {h.facility?.name ?? "—"}</span>
                    <span className="tabular-nums">{f.kg(h.receivedWeightKg ?? h.totalWeightKg)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

