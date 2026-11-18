"use client";

import * as React from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Field, Panel, PrimaryButton, SecondaryButton, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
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

  return (
    <div className="flex flex-col gap-4">
      <MaterialsPanel />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Panel title={L("জিনিসের ধরন ও গ্রেড", "Materials & grading")}>
        <p className="mb-4 text-[14px] text-neutral-600">
          {L(
            "বন্ধ বা সীমিত করা জিনিস পরিবারের বিক্রির তালিকায় দেখাবে না এবং সার্ভারও তা নেবে না। গ্রেড নির্দেশিকা কালেক্টররা ওজনের সময় দেখেন; গুণক শুধু পরামর্শ।",
            "Paused or restricted materials disappear from the sell flow and the server refuses them. Collectors see the grading guide when weighing; multipliers are suggestions only.",
          )}
        </p>
        {rows === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((c) => (
              <li key={c.category} className="py-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{mat(c.category)}</span>
                    {c.isActive && !c.isRestricted ? <Badge tone="green">{L("কেনা হচ্ছে", "Accepted")}</Badge> : c.isRestricted ? <Badge tone="amber">{L("সীমিত", "Restricted")}</Badge> : <Badge>{L("বন্ধ", "Paused")}</Badge>}
                    {c.updatedAt && <span className="text-[13px] text-neutral-500">{L("হালনাগাদ", "Updated")} {f.date(c.updatedAt)}</span>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SecondaryButton disabled={busy === c.category} onClick={() => void save(c, { isActive: !c.isActive })}>
                      {c.isActive ? L("বন্ধ করুন", "Pause") : L("চালু করুন", "Accept")}
                    </SecondaryButton>
                    <SecondaryButton disabled={busy === c.category} onClick={() => void save(c, { isRestricted: !c.isRestricted })}>
                      {c.isRestricted ? L("সীমা তুলুন", "Lift restriction") : L("সীমিত করুন", "Restrict")}
                    </SecondaryButton>
                    <SecondaryButton onClick={() => setOpen(open === c.category ? null : c.category)}>{L("গ্রেড নির্দেশিকা", "Grading guide")}</SecondaryButton>
                  </div>
                </div>
                {c.restrictionNote && <p className="mt-1 text-[13px] text-warning-800">{c.restrictionNote}</p>}
                {open === c.category && <GradeEditor setting={c} busy={busy === c.category} onSave={(gradeGuide, restrictionNote) => void save(c, { gradeGuide, restrictionNote })} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function GradeEditor({ setting, busy, onSave }: { setting: CategorySetting; busy: boolean; onSave: (g: GradeGuide, note: string | null) => void }) {
  const L = useL();
  const [g, setG] = React.useState<GradeGuide>(setting.gradeGuide);
  const [note, setNote] = React.useState(setting.restrictionNote ?? "");
  const valid = GRADES.every((k) => g[k].bn.trim() && g[k].en.trim() && g[k].multiplier >= 0 && g[k].multiplier <= 2);
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
      {GRADES.map((k) => (
        <div key={k} className="grid grid-cols-1 gap-2 sm:grid-cols-[40px_1fr_1fr_110px] sm:items-end">
          <span className="text-[17px] font-bold">{k}</span>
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
