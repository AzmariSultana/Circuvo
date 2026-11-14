"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Empty, Panel, SecondaryButton, Stat, errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
import { getDealerReports, type DealerReports } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

function csvCell(v: string | number) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Purchase volume, spend, material mix and supplier activity for the last 6 months (verified purchases only). */
export default function DealerReportsPage() {
  const L = useL();
  const f = useFormat();
  const mat = useMaterialLabel();
  const [data, setData] = React.useState<DealerReports | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    getDealerReports()
      .then(setData)
      .catch((e) => setError(errorText(e, L)));
  }, [L]);

  const totals = React.useMemo(() => {
    const m = data?.months ?? [];
    return { kg: m.reduce((a, x) => a + x.kg, 0), bdt: m.reduce((a, x) => a + x.bdt, 0), purchases: m.reduce((a, x) => a + x.purchases, 0) };
  }, [data]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["month", "kg", "bdt", "purchases", "active_suppliers"],
      ...data.months.map((m) => [m.month, m.kg, m.bdt, m.purchases, m.activeSuppliers]),
      [],
      ["material", "kg", "bdt"],
      ...data.materials.map((m) => [m.material, m.kg, m.bdt]),
    ];
    const blob = new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `circuvo-purchases-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const chart = (data?.months ?? []).map((m) => ({ label: f.month(m.month), kg: m.kg, bdt: m.bdt }));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6">
      <PageHeader
        title={L("রিপোর্ট", "Reports")}
        subtitle={L("শেষ ৬ মাসের যাচাই করা কেনা। শুধু কেনার হিসাব — রিসাইক্লিং বা উৎপাদনের দাবি নয়।", "Verified purchases over the last 6 months. Purchases only — no recycling or production claims.")}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label={L("মোট কেনা", "Total purchased")} value={f.kg(totals.kg)} />
        <Stat label={L("মোট খরচ", "Total spend")} value={f.taka(totals.bdt)} />
        <Stat label={L("লেনদেন", "Purchases")} value={f.num(totals.purchases)} />
      </div>
      <Panel title={L("মাসিক কেনা (কেজি)", "Monthly volume (kg)")} action={<SecondaryButton onClick={exportCsv} disabled={!data}>CSV</SecondaryButton>}>
        {data && totals.purchases === 0 ? (
          <Empty>{L("এই সময়ে কোনো যাচাই করা কেনা নেই।", "No verified purchases in this period.")}</Empty>
        ) : (
          <div className="h-64" role="img" aria-label={L("মাসিক কেনার চার্ট", "Monthly purchase chart")}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: unknown, name: unknown) => (name === "kg" ? f.kg(Number(v)) : f.taka(Number(v)))} />
                <Bar dataKey="kg" fill="#147D64" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title={L("জিনিস অনুযায়ী", "By material")}>
          {(data?.materials ?? []).length === 0 ? (
            <Empty>{L("কোনো তথ্য নেই।", "No data.")}</Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {data!.materials.map((m) => (
                <li key={m.material} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-2 text-[14px]">
                  <span className="font-semibold">{mat(m.material)}</span>
                  <span className="tabular-nums text-neutral-700">{f.kg(m.kg)} · {f.taka(m.bdt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={L("সরবরাহকারীর কার্যক্রম", "Supplier activity")}>
          <ul className="flex flex-col gap-2">
            {(data?.months ?? []).map((m) => (
              <li key={m.month} className="flex items-center justify-between border-b border-neutral-100 pb-2 text-[14px]">
                <span>{f.month(m.month)}</span>
                <span className="tabular-nums text-neutral-700">
                  {L(`${f.num(m.activeSuppliers)} জন সক্রিয় · ${f.num(m.purchases)}টি কেনা · ${f.taka(m.bdt)}`, `${m.activeSuppliers} active · ${m.purchases} purchases · ${f.taka(m.bdt)}`)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
