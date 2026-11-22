"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Headset, Phone, RefreshCw } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Empty, Field, Modal, Panel, PrimaryButton, SecondaryButton, TextInput, useFormat } from "@/components/staff/StaffUI";
import { describeWhen } from "@/components/household/WhenPicker";
import {
  assignCollectorByPhone,
  confirmWeightsForCaller,
  getCallCenterQueue,
  getNearbyCollectors,
  type CallCenterItem,
  type CallCenterReason,
  type NearbyCollector,
} from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { formatItemAmount } from "@/lib/estimate";
import { useMaterialName, useMaterials } from "@/lib/materials";
import { orderNumber } from "@/lib/orderNumber";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";
import { PhoneOrderForm } from "./_components/PhoneOrderForm";

type Tab = "queue" | "order";

/** How often the queue refreshes itself while open, so new problems appear without a reload. */
const REFRESH_MS = 60_000;

/**
 * Call center: orders that need a phone call (no offers, stuck, late collectors, phone orders),
 * calling and assigning nearby collectors at rates agreed on the phone, and placing orders for callers.
 */
export default function CallCenterPage() {
  const { user } = useRequireRole(["ADMIN"], { loginRedirectTo: "/admin/login", forbiddenRedirectTo: "/admin/login" });
  const L = useL();
  const f = useFormat();
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [tab, setTab] = React.useState<Tab>("queue");
  const [data, setData] = React.useState<Awaited<ReturnType<typeof getCallCenterQueue>> | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [assigning, setAssigning] = React.useState<CallCenterItem | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    getCallCenterQueue()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(resolveApiError(e, tErrors, tFields, L("তালিকা আনা যায়নি।", "Couldn't load the queue."))))
      .finally(() => setLoading(false));
  }, [tErrors, tFields, L]);

  React.useEffect(() => {
    if (!user || tab !== "queue") return;
    load();
    const id = window.setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [user, tab, load]);

  if (!user) return null;
  const count = data?.items.length ?? 0;

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title={L("কল সেন্টার", "Call center")}
          subtitle={L(
            "যেসব অর্ডারে ফোন করা দরকার, কাছের কালেক্টরকে ফোন করে কাজ দেওয়া, আর ফোনে আসা অর্ডার নেওয়া।",
            "Orders that need a phone call, calling nearby collectors to take them, and taking orders from callers.",
          )}
          className="mb-0"
        />
        <div role="tablist" aria-label={L("কল সেন্টার", "Call center")} className="inline-flex gap-1 rounded-xl border border-neutral-200 bg-white p-1 shadow-sm">
          {(["queue", "order"] as Tab[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "min-h-[44px] rounded-lg px-4 text-[15px] font-semibold",
                tab === key ? "bg-role-admin-700 text-white" : "text-neutral-700 hover:bg-neutral-50",
              )}
            >
              {key === "queue" ? `${L("ফোন করা দরকার", "Needs a call")}${data ? ` (${count})` : ""}` : L("ফোনে নতুন অর্ডার", "New phone order")}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-xl bg-primary-50 p-4 text-[15px] font-semibold text-primary-900">
          {notice}
        </p>
      )}

      {tab === "order" ? (
        <PhoneOrderForm
          onPlaced={(msg) => {
            setNotice(msg);
            setTab("queue");
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-neutral-600">
              {data &&
                L(
                  `${f.num(data.rules.noOfferAfterMinutes)} মিনিটে কোনো দাম না এলে, ${f.num(data.rules.offerUnchosenAfterMinutes)} মিনিটেও দাম বেছে না নিলে, বা সময়ের ${f.num(data.rules.lateAfterHours)} ঘণ্টা পরেও কাজ না হলে অর্ডার এখানে আসে।`,
                  `Orders show up here after ${data.rules.noOfferAfterMinutes} minutes without an offer, ${data.rules.offerUnchosenAfterMinutes} minutes with offers nobody chose, or ${data.rules.lateAfterHours} hours past the pickup time.`,
                )}
            </p>
            <SecondaryButton
              onClick={() => {
                setLoading(true);
                load();
              }}
              disabled={loading}
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden />
              {L("রিফ্রেশ", "Refresh")}
            </SecondaryButton>
          </div>
          {error && <ErrorBanner>{error}</ErrorBanner>}
          {!data ? (
            <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
          ) : count === 0 ? (
            <Empty>{L("এখন কোনো অর্ডারে ফোন করার দরকার নেই।", "No orders need a call right now.")}</Empty>
          ) : (
            data.items.map((item) => (
              <QueueCard
                key={item.id}
                item={item}
                onAssign={() => setAssigning(item)}
                onChanged={(msg) => {
                  setNotice(msg);
                  load();
                }}
              />
            ))
          )}
        </div>
      )}

      {assigning && (
        <AssignModal
          item={assigning}
          onClose={() => setAssigning(null)}
          onAssigned={(msg) => {
            setAssigning(null);
            setNotice(msg);
            load();
          }}
        />
      )}
    </PageContainer>
  );
}

