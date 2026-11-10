"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, Recycle } from "lucide-react";
import { Icon } from "@/components/Icon";
import { useAuth } from "@/lib/auth/AuthContext";
import { getPickupOffers, listPickups, type PickupRequestSummary, type PickupStatus } from "@/lib/api/pickups";
import { isAwaitingCashConfirmation, listPaymentsHistory, type PaymentRecord } from "@/lib/api/payments";
import { getRewardsBalance } from "@/lib/api/rewards";

const ONGOING: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

type Todo = { key: string; text: string; href: string };

function greetingKey(): "morning" | "afternoon" | "evening" {
  const h = new Date(Date.now() + DHAKA_OFFSET_MS).getUTCHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

/**
 * Home: one way to start selling, then only what needs the person's
 * attention, the sale in progress, and two honest numbers.
 */
export default function HomePage() {
  const t = useTranslations("home2");
  const tStatus = useTranslations("home2.status");
  const { user } = useAuth();

  const [pickups, setPickups] = React.useState<PickupRequestSummary[] | null>(null);
  const [payments, setPayments] = React.useState<PaymentRecord[]>([]);
  const [withOffers, setWithOffers] = React.useState<Set<string>>(new Set());
  const [points, setPoints] = React.useState<number | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    listPickups({ limit: 20 })
      .then(async ({ items }) => {
        if (cancelled) return;
        setPickups(items);
        // Open requests are capped per household (server: 10), so this stays a handful of calls.
        const pending = items.filter((p) => p.status === "PENDING");
        const counts = await Promise.all(pending.map((p) => getPickupOffers(p.id, { limit: 1 }).then((r) => [p.id, r.items.length] as const).catch(() => [p.id, 0] as const)));
        if (!cancelled) setWithOffers(new Set(counts.filter(([, n]) => n > 0).map(([id]) => id)));
      })
      .catch(() => !cancelled && setPickups([]));
    listPaymentsHistory({ limit: 50 })
      .then(({ items }) => !cancelled && setPayments(items))
      .catch(() => undefined);
    getRewardsBalance()
      .then((b) => !cancelled && setPoints(b.greenPointsBalance))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const ongoing = (pickups ?? []).filter((p) => ONGOING.includes(p.status));
  const earned = payments.filter((p) => p.status === "COMPLETED" && p.customerId === user?.id).reduce((sum, p) => sum + p.amount, 0);

  const todos: Todo[] = [
    ...ongoing.filter((p) => p.status === "PENDING" && withOffers.has(p.id)).map((p) => ({ key: `o-${p.id}`, text: t("todo.chooseOffer"), href: "/dashboard/pickups" })),
    ...ongoing.filter((p) => p.status === "VERIFYING_WEIGHTS").map((p) => ({ key: `w-${p.id}`, text: t("todo.checkWeights"), href: "/dashboard/pickups" })),
    ...payments.filter((p) => isAwaitingCashConfirmation(p) && p.customerId === user?.id).map((p) => ({ key: `c-${p.id}`, text: t("todo.confirmCash", { amount: Math.round(p.amount) }), href: "/dashboard/money" })),
  ];

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-4 pb-28 pt-6">
      <h1 className="text-[24px] font-bold leading-snug text-neutral-900">
        {t(`greeting.${greetingKey()}`)}, {user?.fullName}
      </h1>

      <Link
        href="/dashboard/sell"
        className="flex min-h-[88px] items-center justify-center gap-3 rounded-2xl bg-primary-700 px-6 text-[22px] font-bold text-white shadow-md hover:bg-primary-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-300"
      >
        <Icon icon={Recycle} size="lg" aria-hidden />
        {t("sell")}
      </Link>

      {todos.length > 0 && (
        <section aria-labelledby="home-todo" className="flex flex-col gap-2">
          <h2 id="home-todo" className="text-[19px] font-semibold text-neutral-900">{t("todo.title")}</h2>
          {todos.map((todo) => (
            <Link key={todo.key} href={todo.href} className="flex min-h-[64px] items-center justify-between gap-3 rounded-xl border-2 border-warning-400 bg-warning-50 px-4 text-[17px] font-semibold text-neutral-900 hover:bg-warning-100">
              {todo.text}
              <Icon icon={ChevronRight} size="md" aria-hidden />
            </Link>
          ))}
        </section>
      )}

      {ongoing.length > 0 && (
        <section aria-labelledby="home-ongoing" className="flex flex-col gap-2">
          <h2 id="home-ongoing" className="text-[19px] font-semibold text-neutral-900">{t("ongoing")}</h2>
          {ongoing.slice(0, 3).map((p) => (
            <Link key={p.id} href="/dashboard/pickups" className="flex min-h-[72px] items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 hover:bg-neutral-50">
              <span className="flex flex-col">
                <span className="text-[17px] font-semibold text-neutral-900">{tStatus(p.status)}</span>
                <span className="text-[15px] text-neutral-600">{p.pickupFormattedAddress}</span>
              </span>
              <Icon icon={ChevronRight} size="md" className="shrink-0 text-neutral-500" aria-hidden />
            </Link>
          ))}
        </section>
      )}

      {pickups !== null && ongoing.length === 0 && todos.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-[17px] leading-relaxed text-neutral-700">{t("empty")}</p>
      )}

      <Link href="/dashboard/money" className="grid grid-cols-2 gap-3">
        <span className="flex flex-col rounded-xl border border-neutral-200 bg-white p-4">
          <span className="text-[15px] text-neutral-600">{t("earned")}</span>
          <span className="text-[26px] font-bold text-neutral-900">৳{Math.round(earned).toLocaleString(t("numberLocale"))}</span>
        </span>
        <span className="flex flex-col rounded-xl border border-neutral-200 bg-white p-4">
          <span className="text-[15px] text-neutral-600">{t("points")}</span>
          <span className="text-[26px] font-bold text-neutral-900">{points === null ? "—" : points.toLocaleString(t("numberLocale"))}</span>
        </span>
      </Link>
    </main>
  );
}
