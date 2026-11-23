"use client";

import { Field, Modal, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { getGovPartners, getGovProgram, updateGovProgram, type GovPartner, type GovProgramDetail } from "@/lib/api/launch";
import type { WasteCategory } from "@/lib/api/dealers";
import { useL } from "@/lib/useL";

import * as React from "react";
import { ClipboardCheck, Plus, X } from "lucide-react";
import { Input } from "@/components/Input";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import {
  createGovernmentProgram,
  getGovernmentFacilities,
  getGovernmentPrograms,
  type AuthorizedFacilityItem,
  type GovernmentProgramItem,
} from "@/lib/api/government";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/AuthContext";

export default function GovernmentProgramsPage() {
  const L = useL();
  const { user } = useAuth();
  const [programs, setPrograms] = React.useState<GovernmentProgramItem[]>([]);
  const [facilities, setFacilities] = React.useState<AuthorizedFacilityItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const [title, setTitle] = React.useState("");
  // Prefill with the signed-in officer's own city corporation (DSCC officers were getting DNCC).
  const [agency, setAgency] = React.useState(() =>
    user?.cityCorporation === "DSCC"
      ? L("ঢাকা দক্ষিণ সিটি কর্পোরেশন (DSCC)", "Dhaka South City Corporation (DSCC)")
      : L("ঢাকা উত্তর সিটি কর্পোরেশন (DNCC)", "Dhaka North City Corporation (DNCC)"),
  );
  const [targetArea, setTargetArea] = React.useState("");
  const [targetWeightKg, setTargetWeightKg] = React.useState("500");
  const [description, setDescription] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [partnerIds, setPartnerIds] = React.useState<string[]>([]);
  const [partners, setPartners] = React.useState<GovPartner[]>([]);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [showAllPrograms, setShowAllPrograms] = React.useState(false);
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
      setError(errorText(err, L));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await createGovernmentProgram({
        title: title.trim(),
        agency: agency.trim(),
        targetArea: targetArea.trim(),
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
      setError(errorText(err, L));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const chip = (on: boolean) =>
    cn(
      "inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-body-sm font-medium transition-colors",
      on ? "border-[#147D64] bg-[#EAF7F0] text-[#147D64]" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50",
    );
  const statusCls = (s: string) =>
    s === "ONGOING" ? "bg-[#EAF7F0] text-[#147D64]" : s === "COMPLETED" ? "bg-neutral-100 text-neutral-600" : s === "CANCELLED" ? "bg-error-50 text-error-700" : "bg-info-50 text-info-700";
  const facilityType = (type: string) =>
    ({ SCRAP_DEALER: L("ভাঙারি ডিলার", "Scrap dealer"), RECYCLER: L("রিসাইক্লার", "Recycler"), AGGREGATOR: L("পাইকারি সংগ্রাহক", "Aggregator"), MANUFACTURER: L("উৎপাদনকারী", "Manufacturer") } as Record<string, string>)[type] ?? type;
  const facilityStatus = (s: string) =>
    s === "APPROVED"
      ? { text: L("অনুমোদিত", "Approved"), cls: "bg-[#EAF7F0] text-[#147D64]" }
      : s === "REJECTED"
        ? { text: L("বাতিল", "Rejected"), cls: "bg-error-50 text-error-700" }
        : { text: L("যাচাইয়ের অপেক্ষায়", "Pending"), cls: "bg-warning-50 text-warning-700" };
  const shownPrograms = showAllPrograms ? programs : programs.slice(0, PROGRAM_PREVIEW);
  const shortArea = (a: string) => a.replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{L("সংগ্রহ কার্যক্রম", "Collection programs")}</h1>
            <p className={portalType.pageIntro}>
              {L("কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ অনুযায়ী ওয়ার্ডভিত্তিক সংগ্রহ কার্যক্রম চালু ও তদারকি করুন।", "Launch and follow ward-level collection drives under the Solid Waste Management Rules 2021.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            aria-expanded={showCreateForm}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full px-5 text-body-sm font-semibold transition-colors sm:self-auto",
              showCreateForm ? "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50" : "bg-[#147D64] text-white hover:bg-[#0F6550]",
            )}
          >
            {showCreateForm ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {showCreateForm ? L("বাতিল", "Cancel") : L("নতুন কার্যক্রম", "Add program")}
          </button>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {showCreateForm && (
        <section className={sectionCard}>
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <h2 className={portalType.sectionTitle}>{L("নতুন সংগ্রহ কার্যক্রম", "New collection program")}</h2>
            <p className={portalType.sectionIntro}>{L("প্রকাশ করলে কালেক্টর ও পরিবারগুলো দেখতে পাবে", "Collectors and households can see it once published")}</p>
          </div>
          <form onSubmit={(e) => void handleCreate(e)} className="flex flex-col gap-4 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Input
                label={L("কার্যক্রমের নাম", "Program name")}
                required
                minLength={3}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={L("যেমন: প্লাস্টিক সংগ্রহ অভিযান, উত্তরা সেক্টর ৭", "e.g. Plastic drive, Uttara Sector 7")}
              />
              <Input label={L("পরিচালনাকারী সংস্থা", "Run by")} required minLength={2} maxLength={120} value={agency} onChange={(e) => setAgency(e.target.value)} />
              <Input
                label={L("ওয়ার্ড / এলাকা", "Ward or area")}
                required
                minLength={2}
                maxLength={120}
                value={targetArea}
                onChange={(e) => setTargetArea(e.target.value)}
                placeholder={L("যেমন: মিরপুর / ওয়ার্ড ১১", "e.g. Mirpur / Ward 11")}
              />
              <Input
                label={L("লক্ষ্য (কেজি)", "Target (kg)")}
                type="number"
                required
                min={50}
                max={100000}
                step="any"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
              />
              <Input
                label={L("কী ও কীভাবে সংগ্রহ হবে", "What and how")}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={L("কোন মাল ও কীভাবে সংগ্রহ হবে তার ছোট বিবরণ", "A short note on materials and how they are collected")}
                wrapperClassName="sm:col-span-2"
              />
            </div>
            <fieldset>
              <legend className="mb-2 text-body-sm font-medium text-neutral-800">{L("যে মাল সংগ্রহ হবে", "Materials")}</legend>
              <div className="flex flex-wrap gap-2">
                {PROGRAM_CATEGORIES.map((c) => {
                  const on = categories.includes(c);
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => setCategories((x) => (on ? x.filter((y) => y !== c) : [...x, c]))} className={chip(on)}>
                      {mat(c)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {partners.length > 0 && (
              <fieldset>
                <legend className="mb-2 text-body-sm font-medium text-neutral-800">{L("অংশীদার", "Partners")}</legend>
                <div className="flex flex-wrap gap-2">
                  {partners.map((p) => {
                    const on = partnerIds.includes(p.id);
                    return (
                      <button key={p.id} type="button" aria-pressed={on} onClick={() => setPartnerIds((x) => (on ? x.filter((y) => y !== p.id) : [...x, p.id]))} className={chip(on)}>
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
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:opacity-50"
              >
                {isSubmitting ? L("তৈরি হচ্ছে…", "Creating…") : L("কার্যক্রম প্রকাশ করুন", "Publish program")}
              </button>
            </div>
          </form>
        </section>
      )}

      {detailId && <ProgramDetailModal id={detailId} partners={partners} onClose={() => setDetailId(null)} onSaved={() => void loadAll()} />}

      {/* Programs */}
      <section className={cn(sectionCard, "overflow-hidden")}>
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("কার্যক্রম", "Programs")}</h2>
          <p className={portalType.sectionIntro}>
            {L(
              `${f.num(programs.length)}টি · ${f.num(programs.filter((p) => p.status === "ONGOING").length)}টি চলমান`,
              `${f.num(programs.length)} ${programs.length === 1 ? "program" : "programs"} · ${f.num(programs.filter((p) => p.status === "ONGOING").length)} ongoing`,
            )}
          </p>
        </div>
        {isLoading ? (
          <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : programs.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
            <ClipboardCheck className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">{L("এখনো কোনো কার্যক্রম নেই। \"নতুন কার্যক্রম\" দিয়ে প্রথমটি চালু করুন।", "No programs yet. Use “Add program” to launch the first one.")}</p>
          </div>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
              {shownPrograms.map((prog) => {
                const pct = Math.min(100, Math.round((prog.collectedWeightKg / Math.max(1, prog.targetWeightKg)) * 100));
                return (
                  <li key={prog.id} className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:gap-6">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm font-semibold text-neutral-900">{prog.title}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(prog.status))}>{programStatusLabel(prog.status, L)}</span>
                      </p>
                      <p className="mt-0.5 truncate text-caption text-neutral-500">
                        {[prog.agency, prog.targetArea, `${f.date(prog.startDate)} – ${f.date(prog.endDate)}`].filter(Boolean).join(" · ")}
                      </p>
                      {prog.description && <p className="mt-1 line-clamp-1 text-caption text-neutral-600">{prog.description}</p>}
                    </div>
                    <div className="w-full shrink-0 lg:w-56">
                      <div className="flex items-baseline justify-between text-caption">
                        <span className="tabular-nums text-neutral-600">
                          <span className="font-semibold text-neutral-900">{f.kg(prog.collectedWeightKg)}</span> / {f.kg(prog.targetWeightKg)}
                        </span>
                        <span className="font-semibold tabular-nums text-[#147D64]">{f.num(pct)}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(2, pct)}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailId(prog.id)}
                      className="inline-flex min-h-[36px] shrink-0 items-center self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:border-[#147D64] hover:text-[#147D64] lg:self-auto"
                    >
                      {L("বিবরণ", "Details")}
                    </button>
                  </li>
                );
              })}
            </ul>
            {programs.length > PROGRAM_PREVIEW ? (
              <div className="flex justify-center border-t border-neutral-100 py-2">
                <button
                  type="button"
                  onClick={() => setShowAllPrograms((v) => !v)}
                  className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
                >
                  {showAllPrograms ? L("কম দেখান", "Show less") : L("আরও দেখান", "Show more")}
                </button>
              </div>
            ) : (
              <div className="h-2" />
            )}
          </>
        )}
      </section>

      {/* Registered recyclers and dealers (Pathway A) */}
      <section className={cn(sectionCard, "overflow-hidden")}>
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("নিবন্ধিত রিসাইক্লার ও ডিলার", "Registered recyclers and dealers")}</h2>
          <p className={portalType.sectionIntro}>{L("পথ ক · যারা কালেক্টরদের কাছ থেকে মাল কেনেন", "Pathway A · businesses that buy from collectors")}</p>
        </div>
        {facilities.length === 0 ? (
          <p className="px-5 pb-6 pt-3 text-body-sm text-neutral-500 sm:px-6">{L("এখনো কোনো নিবন্ধিত রিসাইক্লার বা ডিলার নেই।", "No registered recyclers or dealers yet.")}</p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
              {facilities.map((fac) => {
                const st = facilityStatus(fac.verificationStatus);
                return (
                  <li key={fac.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm font-semibold text-neutral-900">{fac.name}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", st.cls)}>{st.text}</span>
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-medium text-neutral-600">{facilityType(fac.type)}</span>
                      </p>
                      <p className="mt-0.5 truncate text-caption text-neutral-500">{[fac.serviceArea, fac.address ? shortArea(fac.address) : null].filter(Boolean).join(" · ")}</p>
                    </div>
                    {fac.tradeLicenseNumber && (
                      <p className="shrink-0 text-caption text-neutral-500">
                        {L("ট্রেড লাইসেন্স", "Trade licence")} <span className="font-medium tabular-nums text-neutral-700">{fac.tradeLicenseNumber}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="h-2" />
          </>
        )}
      </section>
    </div>
  );
}

const PROGRAM_PREVIEW = 6;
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
    if (busy) return;
    setBusy(true);
    setError(null);
    // Only send partners when they changed: an already-linked partner that has since ended is not
    // ACTIVE any more, and re-sending it would make the server reject an otherwise valid save.
    const original = d?.program.partners.map((x) => x.id) ?? [];
    const partnersChanged = original.length !== pIds.length || original.some((x) => !pIds.includes(x));
    try {
      await updateGovProgram(id, {
        status,
        targetWeightKg: Number(target),
        endDate: new Date(`${endDate}T23:59:00+06:00`).toISOString(),
        ...(partnersChanged ? { partnerIds: pIds } : {}),
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  const p = d?.program;
  const startDay = p?.startDate.slice(0, 10) ?? "";
  const targetNum = Number(target);
  const canSave = targetNum > 0 && targetNum <= 100000 && Boolean(endDate) && (!startDay || endDate >= startDay);
  return (
    <Modal
      title={p?.title ?? L("কার্যক্রম", "Program")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বন্ধ করুন", "Close")}</SecondaryButton>
          {d?.editable && <PrimaryButton disabled={busy || !canSave} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>}
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!p ? (
        error ? null : <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : (
        <>
          {p.description && <p className="text-body-sm text-neutral-600">{p.description}</p>}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
            {[
              [L("সংস্থা", "Run by"), p.agency],
              [L("এলাকা", "Area"), p.targetArea],
              [L("সময়", "Dates"), `${f.date(p.startDate)} – ${f.date(p.endDate)}`],
              [L("মাল", "Materials"), p.categories.map(mat).join(", ") || L("সব", "All")],
              [L("সংগৃহীত", "Collected"), `${f.kg(p.collectedWeightKg)} / ${f.kg(p.targetWeightKg)}`],
              [L("যাচাইকৃত হস্তান্তর", "Verified handovers"), L(`${f.kg(d.verifiedHandoverKg)} · ${f.num(p.handovers.length)}টি`, `${f.kg(d.verifiedHandoverKg)} · ${f.num(p.handovers.length)}`)],
              [L("অংশীদার", "Partners"), p.partners.map((x) => x.name).join(", ") || L("কেউ যুক্ত নেই", "None linked")],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-caption text-neutral-500">{k}</dt>
                <dd className="text-body-sm font-medium text-neutral-900">{v}</dd>
              </div>
            ))}
          </dl>
          {d.editable && (
            <div className="flex flex-col gap-3 border-t border-neutral-100 pt-4">
              <p className="text-body-sm font-semibold text-neutral-900">{L("হালনাগাদ করুন", "Update")}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label={L("অবস্থা", "Status")}>
                  <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                    {["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"].map((s) => <option key={s} value={s}>{programStatusLabel(s, L)}</option>)}
                  </Select>
                </Field>
                <Field label={L("লক্ষ্য (কেজি)", "Target (kg)")}>
                  <TextInput type="number" min={1} max={100000} step="any" value={target} onChange={(e) => setTarget(e.target.value)} />
                </Field>
                <Field label={L("শেষ তারিখ", "End date")}>
                  <TextInput type="date" min={startDay || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </Field>
              </div>
              {partners.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {partners.map((x) => {
                    const on = pIds.includes(x.id);
                    return (
                      <button key={x.id} type="button" aria-pressed={on} onClick={() => setPIds((ids) => (on ? ids.filter((y) => y !== x.id) : [...ids, x.id]))}
                        className={cn("inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-body-sm font-medium", on ? "border-[#147D64] bg-[#EAF7F0] text-[#147D64]" : "border-neutral-200 bg-white text-neutral-700")}>
                        {x.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {p.handovers.length > 0 && (
            <div className="border-t border-neutral-100 pt-4">
              <p className="mb-1 text-body-sm font-semibold text-neutral-900">{L("যাচাইকৃত হস্তান্তর", "Verified handovers")}</p>
              <ul className="flex flex-col divide-y divide-neutral-100 text-body-sm">
                {p.handovers.map((h) => (
                  <li key={h.id} className="flex justify-between py-2 text-neutral-700">
                    <span>{f.date(h.reviewedAt)} · {h.facility?.name ?? "-"}</span>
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

