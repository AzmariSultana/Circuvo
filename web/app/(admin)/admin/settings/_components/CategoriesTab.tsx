"use client";

import * as React from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, PrimaryButton, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { portalType } from "@/components/portalType";
import { cn } from "@/lib/utils";
import { getAdminCategories, updateAdminCategory, type CategorySetting, type GradeGuide, type MaterialGrade } from "@/lib/api/launch";
import { useL } from "@/lib/useL";
import { MaterialsPanel } from "./MaterialsPanel";

const GRADES: MaterialGrade[] = ["A", "B", "C"];

/**
 * Which supported materials households can sell, which are restricted (e.g. e-waste without a licensed
 * partner), and the grading guide collectors use at the scale. Brand-new material types need a code change
 * (they are a fixed list in the database), so this screen switches the supported ones on/off.
 */
export function CategoriesTab() {
  const L = useL();
  const mat = useMaterialLabel();
  const f = useFormat();
  const [rows, setRows] = React.useState<CategorySetting[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  React.useEffect(() => {
    getAdminCategories()
      .then((r) => setRows(r.categories))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);

  const save = async (c: CategorySetting, patch: Parameters<typeof updateAdminCategory>[1]) => {
    setBusy(c.category);
    setError(null);
    try {
      const r = await updateAdminCategory(c.category, patch);
      setRows(r.categories);
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusy(null);
    }
  };

  const tag = (cls: string, text: string) => <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", cls)}>{text}</span>;
  const pill = "inline-flex min-h-[34px] items-center rounded-full px-3.5 text-body-sm font-semibold transition-colors disabled:opacity-40";

  return (
    <div className="flex flex-col gap-6">
      <MaterialsPanel />
      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{L("কেনা, বন্ধ ও গ্রেড", "Accepting, paused & grading")}</h2>
          <p className={portalType.sectionIntro}>
            {L(
              "বন্ধ বা সীমিত জিনিস পরিবারের বিক্রির তালিকায় দেখায় না। গ্রেড নির্দেশিকা কালেক্টররা ওজনের সময় দেখেন; গুণক শুধু পরামর্শ।",
              "Paused or restricted materials are hidden from households. Collectors see the grading guide when weighing; multipliers are only suggestions.",
            )}
          </p>
          {error && <ErrorBanner className="mt-3">{error}</ErrorBanner>}
        </div>
        {rows === null ? (
          <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{L("লোড হচ্ছে…", "Loading…")}</p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
            {rows.map((c) => (
              <li key={c.category} className="px-5 py-3 sm:px-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm font-semibold text-neutral-900">{mat(c.category)}</span>
                      {c.isActive && !c.isRestricted
                        ? tag("bg-[#EAF7F0] text-[#147D64]", L("কেনা হচ্ছে", "Accepted"))
                        : c.isRestricted
                          ? tag("bg-warning-50 text-warning-700", L("সীমিত", "Restricted"))
                          : tag("bg-neutral-100 text-neutral-500", L("বন্ধ", "Paused"))}
                      {c.updatedAt && <span className="text-caption text-neutral-400">{L("হালনাগাদ", "Updated")} {f.date(c.updatedAt)}</span>}
                    </p>
                    {c.restrictionNote && <p className="text-caption text-warning-700">{c.restrictionNote}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <button type="button" onClick={() => setOpen(open === c.category ? null : c.category)} className={cn(pill, "text-[#147D64] hover:bg-[#F4FBF7]")}>
                      {open === c.category ? L("গ্রেড বন্ধ করুন", "Hide grading") : L("গ্রেড নির্দেশিকা", "Grading guide")}
                    </button>
                    <button type="button" disabled={busy === c.category} onClick={() => void save(c, { isRestricted: !c.isRestricted })} className={cn(pill, "text-neutral-600 hover:bg-neutral-50")}>
                      {c.isRestricted ? L("সীমা তুলুন", "Lift restriction") : L("সীমিত করুন", "Restrict")}
                    </button>
                    <button type="button" disabled={busy === c.category} onClick={() => void save(c, { isActive: !c.isActive })} className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}>
                      {c.isActive ? L("বন্ধ করুন", "Pause") : L("চালু করুন", "Accept")}
                    </button>
                  </div>
                </div>
                {open === c.category && <GradeEditor setting={c} busy={busy === c.category} onSave={(gradeGuide, restrictionNote) => void save(c, { gradeGuide, restrictionNote })} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function GradeEditor({ setting, busy, onSave }: { setting: CategorySetting; busy: boolean; onSave: (g: GradeGuide, note: string | null) => void }) {
  const L = useL();
  const [g, setG] = React.useState<GradeGuide>(setting.gradeGuide);
  const [note, setNote] = React.useState(setting.restrictionNote ?? "");
  const valid = GRADES.every((k) => g[k].bn.trim() && g[k].en.trim() && g[k].multiplier >= 0 && g[k].multiplier <= 2);
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-neutral-50 p-4">
      {GRADES.map((k) => (
        <div key={k} className="grid grid-cols-1 gap-2 sm:grid-cols-[40px_1fr_1fr_110px] sm:items-end">
          <span className="text-body font-bold">{k}</span>
          <Field label={L("বাংলা বর্ণনা", "Bangla description")}>
            <TextInput value={g[k].bn} maxLength={80} onChange={(e) => setG((x) => ({ ...x, [k]: { ...x[k], bn: e.target.value } }))} />
          </Field>
          <Field label={L("ইংরেজি বর্ণনা", "English description")}>
            <TextInput value={g[k].en} maxLength={80} onChange={(e) => setG((x) => ({ ...x, [k]: { ...x[k], en: e.target.value } }))} />
          </Field>
          <Field label={L("দামের গুণক", "Price multiplier")}>
            <TextInput type="number" min={0} max={2} step="0.05" value={g[k].multiplier} onChange={(e) => setG((x) => ({ ...x, [k]: { ...x[k], multiplier: Number(e.target.value) } }))} />
          </Field>
        </div>
      ))}
      <Field label={L("সীমিত করার কারণ (দেখানো হবে)", "Restriction note (shown to staff)")}>
        <TextInput value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <PrimaryButton disabled={!valid || busy} onClick={() => onSave(g, note.trim() || null)}>{L("সংরক্ষণ", "Save")}</PrimaryButton>
      </div>
    </div>
  );
}