function useReasonLabel() {
  const L = useL();
  return (r: CallCenterReason) =>
    ({
      PHONE_ORDER_CONFIRM_WEIGHTS: L("ফোন অর্ডার: ওজন নিশ্চিত করুন", "Phone order: confirm weights"),
      PHONE_ORDER_CHOOSE_OFFER: L("ফোন অর্ডার: দাম এসেছে", "Phone order: offers in"),
      COLLECTOR_STOPPED: L("কালেক্টর কাজ থামিয়েছেন", "Collector stopped"),
      COLLECTOR_LATE: L("কালেক্টর দেরি করছেন", "Collector late"),
      NO_OFFERS: L("কোনো দাম আসেনি", "No offers"),
      PICKUP_TIME_PASSED: L("সময় পেরিয়ে গেছে", "Pickup time passed"),
      OFFERS_NOT_CHOSEN: L("দাম বেছে নেওয়া হয়নি", "Offers not chosen"),
    })[r];
}

const URGENT: CallCenterReason[] = ["PHONE_ORDER_CONFIRM_WEIGHTS", "PHONE_ORDER_CHOOSE_OFFER", "COLLECTOR_STOPPED", "COLLECTOR_LATE"];

function minutesAgo(iso: string) {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
}

function useAgo() {
  const L = useL();
  const f = useFormat();
  return (iso: string) => {
    const m = minutesAgo(iso);
    if (m < 60) return L(`${f.num(m)} মিনিট আগে`, `${m} min ago`);
    const h = Math.floor(m / 60);
    if (h < 48) return L(`${f.num(h)} ঘণ্টা আগে`, `${h} h ago`);
    return f.date(iso);
  };
}

/** A phone number shown as text (selectable on any device) with a call link where phones can dial. */
function PhoneLink({ phone }: { phone: string | null }) {
  const L = useL();
  if (!phone) return <span className="text-neutral-500">{L("নম্বর নেই", "No number")}</span>;
  return (
    <a href={`tel:${phone}`} className="inline-flex items-center gap-1 font-data font-semibold text-role-admin-700 hover:underline">
      <Phone className="h-4 w-4" aria-hidden />
      <span className="select-all">{phone}</span>
    </a>
  );
}

