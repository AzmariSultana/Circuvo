"use client";

import * as React from "react";
import { ClipboardCheck, Phone } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";
import { Modal, PrimaryButton, SecondaryButton, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { getDealerTransactions, rejectDealerTransaction, type DealerTransactionItem } from "@/lib/api/dealers";
import { verifyDealerDelivery, type MaterialGrade } from "@/lib/api/launch";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const FILTERS = ["ALL", "PENDING", "ACCEPTED", "REJECTED"] as const;
type Filter = (typeof FILTERS)[number];
const LIST_PREVIEW = 8;

export default function DealerTransactionsPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [transactions, setTransactions] = React.useState<DealerTransactionItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<Filter>("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState<DealerTransactionItem | null>(null);
  const [declining, setDeclining] = React.useState<DealerTransactionItem | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const statusLabel = (s: string) =>
    ({
      ALL: L("সব", "All"),
      PENDING: L("অপেক্ষমাণ", "Pending"),
      ACCEPTED: L("সম্পন্ন", "Completed"),
      REJECTED: L("ফিরিয়ে দেওয়া", "Declined"),
    })[s] ?? s;

  // Load everything once (the server caps it at 100) and filter here, so each filter can show its count.
  const loadTx = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getDealerTransactions();
      setTransactions(res.transactions ?? []);
    } catch (err: unknown) {
      setError(errorText(err, L));
    } finally {
      setIsLoading(false);
    }
  }, [L]);

  React.useEffect(() => {
    void loadTx();
  }, [loadTx]);

  const handleReject = async (tx: DealerTransactionItem) => {
    const id = tx.id;
    setDeclining(null);
    setBusyId(id);
    try {
      await rejectDealerTransaction(
        id,
        tx.initiatedBy === "DEALER"
          ? L("ডিলার প্রস্তাব তুলে নিয়েছেন", "Offer withdrawn by the dealer")
          : L("ওজন যাচাইয়ের সময় ফিরিয়ে দেওয়া হয়েছে", "Declined during weight verification"),
      );
      await loadTx();
    } catch (err: unknown) {
      setError(errorText(err, L));
    } finally {
      setBusyId(null);
    }
  };

  const counts = React.useMemo(() => {
    const c: Record<Filter, number> = { ALL: transactions.length, PENDING: 0, ACCEPTED: 0, REJECTED: 0 };
    for (const tx of transactions) c[tx.status] += 1;
    return c;
  }, [transactions]);
  const filtered = statusFilter === "ALL" ? transactions : transactions.filter((tx) => tx.status === statusFilter);
  const visible = showAll ? filtered : filtered.slice(0, LIST_PREVIEW);
  const totalBdt = filtered.filter((tx) => tx.status === "ACCEPTED").reduce((sum, tx) => sum + tx.totalAmountBdt, 0);

  const pillClass = (s: DealerTransactionItem["status"]) =>
    s === "ACCEPTED" ? "bg-[#EAF7F0] text-[#147D64]" : s === "REJECTED" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("কেনার অনুরোধ", "Purchase requests")}</h1>
          <p className={portalType.pageIntro}>
            {L("কালেক্টরদের বিক্রি আর আপনার দেওয়া প্রস্তাব এক জায়গায়। মাল পৌঁছালে ওজন মিলিয়ে কেনা শেষ করুন।", "Collector sales and your own offers in one place. Weigh each delivery to complete the purchase.")}
          </p>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <div className="flex flex-wrap gap-2" role="group" aria-label={L("অবস্থা অনুযায়ী দেখুন", "Filter by status")}>
        {FILTERS.map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatusFilter(st);
                setShowAll(false);
              }}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-colors",
                active ? "bg-[#147D64] text-white" : "border border-[#DFECE5] bg-white text-neutral-700 hover:bg-[#F4FBF7]",
              )}
            >
              {statusLabel(st)}
              <span className={cn("text-caption tabular-nums", active ? "text-white/80" : "text-neutral-400")}>{f.num(counts[st])}</span>
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className={portalType.sectionTitle}>{statusFilter === "ALL" ? L("সব অনুরোধ", "All requests") : statusLabel(statusFilter)}</h2>
          <p className={portalType.sectionIntro}>
            {statusFilter === "ACCEPTED" || statusFilter === "ALL"
              ? L(`${f.num(filtered.length)}টি · সম্পন্ন কেনা ${f.taka(totalBdt)}`, `${f.num(filtered.length)} ${filtered.length === 1 ? "request" : "requests"} · ${f.taka(totalBdt)} completed`)
              : L(`${f.num(filtered.length)}টি`, `${f.num(filtered.length)} ${filtered.length === 1 ? "request" : "requests"}`)}
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
            <ClipboardCheck className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
            <p className="text-body-sm text-neutral-500">
              {statusFilter === "ALL"
                ? L("এখনো কোনো অনুরোধ নেই। কালেক্টর আপনাকে বিক্রি করলে বা আপনি প্রস্তাব দিলে এখানে দেখাবে।", "No requests yet. They show here when a collector sells to you or you make an offer.")
                : L("এই তালিকায় এখন কিছু নেই।", "Nothing here right now.")}
            </p>
          </div>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-neutral-100">
              {visible.map((tx) => {
                const ownOffer = tx.initiatedBy === "DEALER";
                const waitingCollector = ownOffer && tx.status === "PENDING" && !tx.collectorAgreedAt;
                const shown = Array.isArray(tx.receivedMaterials ?? tx.materials) ? (tx.receivedMaterials ?? tx.materials) : [];
                return (
                  <li key={tx.id} className="flex flex-col gap-3 px-5 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm font-semibold text-neutral-900">{tx.collector?.fullName || L("কালেক্টর", "Collector")}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", pillClass(tx.status))}>{statusLabel(tx.status)}</span>
                        {ownOffer && <span className="rounded-full bg-[#EAF2FD] px-2 py-0.5 text-caption font-semibold text-[#1D5B9E]">{L("আপনার প্রস্তাব", "Your offer")}</span>}
                        {tx.paidAt && <span className="rounded-full bg-[#EAF7F0] px-2 py-0.5 text-caption font-semibold text-[#147D64]">{L("পরিশোধিত", "Paid")}</span>}
                      </p>
                      <p className="mt-0.5 text-caption text-neutral-500">
                        {f.date(tx.createdAt)}
                        {waitingCollector && <span className="text-warning-700"> · {L("কালেক্টরের সম্মতির অপেক্ষায়", "Waiting for the collector to agree")}</span>}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                        {shown.map((m) => (
                          <span key={m.material} className="inline-flex items-center gap-1 rounded-full bg-[#F4FBF7] py-0.5 pl-1.5 pr-2.5 text-caption text-neutral-600">
                            <MaterialCategorySticker category={m.material} className="h-4 w-5 shrink-0" />
                            {mat(m.material)}
                            <span className="font-semibold tabular-nums text-neutral-800">{f.kg(m.weightKg)}</span>
                            <span className="tabular-nums">× {f.taka(m.pricePerKg)}</span>
                            {"grade" in m && m.grade ? <span>· {L("গ্রেড", "Grade")} {m.grade}</span> : null}
                          </span>
                        ))}
                      </div>
                      {tx.notes && <p className="mt-1 text-caption text-neutral-500">{L("নোট", "Note")}: {tx.notes}</p>}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 lg:justify-end">
                      <div className="lg:text-right">
                        <p className="text-body-sm font-bold tabular-nums text-neutral-900">{f.taka(tx.totalAmountBdt)}</p>
                        <p className="text-caption tabular-nums text-neutral-500">{f.kg(tx.receivedWeightKg ?? tx.totalWeightKg)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {tx.collector?.phone && (
                          <a
                            href={`tel:${tx.collector.phone}`}
                            title={tx.collector.phone}
                            aria-label={L("কালেক্টরকে কল করুন", "Call the collector")}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition-colors hover:border-[#147D64] hover:text-[#147D64]"
                          >
                            <Phone className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                        {tx.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === tx.id}
                              onClick={() => setDeclining(tx)}
                              className="inline-flex min-h-[36px] items-center rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                            >
                              {ownOffer ? L("বাতিল", "Withdraw") : L("ফিরিয়ে দিন", "Decline")}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === tx.id || waitingCollector}
                              onClick={() => setVerifying(tx)}
                              className="inline-flex min-h-[36px] items-center rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:bg-neutral-100 disabled:text-neutral-400"
                            >
                              {L("ওজন করুন", "Weigh")}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {filtered.length > LIST_PREVIEW ? (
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

      {declining && (
        <Modal
          title={declining.initiatedBy === "DEALER" ? L("প্রস্তাব তুলে নেবেন?", "Withdraw this offer?") : L("বিক্রি ফিরিয়ে দেবেন?", "Decline this sale?")}
          onClose={() => setDeclining(null)}
          footer={
            <>
              <SecondaryButton onClick={() => setDeclining(null)}>{L("না, রাখুন", "No, keep it")}</SecondaryButton>
              <PrimaryButton onClick={() => void handleReject(declining)} className="bg-error-700 hover:bg-error-700">
                {declining.initiatedBy === "DEALER" ? L("প্রস্তাব তুলে নিন", "Withdraw offer") : L("ফিরিয়ে দিন", "Decline")}
              </PrimaryButton>
            </>
          }
        >
          <p className="text-body-sm text-neutral-700">
            {L(
              `${declining.collector?.fullName || "কালেক্টর"} · ${f.kg(declining.totalWeightKg)} · ${f.taka(declining.totalAmountBdt)}। এটি আর ফেরানো যাবে না; কালেক্টরকে জানানো হবে।`,
              `${declining.collector?.fullName || "Collector"} · ${f.kg(declining.totalWeightKg)} · ${f.taka(declining.totalAmountBdt)}. This can't be undone; the collector will be notified.`,
            )}
          </p>
        </Modal>
      )}

      {verifying && (
        <VerifyModal
          tx={verifying}
          onClose={() => setVerifying(null)}
          onDone={() => {
            setVerifying(null);
            void loadTx();
          }}
        />
      )}
    </div>
  );
}

/** Record what actually arrived (kg and grade per material) and whether it was paid. Price per kg stays as agreed. */
function VerifyModal({ tx, onClose, onDone }: { tx: DealerTransactionItem; onClose: () => void; onDone: () => void }) {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [rows, setRows] = React.useState(() =>
    tx.materials.map((m) => ({ material: m.material, offered: m.weightKg, rate: m.pricePerKg, weight: String(m.weightKg), grade: "" as MaterialGrade | "" })),
  );
  const [paid, setPaid] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const total = rows.reduce((a, r) => a + Math.min(Number(r.weight) || 0, r.offered) * r.rate, 0);
  const tooMuch = rows.some((r) => Number(r.weight) > r.offered);
  const badWeight = rows.some((r) => r.weight.trim() !== "" && !(Number(r.weight) >= 0));
  const nothingReceived = !rows.some((r) => Number(r.weight) > 0);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyDealerDelivery(tx.id, {
        receivedMaterials: rows.map((r) => ({ material: r.material, weightKg: Number(r.weight) || 0, ...(r.grade ? { grade: r.grade } : {}) })),
        paid,
      });
      onDone();
    } catch (e) {
      setError(errorText(e, L));
      setBusy(false);
    }
  };

  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const cell =
    "h-10 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-body-sm text-neutral-900 outline-none transition-colors focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15";
  const grid = "grid grid-cols-[minmax(0,1fr)_72px_56px_64px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_84px_64px_72px]";

  return (
    <Modal
      title={L(`ওজন যাচাই · ${tx.collector?.fullName || "কালেক্টর"}`, `Weigh delivery · ${tx.collector?.fullName || "Collector"}`)}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={busy || tooMuch || badWeight || nothingReceived} onClick={() => void submit()}>
            {busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("গ্রহণ করুন", "Accept")}
          </PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <p className="text-body-sm text-neutral-600">
        {L("পাল্লায় যা পেলেন তা লিখুন। প্রস্তাবের চেয়ে বেশি লেখা যাবে না; কেজিপ্রতি দাম আগের মতোই থাকবে।", "Enter what your scale shows. It can't be more than offered; the price per kg stays as agreed.")}
      </p>

      <div className="overflow-hidden rounded-xl border border-neutral-200">
        <div className={cn(grid, "bg-neutral-50 px-3 py-2 text-caption font-semibold text-neutral-500")}>
          <span>{L("মাল", "Material")}</span>
          <span className="text-right">{L("পাওয়া কেজি", "Received kg")}</span>
          <span>{L("গ্রেড", "Grade")}</span>
          <span className="text-right">{L("দাম", "Amount")}</span>
        </div>
        <ul className="divide-y divide-neutral-100">
          {rows.map((r, i) => {
            const over = Number(r.weight) > r.offered;
            const sub = Math.min(Number(r.weight) || 0, r.offered) * r.rate;
            return (
              <li key={r.material} className={cn(grid, "px-3 py-2.5")}>
                <div className="flex min-w-0 items-center gap-2">
                  <MaterialCategorySticker category={r.material} className="hidden h-6 w-7 shrink-0 sm:block" />
                  <div className="min-w-0">
                    <p className="truncate text-body-sm font-semibold text-neutral-900">{mat(r.material)}</p>
                    <p className="text-caption tabular-nums text-neutral-500">
                      {L("প্রস্তাব", "Offered")} {f.kg(r.offered)} × {f.taka(r.rate)}
                    </p>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={r.offered}
                  step="0.1"
                  aria-label={L(`${mat(r.material)}: পাওয়া কেজি`, `${mat(r.material)}: received kg`)}
                  value={r.weight}
                  onChange={(e) => setRow(i, { weight: e.target.value })}
                  className={cn(cell, "text-right tabular-nums", over && "border-error-500 focus:border-error-500 focus:ring-error-500/15")}
                />
                <select
                  aria-label={L(`${mat(r.material)}: গ্রেড`, `${mat(r.material)}: grade`)}
                  title={L("A পরিষ্কার ও আলাদা · B সাধারণ · C ময়লা বা মিশ্র", "A clean & sorted · B normal · C dirty or mixed")}
                  value={r.grade}
                  onChange={(e) => setRow(i, { grade: e.target.value as MaterialGrade | "" })}
                  className={cn(cell, "px-1.5")}
                >
                  <option value="">-</option>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                </select>
                <span className={cn("text-right text-body-sm tabular-nums", sub > 0 ? "font-semibold text-neutral-900" : "text-neutral-400")}>{f.taka(sub)}</span>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-neutral-200 bg-[#F4FBF7] px-3 py-2.5">
          <span className="text-body-sm font-semibold text-neutral-700">{L("মোট", "Total")}</span>
          <span className="text-body font-bold tabular-nums text-[#147D64]">{f.taka(total)}</span>
        </div>
      </div>

      <p className="text-caption text-neutral-500">{L("গ্রেড: A পরিষ্কার ও আলাদা · B সাধারণ · C ময়লা বা মিশ্র", "Grade: A clean & sorted · B normal · C dirty or mixed")}</p>

      {tooMuch && <p className="text-body-sm text-error-700">{L("প্রস্তাবের চেয়ে বেশি ওজন লেখা যাবে না।", "The received weight can't be more than offered.")}</p>}
      {badWeight && <p className="text-body-sm text-error-700">{L("ওজন শূন্য বা তার বেশি হতে হবে।", "Weight must be zero or more.")}</p>}
      {!tooMuch && !badWeight && nothingReceived && (
        <p className="text-body-sm text-warning-700">
          {L("অন্তত একটি মালের ওজন লিখুন। কিছুই না এলে বিক্রিটি ফিরিয়ে দিন।", "Enter the weight of at least one material. If nothing arrived, decline the sale instead.")}
        </p>
      )}

      <label className="flex min-h-[44px] items-center gap-3 text-body-sm text-neutral-800">
        <input type="checkbox" className="h-5 w-5 accent-[#147D64]" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
        {L("কালেক্টরকে টাকা দেওয়া হয়েছে", "I have paid the collector")}
      </label>
    </Modal>
  );
}
