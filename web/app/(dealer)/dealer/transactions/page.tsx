"use client";

import * as React from "react";
import { CheckCircle2, Clock, Phone, XCircle } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { Badge, Field, Modal, PrimaryButton, SecondaryButton, Select, TextInput, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { getDealerTransactions, rejectDealerTransaction, type DealerTransactionItem } from "@/lib/api/dealers";
import { verifyDealerDelivery, type MaterialGrade } from "@/lib/api/launch";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const FILTERS = ["ALL", "PENDING", "ACCEPTED", "REJECTED"] as const;

export default function DealerTransactionsPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [transactions, setTransactions] = React.useState<DealerTransactionItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<(typeof FILTERS)[number]>("ALL");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState<DealerTransactionItem | null>(null);

  const statusLabel = (s: string) =>
    ({ ALL: L("সব", "All"), PENDING: L("অপেক্ষমাণ", "Pending"), ACCEPTED: L("সম্পন্ন", "Completed"), REJECTED: L("ফিরিয়ে দেওয়া", "Declined") })[s] ?? s;

  const loadTx = React.useCallback(
    async (status: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await getDealerTransactions(status);
        setTransactions(res.transactions ?? []);
      } catch (err: unknown) {
        setError(errorText(err, L));
      } finally {
        setIsLoading(false);
      }
    },
    [L],
  );

  React.useEffect(() => {
    void loadTx(statusFilter);
  }, [statusFilter, loadTx]);

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await rejectDealerTransaction(id, L("ওজন যাচাইয়ের সময় ফিরিয়ে দেওয়া হয়েছে", "Declined during weight verification"));
      await loadTx(statusFilter);
    } catch (err: unknown) {
      setError(errorText(err, L));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="max-w-2xl">
          <h1 className="font-heading text-h1 font-bold text-neutral-900">{L("কেনার অনুরোধ ও হিসাব", "Purchase requests & ledger")}</h1>
          <p className="mt-1 text-body-sm text-neutral-600">
            {L("মাল পৌঁছালে ওজন যাচাই করে কেনা শেষ করুন। আপনার নিজের দেওয়া প্রস্তাবও এখানে দেখাবে।", "Verify weight on delivery to complete a purchase. Offers you made appear here too.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "min-h-[40px] rounded-xl px-4 text-caption font-semibold transition-colors",
                statusFilter === st ? "bg-primary-600 text-white" : "border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100",
              )}
            >
              {statusLabel(st)}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="space-y-4 p-6 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-neutral-500">{L("এই ফিল্টারে কোনো লেনদেন নেই।", "No transactions found for the selected filter.")}</div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {transactions.map((tx) => {
              const ownOffer = tx.initiatedBy === "DEALER";
              const waitingCollector = ownOffer && tx.status === "PENDING" && !tx.collectorAgreedAt;
              const shown = tx.receivedMaterials ?? tx.materials;
              return (
                <div key={tx.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-body font-bold text-neutral-900">{tx.collector?.fullName || L("কালেক্টর", "Collector")}</span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-3 py-1 text-caption font-bold",
                          tx.status === "ACCEPTED" ? "bg-primary-50 text-primary-700" : tx.status === "REJECTED" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700",
                        )}
                      >
                        {tx.status === "ACCEPTED" && <CheckCircle2 className="h-3 w-3" aria-hidden />}
                        {tx.status === "PENDING" && <Clock className="h-3 w-3" aria-hidden />}
                        {tx.status === "REJECTED" && <XCircle className="h-3 w-3" aria-hidden />}
                        {statusLabel(tx.status)}
                      </span>
                      {ownOffer && <Badge tone="blue">{L("আপনার প্রস্তাব", "Your offer")}</Badge>}
                      {tx.paidAt && <Badge tone="green">{L("পরিশোধিত", "Paid")}</Badge>}
                      {tx.collector?.phone && (
                        <a href={`tel:${tx.collector.phone}`} className="inline-flex items-center gap-1 text-caption text-neutral-600 tabular-nums">
                          <Phone className="h-3 w-3" aria-hidden />
                          {tx.collector.phone}
                        </a>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {Array.isArray(shown) &&
                        shown.map((m) => (
                          <span key={m.material} className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEFE4] bg-[#F4FBF7] px-2.5 py-1 text-caption font-semibold text-neutral-800">
                            <MaterialCategorySticker category={m.material} className="h-4 w-4 shrink-0" />
                            <span>
                              {mat(m.material)}: {f.kg(m.weightKg)} × ৳{f.num(m.pricePerKg)}
                              {"grade" in m && m.grade ? ` · ${L("গ্রেড", "Grade")} ${m.grade}` : ""}
                            </span>
                          </span>
                        ))}
                    </div>
                    {waitingCollector && <p className="text-caption text-warning-800">{L("কালেক্টরের সম্মতির অপেক্ষায়।", "Waiting for the collector to agree.")}</p>}
                    {tx.notes && <p className="text-caption italic text-neutral-500">{L("নোট", "Note")}: “{tx.notes}”</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-left sm:text-right">
                      <span className="block text-data-lg font-bold tabular-nums text-primary-700">{f.taka(tx.totalAmountBdt)}</span>
                      <span className="text-caption tabular-nums text-neutral-500">{f.kg(tx.receivedWeightKg ?? tx.totalWeightKg)}</span>
                    </div>
                    {tx.status === "PENDING" && (
                      <div className="flex items-center gap-2">
                        <PrimaryButton disabled={busyId === tx.id || waitingCollector} onClick={() => setVerifying(tx)}>
                          {L("ওজন যাচাই ও গ্রহণ", "Verify & accept")}
                        </PrimaryButton>
                        <SecondaryButton disabled={busyId === tx.id} onClick={() => void handleReject(tx.id)}>
                          {ownOffer ? L("প্রস্তাব বাতিল", "Withdraw") : L("ফিরিয়ে দিন", "Decline")}
                        </SecondaryButton>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {verifying && (
        <VerifyModal
          tx={verifying}
          onClose={() => setVerifying(null)}
          onDone={() => {
            setVerifying(null);
            void loadTx(statusFilter);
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

  return (
    <Modal
      title={L("ওজন যাচাই করে গ্রহণ", "Verify delivery")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={busy} onClick={() => void submit()}>
            {busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : `${L("গ্রহণ", "Accept")} · ${f.taka(total)}`}
          </PrimaryButton>
        </>
      }
    >
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <p className="text-[14px] text-neutral-600">
        {L("পাল্লায় যা পেলেন তা লিখুন। প্রস্তাবের চেয়ে বেশি লেখা যাবে না; দাম কেজিপ্রতি আগের মতোই।", "Enter what your scale shows. It can't exceed the offered weight; the price per kg stays as agreed.")}
      </p>
      {rows.map((r, i) => (
        <div key={r.material} className="grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 p-3">
          <p className="col-span-2 font-semibold">
            {mat(r.material)} <span className="font-normal text-neutral-600">· {L("প্রস্তাব", "offered")} {f.kg(r.offered)} × ৳{f.num(r.rate)}</span>
          </p>
          <Field label={L("পাওয়া ওজন (কেজি)", "Received (kg)")}>
            <TextInput
              type="number"
              inputMode="decimal"
              min={0}
              max={r.offered}
              step="0.1"
              value={r.weight}
              onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)))}
            />
          </Field>
          <Field label={L("গ্রেড", "Grade")}>
            <Select value={r.grade} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, grade: e.target.value as MaterialGrade | "" } : x)))}>
              <option value="">—</option>
              <option value="A">{L("A · পরিষ্কার ও আলাদা", "A · clean & sorted")}</option>
              <option value="B">{L("B · সাধারণ", "B · normal")}</option>
              <option value="C">{L("C · ময়লা/মিশ্র", "C · dirty/mixed")}</option>
            </Select>
          </Field>
        </div>
      ))}
      <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
        <input type="checkbox" className="h-5 w-5 accent-primary-700" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
        {L("কালেক্টরকে টাকা দেওয়া হয়েছে", "I have paid the collector")}
      </label>
    </Modal>
  );
}
