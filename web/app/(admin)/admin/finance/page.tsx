"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";
import { errorText, useFormat } from "@/components/staff/StaffUI";
import { getFinance, updatePlatformFees, type FinanceResponse } from "@/lib/api/launch";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const SECTION = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";

/** Platform fee settings and the money that moved through Circuvo (household payouts, dealer trades, recorded commission). */
export default function AdminFinancePage() {
  const { user } = useRequireRole(["ADMIN"], { loginRedirectTo: "/admin/login", forbiddenRedirectTo: "/admin/login" });
  const L = useL();
  const f = useFormat();
  const [data, setData] = React.useState<FinanceResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [household, setHousehold] = React.useState("");
  const [dealer, setDealer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [showAllMonths, setShowAllMonths] = React.useState(false);

  const load = React.useCallback(() => {
    getFinance()
      .then((d) => {
        setData(d);
        setHousehold(String(d.fees.householdFeePercent));
        setDealer(String(d.fees.dealerFeePercent));
      })
      .catch((e) => setError(errorText(e, L)));
  }, [L]);
  React.useEffect(() => {
    if (user) load();
  }, [user, load]);

  const h = Number(household);
  const d = Number(dealer);
  const valid = household !== "" && dealer !== "" && h >= 0 && h <= 30 && d >= 0 && d <= 30;
  const changed = data ? h !== data.fees.householdFeePercent || d !== data.fees.dealerFeePercent : false;

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await updatePlatformFees({ householdFeePercent: h, dealerFeePercent: d });
      setSaved(true);
      load();
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  const months = data?.months ?? [];
  const activeMonths = months.filter((m) => m.household.count > 0 || m.dealer.count > 0);
  const shownMonths = showAllMonths ? months : activeMonths;
  const stats = [
    { label: L("পরিবারকে পরিশোধ", "Paid to households"), value: data ? f.taka(data.totals.householdPaid) : "-", cls: "text-[#147D64]" },
    { label: L("ডিলারের সাথে বেচাকেনা", "Dealer trade"), value: data ? f.taka(data.totals.dealerTraded) : "-", cls: "text-neutral-900" },
    { label: L("প্ল্যাটফর্ম আয় (রেকর্ড)", "Platform revenue (recorded)"), value: data ? f.taka(data.totals.platformRevenue) : "-", cls: "text-neutral-900" },
  ];

  const feeField = (id: string, label: string, hint: string, value: string, set: (v: string) => void) => (
    <div>
      <label htmlFor={id} className="block text-body-sm font-semibold text-neutral-800">{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <div className="relative">
          <input
            id={id}
            type="number"
            min={0}
            max={30}
            step="0.1"
            value={value}
            onChange={(e) => {
              set(e.target.value);
              setSaved(false);
            }}
            className="h-10 w-28 rounded-full border border-neutral-200 bg-white pl-4 pr-8 text-body-sm tabular-nums text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body-sm text-neutral-400">%</span>
        </div>
      </div>
      <p className="mt-1 text-caption text-neutral-500">{hint}</p>
    </div>
  );

  return (
    <PageContainer className="max-w-7xl py-8 lg:py-10">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("ফি ও হিসাব", "Fees & accounts")}</h1>
          <p className={portalType.pageIntro}>
            {L(
              "প্ল্যাটফর্ম ফি ও শেষ ৬ মাসের লেনদেন। ফি শুধু হিসাবে রেকর্ড হয়, কারো টাকা থেকে কাটা হয় না।",
              "Platform fees and the last 6 months of money. Fees are only recorded, nothing is deducted from anyone.",
            )}
          </p>
        </div>
      </section>

      {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

      <section className={cn(SECTION, "mb-6 grid grid-cols-1 overflow-hidden sm:grid-cols-3")}>
        {stats.map((s, i) => (
          <div key={s.label} className={cn("px-5 py-4 sm:px-6", i > 0 && "border-t border-neutral-100 sm:border-l sm:border-t-0")}>
            <p className={portalType.statLabel}>{s.label}</p>
            <p className={cn(portalType.statValue, s.cls)}>{s.value}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-stretch">
        <section className={cn(SECTION, "flex flex-col px-5 py-5 sm:px-6 sm:py-6")}>
          <h2 className={portalType.sectionTitle}>{L("প্ল্যাটফর্ম ফি", "Platform fees")}</h2>
          <p className={portalType.sectionIntro}>
            {L("ফি বেশি হলে কালেক্টররা প্ল্যাটফর্ম ছেড়ে যেতে পারেন, পাইলটে কম রাখুন।", "High fees can push collectors away, so keep them low during the pilot.")}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {feeField("fee-household", L("পরিবারের বিক্রিতে ফি", "Fee on household sales"), L("পরিশোধ সম্পন্ন হলে রেকর্ড হয়।", "Recorded when a payment completes."), household, setHousehold)}
            {feeField("fee-dealer", L("ডিলার কেনায় ফি", "Fee on dealer purchases"), L("ডিলার মাল যাচাই করলে রেকর্ড হয়।", "Recorded when a dealer verifies a delivery."), dealer, setDealer)}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
            <button
              type="button"
              disabled={!valid || busy || !changed}
              onClick={() => void save()}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:opacity-50"
            >
              {busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}
            </button>
            {saved && (
              <p role="status" className="text-caption font-semibold text-[#147D64]">
                {L("সংরক্ষিত। নতুন লেনদেনে এই হার প্রযোজ্য।", "Saved. New transactions use these rates.")}
              </p>
            )}
            {!valid && <p className="text-caption text-error-700">{L("০ থেকে ৩০ এর মধ্যে দিন।", "Use a value from 0 to 30.")}</p>}
          </div>
        </section>

        <section className={cn(SECTION, "flex flex-col overflow-hidden")}>
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <h2 className={portalType.sectionTitle}>{L("মাসিক হিসাব", "Monthly breakdown")}</h2>
            <p className={portalType.sectionIntro}>{L("শেষ ৬ মাস", "Last 6 months")}</p>
          </div>
          {data && shownMonths.length === 0 ? (
            <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{L("এই সময়ে কোনো লেনদেন নেই।", "No money moved in this period.")}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead>
                  <tr className="border-y border-neutral-100 bg-neutral-50 text-caption font-semibold text-neutral-500">
                    <th className="px-5 py-2.5 sm:px-6">{L("মাস", "Month")}</th>
                    <th className="px-3 py-2.5 text-right">{L("পরিবারকে পরিশোধ", "Households")}</th>
                    <th className="px-3 py-2.5 text-right">{L("ডিলার লেনদেন", "Dealers")}</th>
                    <th className="px-5 py-2.5 text-right sm:px-6">{L("ফি", "Fees")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {shownMonths.map((m) => (
                    <tr key={m.month}>
                      <td className="whitespace-nowrap px-5 py-2.5 text-neutral-800 sm:px-6">{f.month(m.month)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <span className="font-semibold text-neutral-900">{f.taka(m.household.amount)}</span>
                        <span className="block text-caption text-neutral-500">{L(`${f.num(m.household.count)}টি`, m.household.count === 1 ? "1 payment" : `${m.household.count} payments`)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <span className="font-semibold text-neutral-900">{f.taka(m.dealer.amount)}</span>
                        <span className="block text-caption text-neutral-500">{L(`${f.num(m.dealer.count)}টি`, m.dealer.count === 1 ? "1 trade" : `${m.dealer.count} trades`)}</span>
                      </td>
                      <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-neutral-900 sm:px-6">{f.taka(m.household.fees + m.dealer.fees)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {months.length > activeMonths.length && (
            <div className="mt-auto flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={() => setShowAllMonths((v) => !v)}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {showAllMonths ? L("শুধু লেনদেনের মাস দেখুন", "Only months with activity") : L("সব ৬ মাস দেখুন", "Show all 6 months")}
              </button>
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