function QueueCard({ item, onAssign, onChanged }: { item: CallCenterItem; onAssign: () => void; onChanged: (msg: string) => void }) {
  const L = useL();
  const f = useFormat();
  const locale = useLocale();
  const bn = locale === "bn";
  const tSell = useTranslations("sell");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const reasonLabel = useReasonLabel();
  const ago = useAgo();
  const name = useMaterialName();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [callerAgreed, setCallerAgreed] = React.useState(false);
  const code = orderNumber(item.id);
  const confirmNeeded = item.reasons.includes("PHONE_ORDER_CONFIRM_WEIGHTS");

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged(done);
    } catch (e) {
      setError(resolveApiError(e, tErrors, tFields, L("কাজটি হয়নি। আবার চেষ্টা করুন।", "That didn't work. Please try again.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel className={cn(item.reasons.some((r) => URGENT.includes(r)) && "border-warning-500/60")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-data text-[15px] font-bold text-neutral-900">{code}</span>
          {item.isPhoneOrder && <Badge tone="blue">{L("ফোন অর্ডার", "Phone order")}</Badge>}
          {item.reasons.map((r) => (
            <Badge key={r} tone={URGENT.includes(r) ? "red" : "amber"}>
              {reasonLabel(r)}
            </Badge>
          ))}
          <span className="text-[13px] text-neutral-600">
            {L("অনুরোধ", "Requested")} {ago(item.createdAt)} · {L("সময়", "Pickup")} {describeWhen(item.pickupDate, (k) => tSell(k), locale)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1 text-[14px]">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-neutral-500">{L("পরিবার", "Household")}</p>
            <p className="text-[16px] font-semibold text-neutral-900">{item.household.fullName}</p>
            <PhoneLink phone={item.household.phone} />
            <p className="text-neutral-700">{item.address}</p>
            {item.cityCorporation && (
              <p className="text-neutral-600">{item.cityCorporation === "DNCC" ? L("ঢাকা উত্তর", "Dhaka North") : L("ঢাকা দক্ষিণ", "Dhaka South")}</p>
            )}
          </div>
          <div className="flex flex-col gap-1 text-[14px]">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-neutral-500">{L("জিনিস", "Items")}</p>
            <ul className="flex flex-col gap-0.5">
              {item.items.map((i) => (
                <li key={i.key}>
                  <span className="font-semibold text-neutral-900">{name(i.key)}</span>
                  <span className="text-neutral-600"> · {formatItemAmount(i, bn) ?? L("মেপে দেখা হবে", "to be weighed")}</span>
                </li>
              ))}
            </ul>
            {item.collector && (
              <>
                <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-500">{L("কালেক্টর", "Collector")}</p>
                <p className="font-semibold text-neutral-900">{item.collector.fullName}</p>
                <PhoneLink phone={item.collector.phone} />
              </>
            )}
          </div>
        </div>

        {item.pendingOffers.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-neutral-500">{L("যে দাম এসেছে", "Offers received")}</p>
            {!item.isPhoneOrder && (
              <p className="text-[13px] text-neutral-600">
                {L("আগে পরিবারকে ফোন করে জেনে নিন কোন দামটি তাঁরা চান।", "Call the household first and ask which offer they want.")}
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {item.pendingOffers.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3">
                  <div className="flex flex-col text-[14px]">
                    <span className="font-semibold text-neutral-900">{o.collector.fullName}</span>
                    <PhoneLink phone={o.collector.phone} />
                    <span className="text-neutral-700">
                      {L("আনুমানিক", "About")} {f.taka(o.estimatedTotal)} ·{" "}
                      {Object.entries(o.ratesPerKg)
                        .map(([k, v]) => `${name(k)} ${f.taka(v)}/${L("কেজি", "kg")}`)
                        .join(", ")}
                    </span>
                  </div>
                  <PrimaryButton
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => assignCollectorByPhone(item.id, { collectorId: o.collector.id }),
                        L(`${code} অর্ডারটি ${o.collector.fullName}-কে দেওয়া হয়েছে।`, `${code} assigned to ${o.collector.fullName}.`),
                      )
                    }
                  >
                    {L("এই দামে দিন", "Accept this offer")}
                  </PrimaryButton>
                </li>
              ))}
            </ul>
          </div>
        )}

        {confirmNeeded && (
          <div className="flex flex-col gap-3 rounded-xl border-2 border-primary-200 bg-primary-50/40 p-4">
            <p className="font-semibold text-neutral-900">{L("ফোনে ওজন নিশ্চিত করুন", "Confirm the weights by phone")}</p>
            <ul className="text-[14px]">
              {item.items.map((i) => (
                <li key={i.key}>
                  {name(i.key)}: <span className="font-data font-semibold">{i.exactWeightKg != null ? f.kg(i.exactWeightKg) : "-"}</span>
                </li>
              ))}
            </ul>
            {item.payableAmount != null && (
              <p className="text-[15px]">
                {L("পরিবারের পাওনা", "The household is owed")} <span className="font-data text-[17px] font-bold">{f.taka(item.payableAmount)}</span>
              </p>
            )}
            <label className="flex items-start gap-2 text-[14px]">
              <input type="checkbox" className="mt-1 h-5 w-5" checked={callerAgreed} onChange={(e) => setCallerAgreed(e.target.checked)} />
              <span>
                {L(
                  "আমি পরিবারকে ফোন করে ওজনগুলো পড়ে শুনিয়েছি। তাঁরা রাজি, এবং পুরো টাকা নগদে পেয়েছেন।",
                  "I phoned the household and read out the weights. They agree, and they received the full amount in cash.",
                )}
              </span>
            </label>
            <div>
              <PrimaryButton
                disabled={busy || !callerAgreed}
                onClick={() =>
                  void run(() => confirmWeightsForCaller(item.id), L(`${code} সম্পন্ন হয়েছে।`, `${code} completed.`))
                }
              >
                {L("পরিবারের হয়ে নিশ্চিত করুন", "Confirm for the household")}
              </PrimaryButton>
            </div>
            <p className="text-[13px] text-neutral-600">
              {L(
                "পরিবার রাজি না হলে বা টাকা না পেলে নিশ্চিত করবেন না। কালেক্টরকে ফোন করুন, দরকার হলে অর্ডারটি খুলে কালেক্টর সরিয়ে দিন।",
                "If they don't agree or weren't paid, don't confirm. Call the collector, and if needed open the order and unassign them.",
              )}
            </p>
          </div>
        )}

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <div className="flex flex-wrap gap-2">
          {item.status === "PENDING" && (
            <PrimaryButton onClick={onAssign} disabled={busy}>
              <Headset className="h-4 w-4" aria-hidden />
              {L("কালেক্টর খুঁজুন ও ফোন করুন", "Find and call a collector")}
            </PrimaryButton>
          )}
          <Link
            href={`/admin/pickups?id=${encodeURIComponent(item.id)}`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 text-[15px] font-semibold text-neutral-800 hover:bg-neutral-50"
          >
            {L("অর্ডার খুলুন", "Open order")}
          </Link>
        </div>
      </div>
    </Panel>
  );
}

/** Mid-point of today's price range for a kind: a fair starting rate to agree on the phone. */
function suggestedRate(materials: ReturnType<typeof useMaterials>, key: string): string {
  const m = materials.find((x) => x.key === key);
  if (!m || m.pricePerKgMin == null || m.pricePerKgMax == null) return "";
  return String(Math.round((m.pricePerKgMin + m.pricePerKgMax) / 2));
}

function AssignModal({ item, onClose, onAssigned }: { item: CallCenterItem; onClose: () => void; onAssigned: (msg: string) => void }) {
  const L = useL();
  const f = useFormat();
  const name = useMaterialName();
  const materials = useMaterials();
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [list, setList] = React.useState<NearbyCollector[] | null>(null);
  const [radiusKm, setRadiusKm] = React.useState<number | null>(null);
  const [picked, setPicked] = React.useState<NearbyCollector | null>(null);
  const [rates, setRates] = React.useState<Record<string, string>>({});
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    getNearbyCollectors(item.id)
      .then((r) => {
        setList(r.collectors);
        setRadiusKm(r.radiusKm);
      })
      .catch((e) => setError(resolveApiError(e, tErrors, tFields, L("কালেক্টরদের তালিকা আনা যায়নি।", "Couldn't load collectors."))));
  }, [item.id, tErrors, tFields, L]);

  const pick = (c: NearbyCollector) => {
    setPicked(c);
    // Start from the collector's own offer if they made one, else today's mid price.
    setRates(Object.fromEntries(item.items.map((i) => [i.key, c.offer?.ratesPerKg[i.key] != null ? String(c.offer.ratesPerKg[i.key]) : suggestedRate(materials, i.key)])));
  };

  const parsed = Object.fromEntries(item.items.map((i) => [i.key, Number(rates[i.key])]));
  const valid = picked && item.items.every((i) => parsed[i.key] > 0 && parsed[i.key] <= 5000);

  const submit = async () => {
    if (!picked || !valid) return;
    setBusy(true);
    setError(null);
    try {
      await assignCollectorByPhone(item.id, { collectorId: picked.id, ratesPerKg: parsed, note: note.trim() || undefined });
      onAssigned(L(`${orderNumber(item.id)} অর্ডারটি ${picked.fullName}-কে দেওয়া হয়েছে।`, `${orderNumber(item.id)} assigned to ${picked.fullName}.`));
    } catch (e) {
      setError(resolveApiError(e, tErrors, tFields, L("কাজটি হয়নি। আবার চেষ্টা করুন।", "That didn't work. Please try again.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${L("কালেক্টর ঠিক করুন", "Arrange a collector")} · ${orderNumber(item.id)}`}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton onClick={onClose}>{L("বাতিল", "Cancel")}</SecondaryButton>
          <PrimaryButton disabled={!valid || busy} onClick={() => void submit()}>
            {L("কাজটি দিন", "Assign")}
          </PrimaryButton>
        </>
      }
    >
      <p className="text-[14px] text-neutral-700">
        {L(
          "কাছের কালেক্টরকে ফোন করুন। যিনি রাজি হবেন, তাঁকে বেছে নিন এবং ফোনে ঠিক হওয়া প্রতি কেজির দাম লিখুন।",
          "Call a nearby collector. Pick the one who agrees, and enter the per-kg rates you agreed on the phone.",
        )}
      </p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {!list ? (
        <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
      ) : list.length === 0 ? (
        <Empty>
          {L(
            `${radiusKm ?? ""} কিলোমিটারের মধ্যে কোনো যাচাই করা কালেক্টর নেই।`,
            `No verified collectors within ${radiusKm ?? ""} km.`,
          )}
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label={L("কালেক্টর", "Collectors")}>
          {list.map((c) => (
            <li key={c.id}>
              <label
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-xl border-2 p-3 text-[14px]",
                  picked?.id === c.id ? "border-primary-700 bg-primary-50/50" : "border-neutral-200",
                )}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <input type="radio" name="collector" className="h-4 w-4" checked={picked?.id === c.id} onChange={() => pick(c)} />
                  <span className="font-semibold text-neutral-900">{c.fullName}</span>
                  {c.offer?.status === "PENDING" && <Badge tone="green">{L("দাম দিয়েছেন", "Offered")}</Badge>}
                  {!c.isAvailable && <Badge tone="amber">{L("এখন ব্যস্ত লেখা", "Marked busy")}</Badge>}
                  {c.withinServiceArea === false && <Badge>{L("এলাকার বাইরে", "Outside their area")}</Badge>}
                </span>
                <PhoneLink phone={c.phone} />
                <span className="text-neutral-600">
                  {c.distanceKm != null
                    ? `${f.num(c.distanceKm)} ${L("কিমি", "km")} ${c.distanceFrom === "LIVE" ? L("(এখনকার অবস্থান)", "(live location)") : L("(কাজের এলাকা)", "(service area)")}`
                    : L("দূরত্ব জানা নেই", "Distance unknown")}
                  {" · "}
                  {c.averageRating != null ? `★ ${f.num(Math.round(c.averageRating * 10) / 10)} (${f.num(c.totalRatings)})` : L("রেটিং নেই", "No ratings")}
                  {" · "}
                  {L(`${f.num(c.activeJobs)}টি চলমান কাজ`, `${c.activeJobs} active jobs`)}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {picked && (
        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-3">
          <p className="font-semibold">{L("ফোনে ঠিক হওয়া দাম (প্রতি কেজি)", "Rates agreed on the phone (per kg)")}</p>
          {item.items.map((i) => (
            <Field key={i.key} label={`${name(i.key)} (৳)`}>
              <TextInput
                type="number"
                inputMode="decimal"
                min={1}
                max={5000}
                step="0.5"
                value={rates[i.key] ?? ""}
                onChange={(e) => setRates((r) => ({ ...r, [i.key]: e.target.value }))}
              />
            </Field>
          ))}
          <Field label={L("নোট (ইচ্ছা হলে)", "Note (optional)")}>
            <TextInput value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}
