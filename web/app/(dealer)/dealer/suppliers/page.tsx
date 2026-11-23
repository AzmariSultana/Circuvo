"use client";

import * as React from "react";
import Link from "next/link";
import { Phone, Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";
import { errorText, useFormat } from "@/components/staff/StaffUI";
import { getDealerSuppliers, type DealerSupplier } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

const LIST_PREVIEW = 8;

/** Collectors this business has bought from, with totals. */
export default function DealerSuppliersPage() {
  const L = useL();
  const f = useFormat();
  const tVehicle = useTranslations("collectorProfile.vehicleTypes");
  const [rows, setRows] = React.useState<DealerSupplier[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [showAll, setShowAll] = React.useState(false);

  React.useEffect(() => {
    getDealerSuppliers()
      .then((r) => setRows(r.suppliers ?? []))
      .catch((e) => setError(errorText(e, L)));
  }, [L]);

  const all = [...(rows ?? [])].sort((a, b) => b.totalBdt - a.totalBdt);
  const needle = q.trim().toLowerCase();
  const shown = needle ? all.filter((r) => `${r.name ?? ""} ${r.serviceArea ?? ""}`.toLowerCase().includes(needle)) : all;
  const visible = showAll || needle ? shown : shown.slice(0, LIST_PREVIEW);
  const totalBdt = all.reduce((a, s) => a + s.totalBdt, 0);
  const totalKg = all.reduce((a, s) => a + s.totalKg, 0);

  const shortArea = (a: string | null) => (a ?? "").replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");
  const vehicleLabel = (v: string | null) => (v ? (tVehicle.has(v) ? tVehicle(v) : v) : "");

  return (
    <div className="flex flex-col gap-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("সরবরাহকারী", "Suppliers")}</h1>
          <p className={portalType.pageIntro}>
            {L("যেসব কালেক্টরের কাছ থেকে আপনি মাল কিনেছেন, কে কত দিয়েছেন সহ।", "Collectors you have bought from, and how much each has supplied.")}
          </p>
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
        <div className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 className={portalType.sectionTitle}>{L("আপনার সরবরাহকারী", "Your suppliers")}</h2>
            <p className={portalType.sectionIntro}>
              {L(
                `${f.num(all.length)} জন · ${f.kg(totalKg)} · ${f.taka(totalBdt)}`,
                `${f.num(all.length)} ${all.length === 1 ? "supplier" : "suppliers"} · ${f.kg(totalKg)} · ${f.taka(totalBdt)}`,
              )}
            </p>
          </div>
          {all.length > 0 && (
            <label className="relative block w-full sm:w-64">
              <span className="sr-only">{L("খুঁজুন", "Search")}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={L("নাম বা এলাকা খুঁজুন", "Search name or area")}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none transition-colors focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
              />
            </label>
          )}
        </div>

        {rows === null ? (
          error ? <div className="h-4" /> : <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : all.length === 0 ? (
          <div className="flex flex-col gap-3 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3">
              <Users className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
              <p className="text-body-sm text-neutral-500">
                {L("এখনো কোনো সরবরাহকারী নেই। প্রথম কেনা শেষ হলে এখানে দেখাবে।", "No suppliers yet. They show here after your first completed purchase.")}
              </p>
            </div>
            <Link
              href="/dealer/supply"
              className="inline-flex min-h-[36px] shrink-0 items-center self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] sm:self-auto"
            >
              {L("পাওয়া মাল দেখুন", "Browse available scrap")}
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{L("এই নামে বা এলাকায় কেউ নেই।", "No supplier matches that search.")}</p>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-neutral-100">
              {visible.map((s) => {
                const name = s.name ?? L("কালেক্টর", "Collector");
                const meta = [
                  shortArea(s.serviceArea),
                  vehicleLabel(s.vehicleType),
                  L(`${f.num(s.purchases)}টি কেনা`, `${f.num(s.purchases)} ${s.purchases === 1 ? "purchase" : "purchases"}`),
                  s.lastPurchaseAt ? L(`শেষ ${f.date(s.lastPurchaseAt)}`, `Last ${f.date(s.lastPurchaseAt)}`) : "",
                ].filter(Boolean);
                return (
                  <li key={s.collectorId} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF7F0] text-body-sm font-bold text-[#147D64]"
                      aria-hidden="true"
                    >
                      {name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 max-w-full truncate text-body-sm font-semibold text-neutral-900">{name}</span>
                        {s.verified && (
                          <span className="rounded-full bg-[#EAF7F0] px-2 py-0.5 text-caption font-semibold text-[#147D64]">{L("যাচাইকৃত", "Verified")}</span>
                        )}
                      </p>
                      <p className="truncate text-caption text-neutral-500">{meta.join(" · ")}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-body-sm font-bold tabular-nums text-neutral-900">{f.taka(s.totalBdt)}</p>
                      <p className="text-caption tabular-nums text-neutral-500">{f.kg(s.totalKg)}</p>
                    </div>
                    {s.phone && (
                      <a
                        href={`tel:${s.phone}`}
                        title={s.phone}
                        aria-label={L(`${name}-কে কল করুন`, `Call ${name}`)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition-colors hover:border-[#147D64] hover:text-[#147D64]"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            {!needle && shown.length > LIST_PREVIEW ? (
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
    </div>
  );
}
