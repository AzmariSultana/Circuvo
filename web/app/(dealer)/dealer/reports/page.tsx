"use client";

import * as React from "react";
import { BarChart3, Download, Eye, Printer, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";
import { errorText, useFormat, useMaterialLabel } from "@/components/staff/StaffUI";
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
  const [viewing, setViewing] = React.useState(false);

  React.useEffect(() => {
    getDealerReports()
      .then(setData)
      .catch((e) => setError(errorText(e, L)));
  }, [L]);

  const totals = React.useMemo(() => {
    const m = data?.months ?? [];
    return { kg: m.reduce((a, x) => a + x.kg, 0), bdt: m.reduce((a, x) => a + x.bdt, 0), purchases: m.reduce((a, x) => a + x.purchases, 0) };
  }, [data]);
  const hasData = totals.purchases > 0;
  const materials = [...(data?.materials ?? [])].sort((a, b) => b.kg - a.kg);
  const maxMaterialKg = materials[0]?.kg ?? 0;

  const periodLabel = (() => {
    const m = data?.months ?? [];
    return m.length ? `${f.month(m[0].month)} – ${f.month(m[m.length - 1].month)}` : "";
  })();

  // A spreadsheet file (opens in Excel or Google Sheets). The BOM makes Excel read Bangla and ৳ correctly.
  const exportCsv = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      [L("সার্কুভো কেনার রিপোর্ট", "Circuvo purchase report"), periodLabel],
      [],
      [L("মাস", "Month"), L("ওজন (কেজি)", "Weight (kg)"), L("খরচ (টাকা)", "Spent (BDT)"), L("কেনা", "Purchases"), L("সক্রিয় সরবরাহকারী", "Active suppliers")],
      ...data.months.map((m) => [m.month, m.kg, m.bdt, m.purchases, m.activeSuppliers]),
      [L("মোট", "Total"), totals.kg, totals.bdt, totals.purchases, ""],
      [],
      [L("মাল", "Material"), L("ওজন (কেজি)", "Weight (kg)"), L("খরচ (টাকা)", "Spent (BDT)")],
      ...materials.map((m) => [mat(m.material), m.kg, m.bdt]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `circuvo-purchases-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const chart = (data?.months ?? []).map((m) => ({ label: f.month(m.month), kg: m.kg }));

  const kpis = [
    { key: "kg", label: L("মোট কেনা", "Total bought"), value: f.kg(totals.kg) },
    { key: "bdt", label: L("মোট খরচ", "Total spent"), value: f.taka(totals.bdt) },
    { key: "count", label: L("কেনা", "Purchases"), value: f.num(totals.purchases) },
    { key: "avg", label: L("গড় দর", "Average rate"), value: totals.kg > 0 ? `${f.taka(totals.bdt / totals.kg)}/${L("কেজি", "kg")}` : "–" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{L("রিপোর্ট", "Reports")}</h1>
            <p className={portalType.pageIntro}>
              {L("শেষ ৬ মাসের যাচাই করা কেনা। শুধু কেনার হিসাব, রিসাইক্লিং বা উৎপাদনের দাবি নয়।", "Verified purchases over the last 6 months. Purchases only, no recycling or production claims.")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewing(true)}
              disabled={!data}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:opacity-50"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              {L("রিপোর্ট দেখুন", "View report")}
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={!data}
              title={L("এক্সেল বা গুগল শিটে খোলার ফাইল", "A spreadsheet file for Excel or Google Sheets")}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#C5E3D4] bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-[#F4FBF7] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
              {L("ডাউনলোড", "Download")}
            </button>
          </div>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section
        aria-label={L("মূল হিসাব", "Key numbers")}
        className="grid grid-cols-2 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:grid-cols-4"
      >
        {kpis.map((k, i) => (
          <div
            key={k.key}
            className={[
              "px-5 py-5 sm:px-6",
              i % 2 === 0 ? "border-r border-neutral-100" : "",
              i < 2 ? "border-b border-neutral-100 lg:border-b-0" : "",
              i === 1 ? "lg:border-r" : "",
            ].join(" ")}
          >
            <p className={portalType.statLabel}>{k.label}</p>
            {data === null && !error ? (
              <div className="mt-2 h-7 w-24 animate-pulse rounded bg-neutral-200" />
            ) : (
              <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
            )}
          </div>
        ))}
      </section>

      {/* Nothing to chart until the report loads (or if it failed: the error banner says why). */}
      {!data ? null : !hasData ? (
        <section className="flex items-center gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <BarChart3 className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
          <p className="text-body-sm text-neutral-500">
            {L("শেষ ৬ মাসে কোনো যাচাই করা কেনা নেই। প্রথম কেনার পর মাস আর মাল অনুযায়ী হিসাব এখানে দেখাবে।", "No verified purchases in the last 6 months. Monthly and per-material totals show here after your first purchase.")}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Month by month: the chart and the same months as rows (with supplier activity) */}
          <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:col-span-8">
            <div className="px-5 pt-5 sm:px-6 sm:pt-6">
              <h2 className={portalType.sectionTitle}>{L("মাসিক কেনা", "Month by month")}</h2>
              <p className={portalType.sectionIntro}>{L("প্রতি মাসে কেনা ওজন, খরচ আর সক্রিয় সরবরাহকারী", "Weight bought, spend and active suppliers each month")}</p>
            </div>
            <div className="mt-4 h-[200px] px-3 sm:px-4" role="img" aria-label={L("মাসিক কেনার চার্ট", "Monthly purchase chart")}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fill: "#64748B", fontSize: 12 }} tickFormatter={(v: number) => f.num(v)} />
                  <Tooltip cursor={{ fill: "#F4FBF7" }} formatter={(v) => [f.kg(Number(v)), L("কেনা", "Bought")]} />
                  <Bar dataKey="kg" fill="#147D64" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[480px] text-body-sm">
                <thead>
                  <tr className="border-y border-neutral-100 bg-neutral-50 text-left text-caption font-semibold text-neutral-500">
                    <th className="px-5 py-2 sm:px-6">{L("মাস", "Month")}</th>
                    <th className="px-3 py-2 text-right">{L("ওজন", "Weight")}</th>
                    <th className="px-3 py-2 text-right">{L("খরচ", "Spent")}</th>
                    <th className="px-3 py-2 text-right">{L("কেনা", "Purchases")}</th>
                    <th className="px-5 py-2 text-right sm:px-6">{L("সরবরাহকারী", "Suppliers")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(data?.months ?? []).map((m) => (
                    <tr key={m.month} className={m.purchases === 0 ? "text-neutral-400" : "text-neutral-800"}>
                      <td className="px-5 py-2.5 font-medium sm:px-6">{f.month(m.month)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{f.kg(m.kg)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{f.taka(m.bdt)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{f.num(m.purchases)}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums sm:px-6">{f.num(m.activeSuppliers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Material mix */}
          <section className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:col-span-4">
            <div className="px-5 pt-5 sm:px-6 sm:pt-6">
              <h2 className={portalType.sectionTitle}>{L("মাল অনুযায়ী", "By material")}</h2>
              <p className={portalType.sectionIntro}>{L("কোন মাল কত কিনেছেন", "What you bought, by weight")}</p>
            </div>
            <ul className="mt-2 divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
              {materials.map((m) => (
                <li key={m.material} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <MaterialCategorySticker category={m.material} className="h-6 w-7 shrink-0" />
                      <span className="truncate text-body-sm font-medium text-neutral-800">{mat(m.material)}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-body-sm font-bold tabular-nums text-neutral-900">{f.kg(m.kg)}</span>
                      <span className="block text-caption tabular-nums text-neutral-500">{f.taka(m.bdt)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${maxMaterialKg > 0 ? Math.max(4, (m.kg / maxMaterialKg) * 100) : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {viewing && data && (
        <ReportSheet
          title={L("কেনার রিপোর্ট", "Purchase report")}
          period={periodLabel}
          onClose={() => setViewing(false)}
          onDownload={exportCsv}
          closeLabel={L("বন্ধ করুন", "Close")}
          printLabel={L("প্রিন্ট বা PDF", "Print or save PDF")}
          downloadLabel={L("ডাউনলোড", "Download")}
        >

          <h3 className="text-body-sm font-semibold text-neutral-900">{L("মাসিক কেনা", "Month by month")}</h3>
          <table className="mt-2 w-full table-fixed text-body-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-caption font-semibold text-neutral-500">
                <th className="w-[28%] py-2 pr-3">{L("মাস", "Month")}</th>
                <th className="py-2 pr-3 text-right">{L("ওজন", "Weight")}</th>
                <th className="py-2 pr-3 text-right">{L("খরচ", "Spent")}</th>
                <th className="py-2 pr-3 text-right">{L("কেনা", "Purchases")}</th>
                <th className="py-2 text-right">{L("সরবরাহকারী", "Suppliers")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.months.map((m) => (
                <tr key={m.month} className={m.purchases === 0 ? "text-neutral-400" : "text-neutral-800"}>
                  <td className="py-2 pr-3">{f.month(m.month)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.kg(m.kg)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.taka(m.bdt)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.num(m.purchases)}</td>
                  <td className="py-2 text-right tabular-nums">{f.num(m.activeSuppliers)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-neutral-300 font-semibold">
                <td className="py-2 pr-3">{L("মোট", "Total")}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{f.kg(totals.kg)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{f.taka(totals.bdt)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{f.num(totals.purchases)}</td>
                <td className="py-2" />
              </tr>
              <tr className="text-caption text-neutral-500">
                <td className="pb-1 pr-3">{L("গড় দর", "Average rate")}</td>
                <td colSpan={4} className="pb-1 text-right tabular-nums">{totals.kg > 0 ? `${f.taka(totals.bdt / totals.kg)}/${L("কেজি", "kg")}` : "–"}</td>
              </tr>
            </tfoot>
          </table>

          {materials.length > 0 && (
            <>
              <h3 className="mt-6 text-body-sm font-semibold text-neutral-900">{L("মাল অনুযায়ী", "By material")}</h3>
              <table className="mt-2 w-full table-fixed text-body-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-caption font-semibold text-neutral-500">
                    <th className="w-1/2 py-2 pr-3">{L("মাল", "Material")}</th>
                    <th className="py-2 pr-3 text-right">{L("ওজন", "Weight")}</th>
                    <th className="py-2 text-right">{L("খরচ", "Spent")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {materials.map((m) => (
                    <tr key={m.material}>
                      <td className="py-2 pr-3">{mat(m.material)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{f.kg(m.kg)}</td>
                      <td className="py-2 text-right tabular-nums">{f.taka(m.bdt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <p className="mt-6 border-t border-neutral-100 pt-3 text-caption text-neutral-500">
            {L("শুধু যাচাই করা কেনার হিসাব। রিসাইক্লিং বা উৎপাদনের দাবি নয়।", "Verified purchases only. No recycling or production claims.")}
          </p>
        </ReportSheet>
      )}
    </div>
  );
}

/**
 * The report on screen, with Print / Save as PDF. Printing copies just this sheet into a clean
 * window, so the portal's sidebar and header never end up on paper.
 */
function ReportSheet({
  title,
  period,
  onClose,
  onDownload,
  closeLabel,
  printLabel,
  downloadLabel,
  children,
}: {
  title: string;
  period: string;
  onClose: () => void;
  onDownload: () => void;
  closeLabel: string;
  printLabel: string;
  downloadLabel: string;
  children: React.ReactNode;
}) {
  const sheetRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const print = () => {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w || !sheetRef.current) return;
    const css = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((n) => n.outerHTML)
      .join("");
    w.document.write(
      `<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><title>${title}</title>${css}</head><body style="background:#fff;padding:32px">${sheetRef.current.outerHTML}</body></html>`,
    );
    w.document.close();
    w.addEventListener("load", () => {
      w.focus();
      w.print();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-neutral-900">{title}</h2>
            {period && <p className="text-caption text-neutral-500">{period}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">
          <div ref={sheetRef}>
            <div className="mb-4 hidden items-baseline justify-between border-b border-neutral-300 pb-3 print:flex">
              <span className="font-brand text-xl font-bold text-neutral-900">Circuvo</span>
              <span className="text-body-sm text-neutral-600">{title} · {period}</span>
            </div>
            {children}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 px-5 py-3">
          <button type="button" onClick={onDownload} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50">
            <Download className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
            {downloadLabel}
          </button>
          <button type="button" onClick={print} className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white hover:bg-[#0F6550]">
            <Printer className="h-4 w-4" aria-hidden="true" />
            {printLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
