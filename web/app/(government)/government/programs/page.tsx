"use client";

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
      });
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
            Authorized Collection Programs &amp; Facilities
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
                Program Scope &amp; Guidelines
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={L("কোন মাল ও কীভাবে সংগ্রহ হবে তার সংক্ষিপ্ত বিবরণ", "Brief description of target materials and collection protocol")}
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-body-sm text-neutral-900"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-primary-600 px-6 py-3 text-body-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {isSubmitting ? "Creating..." : L("সংগ্রহ কার্যক্রম প্রকাশ করুন", "Publish Collection Program")}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Programs Grid */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <ClipboardCheck className="h-5 w-5 text-primary-700" />
          <h2 className="font-heading text-h3 font-bold text-neutral-900">
            Active &amp; Completed Municipal Programs ({programs.length})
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
                        {prog.status}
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
                        {prog.collectedWeightKg} / {prog.targetWeightKg} kg
                      </span>
                      <span className="font-data text-primary-700">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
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
