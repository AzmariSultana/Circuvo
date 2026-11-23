"use client";

import * as React from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Field, Modal, PrimaryButton, SecondaryButton, Select, TextArea, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import {
  HANDOVER_NEXT,
  OPEN_HANDOVER,
  getGovFacilities,
  getGovHandover,
  moveGovHandover,
  verifyGovHandover,
  type GovFacility,
  type GovHandoverDetail,
  type HandoverStatus,
} from "@/lib/api/launch";
import { getGovernmentPrograms, type GovernmentProgramItem } from "@/lib/api/government";
import { useL } from "@/lib/useL";

export function useHandoverStatusLabel() {
  const L = useL();
  return (s: HandoverStatus) =>
    ({
      PENDING: L("অনুরোধ এসেছে", "Requested"),
      UNDER_REVIEW: L("যাচাই চলছে", "Under review"),
      AUTHORIZED: L("অনুমোদিত", "Authorised"),
      SCHEDULED: L("সময় ঠিক হয়েছে", "Scheduled"),
      IN_TRANSIT: L("পথে আছে", "In transit"),
      RECEIVED: L("পৌঁছেছে", "Received"),
      ACCEPTED: L("যাচাইকৃত", "Verified"),
      DISPUTED: L("আপত্তি আছে", "Disputed"),
      REJECTED: L("বাতিল", "Rejected"),
      CLOSED: L("বন্ধ", "Closed"),
    })[s];
}

/**
 * Full record of one Pathway B handover: transfer history, assigned facility and programme,
 * the next allowed step, and the receiving officer's confirmation (actual weights, discrepancies, documents).
 * Only meaningful where a documented agreement with an authorised receiving facility exists.
 */
