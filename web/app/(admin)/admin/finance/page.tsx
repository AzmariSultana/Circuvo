"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field, Panel, PrimaryButton, Stat, TextInput, errorText, useFormat } from "@/components/staff/StaffUI";
import { getFinance, updatePlatformFees, type FinanceResponse } from "@/lib/api/launch";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useL } from "@/lib/useL";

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
  const valid = h >= 0 && h <= 30 && d >= 0 && d <= 30;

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
  return (
    <PageContainer className="flex max-w-5xl flex-col gap-5 py-6 lg:py-8">
      <PageHeader
        title={L("আর্থিক হিসাব", "Finance")}
        subtitle={L("প্ল্যাটফর্ম ফি ও শেষ ৬ মাসের লেনদেন। ফি শুধু হিসাবে রেকর্ড হয় — কারো টাকা থেকে স্বয়ংক্রিয়ভাবে কাটা হয় না।", "Platform fees and the last 6 months of transactions. Fees are recorded for accounting — nothing is deducted automatically.")}
        className="mb-0"
      />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label={L("পরিবারকে পরিশোধ", "Paid to households")} value={data ? f.taka(data.totals.householdPaid) : "—"} />
        <Stat label={L("ডিলারের সাথে বেচাকেনা", "Dealer trade")} value={data ? f.taka(data.totals.dealerTraded) : "—"} />
        <Stat label={L("প্ল্যাটফর্ম আয় (রেকর্ড)", "Platform revenue (recorded)")} value={data ? f.taka(data.totals.platformRevenue) : "—"} />
      </div>
      <Panel title={L("প্ল্যাটফর্ম ফি", "Platform fees")}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label={L("পরিবারের বিক্রিতে ফি (%)", "Fee on household sales (%)")} hint={L("পরিশোধ সম্পন্ন হলে রেকর্ড হয়।", "Recorded when a payment completes.")}>
            <TextInput type="number" min={0} max={30} step="0.1" value={household} onChange={(e) => setHousehold(e.target.value)} />
          </Field>
          <Field label={L("ডিলার কেনায় ফি (%)", "Fee on dealer purchases (%)")} hint={L("ডিলার মাল যাচাই করলে রেকর্ড হয়।", "Recorded when a dealer verifies a delivery.")}>
            <TextInput type="number" min={0} max={30} step="0.1" value={dealer} onChange={(e) => setDealer(e.target.value)} />
          </Field>
          <PrimaryButton disabled={!valid || busy} onClick={() => void save()}>{busy ? L("সংরক্ষণ হচ্ছে…", "Saving…") : L("সংরক্ষণ", "Save")}</PrimaryButton>
        </div>
        {saved && <p role="status" className="mt-3 text-[14px] text-primary-800">{L("সংরক্ষিত। নতুন লেনদেনে এই হার প্রযোজ্য।", "Saved. New transactions use these rates.")}</p>}
        <p className="mt-3 text-[13px] text-neutral-500">
          {L("ফি বেশি হলে কালেক্টররা প্ল্যাটফর্ম ছেড়ে যেতে পারেন — পাইলটে কম রাখুন।", "High fees can push collectors off the platform — keep them low during the pilot.")}
        </p>
      </Panel>
      <Panel title={L("মাসিক হিসাব", "Monthly breakdown")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead className="border-b border-neutral-200 text-neutral-600">
              <tr>
                <th className="py-2 pr-3 font-semibold">{L("মাস", "Month")}</th>
                <th className="py-2 pr-3 text-right font-semibold">{L("পরিবারের লেনদেন", "Household payments")}</th>
                <th className="py-2 pr-3 text-right font-semibold">{L("ডিলার লেনদেন", "Dealer trades")}</th>
                <th className="py-2 text-right font-semibold">{L("ফি", "Fees")}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.months ?? []).map((m) => (
                <tr key={m.month} className="border-b border-neutral-100">
                  <td className="py-2 pr-3">{f.month(m.month)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.taka(m.household.amount)} · {f.num(m.household.count)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{f.taka(m.dealer.amount)} · {f.num(m.dealer.count)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{f.taka(m.household.fees + m.dealer.fees)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </PageContainer>
  );
}
