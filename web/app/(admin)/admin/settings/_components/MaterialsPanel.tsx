"use client";

import * as React from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Field, Modal, Panel, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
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

  return (
    <Panel title={L("জিনিসের ধরন ও দাম", "Material types & prices")}>
      <p className="mb-4 text-[14px] text-neutral-600">
        {L(
          "প্রতিটি জিনিসের নিজের দাম থাকে, তাই তামা আর লোহা আলাদা দামে দেখায়। নতুন ধরন বন্ধ অবস্থায় যোগ হয়, কালেক্টরদের সাথে আসল দর মিলিয়ে দাম দিন, তারপর চালু করুন।",
          "Each material has its own price, so copper and iron no longer share one range. New materials start switched off, confirm real rates with collectors, set the price, then switch them on.",
        )}
      </p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {rows === null ? (
        <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : (
        <div className="flex flex-col gap-5">
          {FAMILIES.map((fam) => (
            <div key={fam} className="rounded-xl border border-neutral-200">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2">
                <span className="font-semibold">{family(fam)}</span>
                <SecondaryButton onClick={() => setEditing({ family: fam })}>{L("নতুন ধরন", "Add type")}</SecondaryButton>
              </div>
              <ul className="divide-y divide-neutral-100">
                {rows
                  .filter((m) => m.family === fam)
                  .map((m) => (
                    <li key={m.key} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900">
                          {L(m.nameBn, m.nameEn)}
                          {m.key === m.family && <Badge>{L("মিশ্র / সাধারণ", "Mixed / general")}</Badge>}
                          <Badge tone={m.isActive ? "green" : "neutral"}>{m.isActive ? L("চালু", "On") : L("বন্ধ", "Off")}</Badge>
                          {m.isActive && m.key !== m.family && !m.updatedById && (
                            <Badge tone="amber">{L("শুরুর আনুমানিক দাম, যাচাই করুন", "Starting estimate, please confirm")}</Badge>
                          )}
                        </p>
                        <p className="text-[13px] text-neutral-600">
                          {m.pricePerKgMin != null && m.pricePerKgMax != null
                            ? `${f.taka(m.pricePerKgMin)} – ${f.taka(m.pricePerKgMax)} / ${L("কেজি", "kg")}`
                            : L("দাম দেওয়া হয়নি", "No price set")}
                          {L(m.examplesBn ?? "", m.examplesEn ?? "") ? ` · ${L(m.examplesBn ?? "", m.examplesEn ?? "")}` : ""}
                        </p>
                        <CollectorRateLine m={m} stats={rates[m.key]} />
                      </div>
                      <div className="flex gap-2">
                        <SecondaryButton onClick={() => setEditing(m)}>{L("সম্পাদনা", "Edit")}</SecondaryButton>
                        <SecondaryButton disabled={busy === m.key || (!m.isActive && m.pricePerKgMin == null)} onClick={() => void toggle(m)}>
                          {m.isActive ? L("বন্ধ করুন", "Switch off") : L("চালু করুন", "Switch on")}
                        </SecondaryButton>
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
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
    </Panel>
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
      <p className="text-[13px] text-neutral-500">{L("গত ৩০ দিনে কালেক্টরদের কোনো প্রস্তাব নেই।", "No collector offers in the last 30 days.")}</p>
    ) : null;
  }
  const off =
    stats.offers >= MIN_OFFERS_FOR_CHECK &&
    m.pricePerKgMin != null &&
    m.pricePerKgMax != null &&
    (stats.median < m.pricePerKgMin * 0.8 || stats.median > m.pricePerKgMax * 1.2);
  return (
    <p className={off ? "text-[13px] font-semibold text-warning-800" : "text-[13px] text-neutral-600"}>
      {L("কালেক্টরদের আসল প্রস্তাব (৩০ দিন)", "Collectors actually offered (30 days)")}: {f.taka(stats.p25)} – {f.taka(stats.p75)}, {L("মাঝামাঝি", "median")}{" "}
      {f.taka(stats.median)} · {f.num(stats.offers)} {L("টি প্রস্তাব", "offers")}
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
      {!pricesOk && <p className="text-[14px] text-error-700">{L("দুটো দামই দিন, আর সর্বোচ্চটি সর্বনিম্নের চেয়ে কম হবে না।", "Give both prices, with the max at least the min.")}</p>}
      <p className="text-[13px] text-neutral-500">{L("দাম আনুমানিক, চূড়ান্ত টাকা ঠিক হয় ওজন ও কালেক্টরের দরে।", "Prices are indicative, the final amount comes from the weight and the collector's rate.")}</p>
    </Modal>
  );
}
