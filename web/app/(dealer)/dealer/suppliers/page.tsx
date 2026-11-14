"use client";

import * as React from "react";
import { Phone } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Empty, Panel, errorText, useFormat } from "@/components/staff/StaffUI";
import { getDealerSuppliers, type DealerSupplier } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

/** Collectors this business has bought from, with totals. */
export default function DealerSuppliersPage() {
  const L = useL();
  const f = useFormat();
  const [rows, setRows] = React.useState<DealerSupplier[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");

  React.useEffect(() => {
    getDealerSuppliers()
      .then((r) => setRows(r.suppliers))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);

  const shown = (rows ?? []).filter((r) => `${r.name ?? ""} ${r.serviceArea ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6">
      <PageHeader
        title={L("সরবরাহকারী", "Suppliers")}
        subtitle={L("যেসব কালেক্টরের কাছ থেকে আপনি মাল কিনেছেন।", "Collectors you have bought material from.")}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Panel
        title={L("সরবরাহকারীর তালিকা", "Supplier list")}
        action={
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={L("নাম বা এলাকা খুঁজুন", "Search name or area")}
            className="min-h-[40px] rounded-lg border border-neutral-300 px-3 text-[14px]"
            aria-label={L("খুঁজুন", "Search")}
          />
        }
      >
        {rows === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : shown.length === 0 ? (
          <Empty>{L("এখনো কোনো সরবরাহকারী নেই। প্রথম কেনা যাচাই করলে এখানে দেখাবে।", "No suppliers yet. They appear after your first verified purchase.")}</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-100">
            {shown.map((s) => (
              <li key={s.collectorId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900">
                    {s.name ?? L("কালেক্টর", "Collector")}
                    {s.verified && <Badge tone="green">{L("যাচাইকৃত", "Verified")}</Badge>}
                  </p>
                  <p className="text-[14px] text-neutral-600">
                    {s.serviceArea ?? "—"} · {L(`${f.num(s.purchases)}টি কেনা`, `${s.purchases} purchases`)} · {L("শেষ", "last")} {f.date(s.lastPurchaseAt)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-bold tabular-nums text-neutral-900">{f.taka(s.totalBdt)}</p>
                    <p className="text-[13px] tabular-nums text-neutral-600">{f.kg(s.totalKg)}</p>
                  </div>
                  {s.phone && (
                    <a href={`tel:${s.phone}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-primary-600 px-3 text-[14px] font-semibold text-primary-800">
                      <Phone className="h-4 w-4" aria-hidden /> {L("কল", "Call")}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