export function HandoverDetailModal({
  id,
  onClose,
  onChanged,
  collectorDetailsShared = true,
}: {
  id: string;
  onClose: () => void;
  onChanged: () => void;
  /** Mirrors the admin's "collector details" sharing switch; when off the collector's name is hidden here too. */
  collectorDetailsShared?: boolean;
}) {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const statusLabel = useHandoverStatusLabel();
  const [h, setH] = React.useState<GovHandoverDetail | null>(null);
  const [facilities, setFacilities] = React.useState<GovFacility[]>([]);
  const [programs, setPrograms] = React.useState<GovernmentProgramItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [facilityId, setFacilityId] = React.useState("");
  const [programId, setProgramId] = React.useState("");
  const [scheduledFor, setScheduledFor] = React.useState("");
  const [received, setReceived] = React.useState<Record<string, string>>({});
  const [officer, setOfficer] = React.useState("");
  const [discrepancy, setDiscrepancy] = React.useState("");
  const [docUrl, setDocUrl] = React.useState("");

  const load = React.useCallback(() => {
    getGovHandover(id)
      .then(({ handover }) => {
        setH(handover);
        setFacilityId(handover.facility?.id ?? "");
        setProgramId(handover.program?.id ?? "");
        setReceived(Object.fromEntries(handover.materials.map((m) => [m.material, String(m.weightKg)])));
      })
      .catch((e) => setError(errorText(e, L)));
  }, [id, L]);

  React.useEffect(() => {
    load();
    getGovFacilities().then((r) => setFacilities(r.facilities.filter((x) => x.isActive))).catch(() => undefined);
    getGovernmentPrograms().then((r) => setPrograms(r.programs)).catch(() => undefined);
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      setNote("");
      load();
      onChanged();
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusy(false);
    }
  };

  const move = (status: HandoverStatus) =>
    run(() =>
      moveGovHandover(id, {
        status,
        note: note.trim() || undefined,
        facilityId: facilityId || null,
        programId: programId || null,
        ...(scheduledFor ? { scheduledFor: new Date(`${scheduledFor}T10:00:00+06:00`).toISOString() } : {}),
      }),
    );

  const verify = () =>
    run(() =>
      verifyGovHandover(id, {
        receivedMaterials: (h?.materials ?? []).map((m) => ({ material: m.material, weightKg: Number(received[m.material]) || 0 })),
        receivingOfficerName: officer.trim() || undefined,
        discrepancyNote: discrepancy.trim() || undefined,
        documentUrls: docUrl.trim() ? [docUrl.trim()] : undefined,
      }),
    );

  const next = h ? (HANDOVER_NEXT[h.status] ?? []) : [];
  const open = h ? OPEN_HANDOVER.includes(h.status) : false;
  const canVerify = h ? ["RECEIVED", "DISPUTED", "IN_TRANSIT", "SCHEDULED"].includes(h.status) : false;
  // The server refuses "Scheduled" without a delivery date; keep the button off until one is set.
  const needsDate = (s: HandoverStatus) => s === "SCHEDULED" && !scheduledFor && !h?.scheduledFor;
  // Scale weights: each between 0 and the declared amount, and something must actually have arrived.
  const receivedValid = h
    ? h.materials.every((m) => {
        const v = Number(received[m.material]);
        return received[m.material] !== "" && Number.isFinite(v) && v >= 0 && v <= m.weightKg;
      }) && h.materials.some((m) => Number(received[m.material]) > 0)
    : false;
  const docUrlValid = docUrl.trim() === "" || docUrl.trim().startsWith("https://");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

  return (
    <Modal title={L("হস্তান্তরের বিবরণ", "Handover details")} onClose={onClose} footer={<SecondaryButton onClick={onClose}>{L("বন্ধ করুন", "Close")}</SecondaryButton>}>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!h ? (
        error ? null : <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={h.status === "ACCEPTED" || h.status === "CLOSED" ? "green" : h.status === "REJECTED" || h.status === "DISPUTED" ? "red" : "amber"}>
              {statusLabel(h.status)}
            </Badge>
            <span className="text-body-sm text-neutral-600">#{h.id.slice(-6).toUpperCase()} · {f.date(h.createdAt)}</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-body-sm">
            <div>
              <dt className="text-neutral-600">{L("কালেক্টর", "Collector")}</dt>
              <dd className="font-semibold">
                {collectorDetailsShared && h.collector.fullName ? h.collector.fullName : L("কালেক্টরের তথ্য শেয়ার করা নেই", "Collector details not shared")}
              </dd>
              <dd className="text-neutral-600">{h.collector.collectorProfile?.serviceArea ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-neutral-600">{L("ঘোষিত ওজন", "Declared weight")}</dt>
              <dd className="font-semibold tabular-nums">{f.kg(h.totalWeightKg)}</dd>
              {h.receivedWeightKg != null && (
                <dd className="text-neutral-700 tabular-nums">{L("গৃহীত", "Received")}: {f.kg(h.receivedWeightKg)}</dd>
              )}
            </div>
            <div className="col-span-2">
              <dt className="text-neutral-600">{L("মাল", "Materials")}</dt>
              <dd>{h.materials.map((m) => `${mat(m.material)} ${f.kg(m.weightKg)}`).join(" · ")}</dd>
            </div>
            {h.facility && (
              <div className="col-span-2">
                <dt className="text-neutral-600">{L("গ্রহণকারী কেন্দ্র", "Receiving facility")}</dt>
                <dd className="font-semibold">{h.facility.name}</dd>
                <dd className="text-neutral-600">{h.facility.address}</dd>
              </div>
            )}
            {h.scheduledFor && (
              <div>
                <dt className="text-neutral-600">{L("নির্ধারিত দিন", "Scheduled for")}</dt>
                <dd className="font-semibold">{f.date(h.scheduledFor)}</dd>
              </div>
            )}
            {h.discrepancyNote && (
              <div className="col-span-2">
                <dt className="text-neutral-600">{L("অমিল", "Discrepancy")}</dt>
                <dd>{h.discrepancyNote}</dd>
              </div>
            )}
          </dl>

          {open && (
            <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-3">
              <p className="font-semibold">{L("পরের ধাপ", "Next step")}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={L("গ্রহণকারী কেন্দ্র", "Receiving facility")}>
                  <Select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
                    <option value="">-</option>
                    {facilities.map((x) => (
                      <option key={x.id} value={x.id}>{x.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label={L("কার্যক্রম", "Programme")}>
                  <Select value={programId} onChange={(e) => setProgramId(e.target.value)}>
                    <option value="">-</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </Select>
                </Field>
                {next.includes("SCHEDULED") && (
                  <Field label={L("পৌঁছানোর দিন", "Delivery date")}>
                    <TextInput type="date" min={today} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
                  </Field>
                )}
              </div>
              <Field label={L("নোট (ইচ্ছা হলে)", "Note (optional)")}>
                <TextInput value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <div className="flex flex-wrap gap-2">
                {next.map((s) => (
                  <SecondaryButton key={s} disabled={busy || needsDate(s)} title={needsDate(s) ? L("আগে পৌঁছানোর দিন বাছুন", "Choose a delivery date first") : undefined} onClick={() => void move(s)}>
                    → {statusLabel(s)}
                  </SecondaryButton>
                ))}
              </div>
            </div>
          )}

          {canVerify && (
            <div className="flex flex-col gap-3 rounded-xl border-2 border-primary-200 bg-primary-50/40 p-3">
              <p className="font-semibold">{L("গ্রহণ নিশ্চিত করুন (দাঁড়িপাল্লার ওজন)", "Confirm receipt (scale weights)")}</p>
              {h.materials.map((m) => (
                <Field key={m.material} label={`${mat(m.material)} (${L("ঘোষিত", "declared")} ${f.kg(m.weightKg)})`}>
                  <TextInput
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={m.weightKg}
                    step="0.1"
                    value={received[m.material] ?? ""}
                    onChange={(e) => setReceived((r) => ({ ...r, [m.material]: e.target.value }))}
                  />
                </Field>
              ))}
              <Field label={L("গ্রহণকারী কর্মকর্তা", "Receiving officer")}>
                <TextInput value={officer} maxLength={120} onChange={(e) => setOfficer(e.target.value)} />
              </Field>
              <Field label={L("অমিল থাকলে লিখুন", "Discrepancies, if any")}>
                <TextArea value={discrepancy} maxLength={500} onChange={(e) => setDiscrepancy(e.target.value)} />
              </Field>
              <Field label={L("নথির লিংক (https)", "Document link (https)")} hint={L("যেমন চালান বা গ্রহণপত্রের স্ক্যান।", "e.g. a scanned delivery note or receipt.")}>
                <TextInput type="url" value={docUrl} maxLength={500} onChange={(e) => setDocUrl(e.target.value)} placeholder="https://" />
              </Field>
              <PrimaryButton disabled={busy || !receivedValid || !docUrlValid} onClick={() => void verify()}>
                {busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("গ্রহণ ও যাচাই নিশ্চিত করুন", "Confirm receipt & verify")}
              </PrimaryButton>
            </div>
          )}

          <div>
            <p className="mb-2 font-semibold">{L("হস্তান্তরের ইতিহাস", "Transfer history")}</p>
            {h.events.length === 0 ? (
              <p className="text-body-sm text-neutral-600">{L("এখনো কোনো ধাপ রেকর্ড হয়নি।", "No steps recorded yet.")}</p>
            ) : (
              <ol className="flex flex-col gap-2 border-l-2 border-neutral-200 pl-4">
                {h.events.map((e) => (
                  <li key={e.id} className="text-body-sm">
                    <span className="font-semibold">{statusLabel(e.status)}</span>
                    <span className="text-neutral-600"> · {f.date(e.createdAt)}</span>
                    {e.note && <p className="text-neutral-700">{e.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
