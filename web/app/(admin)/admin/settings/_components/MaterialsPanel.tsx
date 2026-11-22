"use client";

import * as React from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, Modal, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { portalType } from "@/components/portalType";
import { cn } from "@/lib/utils";
import { createAdminMaterial, getAdminMaterials, updateAdminMaterial, type CollectorRateStats, type MaterialInput, type ScrapMaterial } from "@/lib/api/launch";
import type { WasteCategory } from "@/lib/api/dealers";
import { useL } from "@/lib/useL";

const FAMILIES: WasteCategory[] = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"];

/**
 * Material types households can pick (e.g. "তামা" under metal), each with its own price.
 * The family's own row is the "mixed / other" choice; sub-materials stay off until priced.
 */
export function MaterialsPanel() {
  const L = useL();
  const f = useFormat();
  const family = useMaterialLabel();
  const [rows, setRows] = React.useState<(ScrapMaterial & { updatedById?: string | null })[] | null>(null);
  const [rates, setRates] = React.useState<Record<string, CollectorRateStats>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<ScrapMaterial | { family: WasteCategory } | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    getAdminMaterials()
      .then((r) => {
        setRows(r.materials);
        setRates(r.collectorRates ?? {});
      })
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(load, [load]);

  const toggle = async (m: ScrapMaterial) => {
    setBusy(m.key);
    setError(null);
    try {
      await updateAdminMaterial(m.key, { isActive: !m.isActive });
      load();
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusy(null);
    }
  };

  const [fam, setFam] = React.useState<WasteCategory>(FAMILIES[0]);
  const list = (rows ?? []).filter((m) => m.family === fam);
  const tag = (cls: string, text: string) => <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", cls)}>{text}</span>;
  const pill = "inline-flex min-h-[34px] items-center rounded-full px-3.5 text-body-sm font-semibold transition-colors disabled:opacity-40";

  return (
    <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className={portalType.sectionTitle}>{L("জিনিসের ধরন ও দাম", "Material types & prices")}</h2>
        <p className={portalType.sectionIntro}>
          {L(
            "প্রতিটি জিনিসের নিজের দাম। নতুন ধরন বন্ধ অবস্থায় যোগ হয়: কালেক্টরদের সাথে দর মিলিয়ে দাম দিন, তারপর চালু করুন।",
            "Each material has its own price. New types start switched off: confirm the rate with collectors, set a price, then switch it on.",
          )}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
            {FAMILIES.map((k) => {
              const n = (rows ?? []).filter((m) => m.family === k).length;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={fam === k}
                  onClick={() => setFam(k)}
                  className={cn(
                    "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-body-sm font-semibold transition-colors",
                    fam === k ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
                  )}
                >
                  {family(k)}
                  <span className={cn("text-caption tabular-nums", fam === k ? "text-white/80" : "text-neutral-400")}>{f.num(n)}</span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => setEditing({ family: fam })} className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}>
            {L("নতুন ধরন", "Add type")}
          </button>
        </div>
        {error && <ErrorBanner className="mt-3">{error}</ErrorBanner>}
      </div>

      {rows === null ? (
        <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{L("লোড হচ্ছে…", "Loading…")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
          {list.map((m) => {
            const noPrice = m.pricePerKgMin == null || m.pricePerKgMax == null;
            const examples = L(m.examplesBn ?? "", m.examplesEn ?? "");
            return (
              <li key={m.key} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">{L(m.nameBn, m.nameEn)}</span>
                    {m.isActive ? tag("bg-[#EAF7F0] text-[#147D64]", L("চালু", "On")) : tag("bg-neutral-100 text-neutral-500", L("বন্ধ", "Off"))}
                    {m.key === m.family && <span className="text-caption text-neutral-500">{L("মিশ্র / সাধারণ", "Mixed / general")}</span>}
                    {m.isActive && m.key !== m.family && !m.updatedById && tag("bg-warning-50 text-warning-700", L("শুরুর আনুমানিক দাম, যাচাই করুন", "Starting estimate, please confirm"))}
                  </p>
                  <p className="text-caption text-neutral-600">
                    {noPrice ? (
                      <span className="text-neutral-400">{L("দাম দেওয়া হয়নি", "No price set")}</span>
                    ) : (
                      <span className="font-semibold text-neutral-900">
                        {f.taka(m.pricePerKgMin!)} – {f.taka(m.pricePerKgMax!)} / {L("কেজি", "kg")}
                      </span>
                    )}
                    {examples ? <span className="text-neutral-500"> · {examples}</span> : null}
                  </p>
                  <CollectorRateLine m={m} stats={rates[m.key]} />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => setEditing(m)} className={cn(pill, "text-[#147D64] hover:bg-[#F4FBF7]")}>
                    {L("সম্পাদনা", "Edit")}
                  </button>
                  <button
                    type="button"
                    disabled={busy === m.key || (!m.isActive && noPrice)}
                    title={!m.isActive && noPrice ? L("আগে দাম দিন", "Set a price first") : undefined}
                    onClick={() => void toggle(m)}
                    className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
                  >
                    {m.isActive ? L("বন্ধ করুন", "Switch off") : L("চালু করুন", "Switch on")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <MaterialForm
          initial={"key" in editing ? editing : null}
          family={editing.family}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </section>
  );
}

/** Fewer offers than this and the median is noise, so no warning. */
const MIN_OFFERS_FOR_CHECK = 5;

/** Real collector offers next to the published price, with a warning when the price is out of line. */
function CollectorRateLine({ m, stats }: { m: ScrapMaterial; stats?: CollectorRateStats }) {
  const L = useL();
  const f = useFormat();
  if (!stats) {
    return m.isActive ? (
      <p className="text-caption text-neutral-400">{L("গত ৩০ দিনে কালেক্টরদের কোনো প্রস্তাব নেই।", "No collector offers in the last 30 days.")}</p>
    ) : null;
  }
  const off =
    stats.offers >= MIN_OFFERS_FOR_CHECK &&
    m.pricePerKgMin != null &&
    m.pricePerKgMax != null &&
    (stats.median < m.pricePerKgMin * 0.8 || stats.median > m.pricePerKgMax * 1.2);
  return (
    <p className={off ? "text-caption font-semibold text-warning-700" : "text-caption text-neutral-500"}>
      {L("কালেক্টরদের প্রস্তাব (৩০ দিন)", "Collector offers (30 days)")}: {f.taka(stats.p25)} – {f.taka(stats.p75)}, {L("মাঝামাঝি", "median")}{" "}
      {f.taka(stats.median)} · {L(`${f.num(stats.offers)}টি প্রস্তাব`, stats.offers === 1 ? "1 offer" : `${stats.offers} offers`)}
      {off && ` · ${L("প্রকাশিত দাম মিলছে না, হালনাগাদ করুন", "published price is out of line, consider updating")}`}
    </p>
  );
}

function MaterialForm({ initial, family, onClose, onSaved }: { initial: ScrapMaterial | null; family: WasteCategory; onClose: () => void; onSaved: () => void }) {
  const L = useL();
  const label = useMaterialLabel();
  const [v, setV] = React.useState({
    nameBn: initial?.nameBn ?? "",
    nameEn: initial?.nameEn ?? "",
    examplesBn: initial?.examplesBn ?? "",
    examplesEn: initial?.examplesEn ?? "",
    min: initial?.pricePerKgMin?.toString() ?? "",
    max: initial?.pricePerKgMax?.toString() ?? "",
    sortOrder: initial?.sortOrder?.toString() ?? "",
    active: initial?.isActive ?? false,
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const min = v.min.trim() === "" ? null : Number(v.min);
  const max = v.max.trim() === "" ? null : Number(v.max);
  const pricesOk = (min === null) === (max === null) && (min === null || (min >= 0 && max! >= min));
  const valid = v.nameBn.trim() && v.nameEn.trim() && pricesOk && (!v.active || min !== null);

  // Family names are the app-wide labels; only sub-materials get their own names.
  const fixedName = initial?.key === initial?.family;

  const save = async () => {
    setBusy(true);
    setError(null);
    const body: MaterialInput = {
      nameBn: v.nameBn.trim(),
      nameEn: v.nameEn.trim(),
      examplesBn: v.examplesBn.trim() || null,
      examplesEn: v.examplesEn.trim() || null,
      pricePerKgMin: min,
      pricePerKgMax: max,
      isActive: v.active,
      sortOrder: v.sortOrder.trim() === "" ? (initial?.sortOrder ?? 0) : Number(v.sortOrder),
    };
    try {
      await (initial ? updateAdminMaterial(initial.key, body) : createAdminMaterial({ ...body, family }));
      onSaved();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${initial ? L("সম্পাদনা", "Edit") : L("নতুন ধরন", "New type")} · ${label(family)}`}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={!valid || busy} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={L("বাংলা নাম", "Bangla name")}>
          <TextInput value={v.nameBn} maxLength={60} disabled={fixedName} onChange={(e) => setV({ ...v, nameBn: e.target.value })} placeholder="তামা" />
        </Field>
        <Field label={L("ইংরেজি নাম", "English name")} hint={initial ? undefined : L("এটা থেকেই কী তৈরি হয়, পরে বদলায় না।", "Used to make the key; it can't change later.")}>
          <TextInput value={v.nameEn} maxLength={60} disabled={fixedName} onChange={(e) => setV({ ...v, nameEn: e.target.value })} placeholder="Copper" />
        </Field>
        <Field label={L("উদাহরণ (বাংলা)", "Examples (Bangla)")}>
          <TextInput value={v.examplesBn} maxLength={120} onChange={(e) => setV({ ...v, examplesBn: e.target.value })} placeholder="তামার তার" />
        </Field>
        <Field label={L("উদাহরণ (ইংরেজি)", "Examples (English)")}>
          <TextInput value={v.examplesEn} maxLength={120} onChange={(e) => setV({ ...v, examplesEn: e.target.value })} placeholder="Copper wire" />
        </Field>
        <Field label={L("সর্বনিম্ন দাম (৳/কেজি)", "Min price (৳/kg)")}>
          <TextInput type="number" min={0} step="0.5" value={v.min} onChange={(e) => setV({ ...v, min: e.target.value })} />
        </Field>
        <Field label={L("সর্বোচ্চ দাম (৳/কেজি)", "Max price (৳/kg)")}>
          <TextInput type="number" min={0} step="0.5" value={v.max} onChange={(e) => setV({ ...v, max: e.target.value })} />
        </Field>
        <Field label={L("ক্রম", "Order")} hint={L("ছোট সংখ্যা আগে দেখায়।", "Lower shows first.")}>
          <TextInput type="number" min={0} max={999} value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} />
        </Field>
        <Field label={L("অবস্থা", "Status")}>
          <Select value={v.active ? "on" : "off"} onChange={(e) => setV({ ...v, active: e.target.value === "on" })}>
            <option value="off">{L("বন্ধ", "Off")}</option>
            <option value="on">{L("চালু (দাম লাগবে)", "On (needs a price)")}</option>
          </Select>
        </Field>
      </div>
      {!pricesOk && <p className="text-body-sm text-error-700">{L("দুটো দামই দিন, আর সর্বোচ্চটি সর্বনিম্নের চেয়ে কম হবে না।", "Give both prices, with the max at least the min.")}</p>}
      <p className="text-caption text-neutral-500">{L("দাম আনুমানিক, চূড়ান্ত টাকা ঠিক হয় ওজন ও কালেক্টরের দরে।", "Prices are indicative, the final amount comes from the weight and the collector's rate.")}</p>
    </Modal>
  );
}
