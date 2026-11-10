"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { BadgeCheck, Check, Phone, ShieldAlert, Star } from "lucide-react";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Map } from "@/components/Map";
import { ChatWidget } from "@/components/ChatWidget";
import { WhenPicker, describeWhen, whenToDate, type When } from "@/components/household/WhenPicker";
import {
  cancelPickupRequest,
  getPickupDetail,
  getPickupOffers,
  getPickupTracking,
  reschedulePickupRequest,
  type PickupOffer,
  type PickupRequestSummary,
  type PickupStatus,
  type TrackedCollector,
} from "@/lib/api/pickups";
import { acceptOffer } from "@/lib/api/offers";
import { createComplaint } from "@/lib/api/complaints";
import { resolveAvatarUrl } from "@/lib/api/users";
import { AuthApiError } from "@/lib/api/auth";
import {
  getTrackingSocket,
  PICKUP_ACCEPT_WEIGHTS_EVENT,
  PICKUP_LOCATION_EVENT,
  PICKUP_OFFER_CREATED_EVENT,
  PICKUP_REJECT_WEIGHTS_EVENT,
  type PickupLocationPayload,
  type PickupOfferCreatedPayload,
} from "@/lib/socket";
import { isPickupDateExpired, formatPickupStopReason, usePickupStopReasonLabel } from "@/lib/pickupStatus";
import { expectedTaka } from "@/lib/estimate";
import { orderNumber } from "@/lib/orderNumber";
import { cn } from "@/lib/utils";

const STEPS: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
const WITH_COLLECTOR: PickupStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

/** Item names as the household chose them in the sell flow ("কাগজ / পত্রিকা"). */
function useItemName() {
  const tSell = useTranslations("sell");
  return (category: string) => tSell(`items.${category}`);
}

function useTaka() {
  const locale = useLocale();
  const fmt = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  return (n: number) => `৳${fmt.format(Math.round(n * 100) / 100)}`;
}

/**
 * One household sale, from request to weighing. Each step shows only what
 * matters then, in plain words, with one main action.
 */
export function SaleCard({ pickup, onChanged }: { pickup: PickupRequestSummary; onChanged: () => void }) {
  const t = useTranslations("sale");
  const tSell = useTranslations("sell");
  const locale = useLocale();
  const status = pickup.status;
  const hasCollector = WITH_COLLECTOR.includes(status);
  const itemNames = pickup.items.map((i) => tSell(`items.${i.category}`)).join(", ");

  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5">
      <header className="flex flex-col gap-1">
        <p className="text-[14px] text-neutral-600">{t("order", { number: orderNumber(pickup.id) })}</p>
        <h3 className="text-[20px] font-bold leading-snug text-neutral-900">{itemNames}</h3>
        <p className="text-[16px] text-neutral-700">{describeWhen(pickup.pickupDate, (k) => tSell(k), locale)}</p>
        <p className="text-[15px] text-neutral-600">{pickup.pickupFormattedAddress}</p>
      </header>

      <Progress status={status} />

      {pickup.stoppedAt && <StoppedNotice pickup={pickup} />}

      {status === "PENDING" && <Offers pickup={pickup} onAccepted={onChanged} />}
      {hasCollector && <WithCollector pickup={pickup} />}

      <Actions pickup={pickup} onChanged={onChanged} />
    </article>
  );
}

/** A short list of plain sentences with ticks — not an icon stepper. */
function Progress({ status }: { status: PickupStatus }) {
  const t = useTranslations("sale.steps");
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex flex-col gap-2" aria-label={t("label")}>
      {STEPS.map((step, i) => {
        const done = i < current;
        const now = i === current;
        if (i > current + 1) return null; // only what's done, now, and next
        return (
          <li key={step} className={cn("flex items-center gap-3 text-[16px]", now ? "font-semibold text-neutral-900" : done ? "text-neutral-700" : "text-neutral-500")}>
            <span
              aria-hidden
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2",
                done ? "border-primary-600 bg-primary-600 text-white" : now ? "border-warning-500 bg-warning-50" : "border-neutral-300",
              )}
            >
              {done && <Icon icon={Check} size="sm" />}
            </span>
            <span>
              {t(step)}
              {now && <span className="sr-only"> ({t("now")})</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function StoppedNotice({ pickup }: { pickup: PickupRequestSummary }) {
  const t = useTranslations("sale");
  const labels = usePickupStopReasonLabel();
  const reason = formatPickupStopReason(pickup.latestStopReason, labels);
  return (
    <p role="status" className="rounded-xl bg-warning-50 p-4 text-[16px] leading-relaxed text-warning-900">
      {t("stopped", { reason: reason ?? "" })}
    </p>
  );
}

function Offers({ pickup, onAccepted }: { pickup: PickupRequestSummary; onAccepted: () => void }) {
  const t = useTranslations("sale.offers");
  const taka = useTaka();
  const itemName = useItemName();
  const [offers, setOffers] = React.useState<PickupOffer[] | null>(null);
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    getPickupOffers(pickup.id)
      .then(({ items }) => setOffers(items))
      .catch(() => setOffers([]));
  }, [pickup.id]);

  React.useEffect(() => {
    load();
    const socket = getTrackingSocket();
    const onNew = (o: PickupOfferCreatedPayload) => {
      if (o.pickupRequestId === pickup.id) setOffers((prev) => (prev && !prev.some((x) => x.id === o.id) ? [o, ...prev] : prev));
    };
    socket.on(PICKUP_OFFER_CREATED_EVENT, onNew);
    return () => {
      socket.off(PICKUP_OFFER_CREATED_EVENT, onNew);
    };
  }, [pickup.id, load]);

  async function take(offerId: string) {
    setBusy(true);
    setError(null);
    try {
      await acceptOffer(offerId);
      onAccepted();
    } catch (err) {
      setError(err instanceof AuthApiError && err.code === "COLLECTOR_UNAVAILABLE" ? t("unavailable") : t("failed"));
      load();
    } finally {
      setBusy(false);
      setConfirmId(null);
    }
  }

  if (offers === null) return <p className="text-[16px] text-neutral-600">{t("loading")}</p>;
  const pending = offers.filter((o) => o.status === "PENDING");
  if (pending.length === 0) return <p className="rounded-xl bg-neutral-50 p-4 text-[16px] leading-relaxed text-neutral-700">{t("none")}</p>;

  // Best expected money first.
  const sorted = [...pending].sort((a, b) => (b.estimatedTotal?.max ?? b.bidAmount) - (a.estimatedTotal?.max ?? a.bidAmount));

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      <h4 className="text-[18px] font-semibold text-neutral-900">{t("title", { count: sorted.length })}</h4>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {sorted.map((offer, i) => (
        <div key={offer.id} className={cn("flex flex-col gap-3 rounded-xl border-2 p-4", i === 0 ? "border-primary-500" : "border-neutral-200")}>
          {i === 0 && sorted.length > 1 && <span className="self-start rounded-full bg-primary-100 px-3 py-1 text-[14px] font-semibold text-primary-800">{t("best")}</span>}
          <div className="flex items-center gap-3">
            <Avatar src={resolveAvatarUrl(offer.collector.avatarUrl)} name={offer.collector.fullName} size="md" accent="collector" />
            <div className="flex flex-col">
              <span className="text-[17px] font-semibold text-neutral-900">{offer.collector.fullName}</span>
              <span className="text-[15px] text-neutral-600">
                {offer.collector.averageRating ? (
                  <>
                    <Icon icon={Star} size="sm" className="inline text-warning-500" aria-hidden /> {offer.collector.averageRating.toFixed(1)} · {t("ratings", { count: offer.collector.totalRatings ?? 0 })}
                  </>
                ) : (
                  t("new")
                )}
              </span>
            </div>
          </div>
          <dl className="flex flex-col gap-1 text-[16px]">
            {pickup.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3">
                <dt className="text-neutral-700">{t("rateFor", { item: itemName(item.category) })}</dt>
                <dd className="font-semibold text-neutral-900">{t("perKg", { amount: taka(offer.bidAmountsPerKg?.[item.category] ?? 0) })}</dd>
              </div>
            ))}
          </dl>
          {offer.estimatedTotal && (
            <p className="text-[16px] text-neutral-700">
              {t("youGet")} <span className="text-[22px] font-bold text-primary-800">{taka(offer.estimatedTotal.min)} – {taka(offer.estimatedTotal.max)}</span>
            </p>
          )}
          {confirmId === offer.id ? (
            <div className="flex flex-col gap-2">
              <p className="text-[16px] text-neutral-800">{t("confirm", { name: offer.collector.fullName })}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => void take(offer.id)} className="min-h-[52px] rounded-lg bg-primary-700 text-[17px] font-semibold text-white disabled:opacity-60">
                  {busy ? t("taking") : t("yes")}
                </button>
                <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="min-h-[52px] rounded-lg border-2 border-neutral-300 text-[17px] font-semibold text-neutral-800">
                  {t("no")}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmId(offer.id)} className="min-h-[52px] rounded-lg bg-primary-700 text-[18px] font-semibold text-white hover:bg-primary-800">
              {t("take")}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

function WithCollector({ pickup }: { pickup: PickupRequestSummary }) {
  const t = useTranslations("sale");
  const taka = useTaka();
  const itemName = useItemName();
  const [collector, setCollector] = React.useState<TrackedCollector | null>(null);
  const [home, setHome] = React.useState<{ lat: number; lng: number } | null>(null);
  const [collectorAt, setCollectorAt] = React.useState<{ lat: number; lng: number } | null>(null);

  React.useEffect(() => {
    getPickupTracking(pickup.id)
      .then((tr) => {
        setCollector(tr.collector);
        setHome(tr.pickupLocation);
        if (tr.collectorLocation) setCollectorAt({ lat: tr.collectorLocation.lat, lng: tr.collectorLocation.lng });
      })
      .catch(() => undefined);
    const socket = getTrackingSocket();
    const onLoc = (p: PickupLocationPayload) => p.pickupRequestId === pickup.id && setCollectorAt({ lat: p.lat, lng: p.lng });
    socket.on(PICKUP_LOCATION_EVENT, onLoc);
    return () => {
      socket.off(PICKUP_LOCATION_EVENT, onLoc);
    };
  }, [pickup.id]);

  const rates = pickup.bidAmountsPerKg ?? {};
  const expected = expectedTaka(pickup.items, rates);

  if (pickup.status === "VERIFYING_WEIGHTS") return <WeightsCheck pickup={pickup} />;

  return (
    <div className="flex flex-col gap-4">
      {collector && (
        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4">
          <div className="flex items-center gap-3">
            <Avatar src={resolveAvatarUrl(collector.avatarUrl)} name={collector.fullName} size="lg" accent="collector" />
            <div className="flex flex-col">
              <span className="text-[18px] font-semibold text-neutral-900">{collector.fullName}</span>
              <span className="flex items-center gap-1 text-[15px] text-primary-800">
                <Icon icon={BadgeCheck} size="sm" aria-hidden /> {t("verified")}
              </span>
              <span className="text-[15px] text-neutral-600">
                {collector.averageRating ? `★ ${collector.averageRating.toFixed(1)} · ` : ""}
                {t("pickupsDone", { count: collector.completedPickups ?? 0 })}
                {collector.vehicleNumber ? ` · ${collector.vehicleNumber}` : ""}
              </span>
            </div>
          </div>
          {collector.phone && (
            <a href={`tel:${collector.phone}`} className="flex min-h-[56px] items-center justify-center gap-2 rounded-lg bg-primary-700 text-[18px] font-semibold text-white hover:bg-primary-800">
              <Icon icon={Phone} size="md" aria-hidden />
              {t("call")}
            </a>
          )}
        </div>
      )}

      {/* The agreed price stays visible so the household can check the maths at the door. */}
      <div className="rounded-xl bg-primary-50 p-4">
        <p className="text-[16px] font-semibold text-neutral-900">{t("agreed")}</p>
        <dl className="mt-1 flex flex-col gap-0.5 text-[16px]">
          {pickup.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-3">
              <dt className="text-neutral-700">{t("offers.rateFor", { item: itemName(item.category) })}</dt>
              <dd className="font-semibold">{t("offers.perKg", { amount: taka(rates[item.category] ?? 0) })}</dd>
            </div>
          ))}
        </dl>
        {expected.max > 0 && (
          <p className="mt-2 text-[16px] text-neutral-700">
            {t("offers.youGet")} <span className="font-bold text-primary-800">{taka(expected.min)} – {taka(expected.max)}</span>
          </p>
        )}
      </div>

      <p className="flex gap-2 rounded-xl bg-neutral-50 p-4 text-[15px] leading-relaxed text-neutral-800">
        <Icon icon={ShieldAlert} size="md" className="shrink-0 text-warning-600" aria-hidden />
        {t("safety")}
      </p>

      {pickup.status === "EN_ROUTE" && home && (
        <Map
          center={collectorAt ?? home}
          marker={{ ...home, label: "🏠" }}
          routeOrigin={collectorAt ?? undefined}
          routeDestination={collectorAt ? home : undefined}
          zoom={14}
          className="h-[260px] w-full"
        />
      )}

      {collector && (
        <details className="rounded-xl border border-neutral-200">
          <summary className="flex min-h-[52px] cursor-pointer items-center px-4 text-[17px] font-semibold text-neutral-900">{t("message")}</summary>
          <div className="h-[360px] border-t border-neutral-200">
            <ChatWidget targetUserId={collector.id} targetUserName={collector.fullName} isActive showHeader={false} className="h-full rounded-none border-0" />
          </div>
        </details>
      )}
    </div>
  );
}

function WeightsCheck({ pickup }: { pickup: PickupRequestSummary }) {
  const t = useTranslations("sale.weights");
  const taka = useTaka();
  const itemName = useItemName();
  const [items, setItems] = React.useState<{ id: string; category: string; exactWeightKg: number | null }[] | null>(null);
  const [disagree, setDisagree] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [sent, setSent] = React.useState<"ok" | "rejected" | null>(null);

  React.useEffect(() => {
    getPickupDetail(pickup.id)
      .then(({ pickup: d }) => setItems(d.items))
      .catch(() => setItems([]));
  }, [pickup.id]);

  const rates = pickup.bidAmountsPerKg ?? {};
  const total = (items ?? []).reduce((s, i) => s + (i.exactWeightKg ?? 0) * (rates[i.category] ?? 0), 0);
  const socket = getTrackingSocket();

  if (sent) return <p role="status" className="rounded-xl bg-neutral-50 p-4 text-[16px]">{t(sent === "ok" ? "sentOk" : "sentRejected")}</p>;
  if (!items) return <p className="text-[16px] text-neutral-600">{t("loading")}</p>;

  return (
    <section aria-label={t("title")} className="flex flex-col gap-4 rounded-xl border-2 border-warning-400 bg-warning-50 p-4">
      <h4 className="text-[19px] font-bold text-neutral-900">{t("title")}</h4>
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 rounded-lg bg-white p-3">
            <span className="text-[16px] text-neutral-800">{t("line", { item: itemName(i.category), kg: i.exactWeightKg ?? 0, rate: taka(rates[i.category] ?? 0) })}</span>
            <span className="text-[18px] font-bold">{taka((i.exactWeightKg ?? 0) * (rates[i.category] ?? 0))}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between text-[18px] font-semibold">
        {t("total")} <span className="text-[30px] font-bold text-primary-800">{taka(total)}</span>
      </p>

      {disagree ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[16px] font-semibold">{t("whatWrong")}</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} placeholder={t("whatWrongHint")} className="rounded-lg border border-neutral-300 bg-white p-3 text-[17px]" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                socket.emit(PICKUP_REJECT_WEIGHTS_EVENT, { pickupRequestId: pickup.id, reason: reason.trim() || undefined });
                setSent("rejected");
              }}
              className="min-h-[52px] rounded-lg bg-neutral-800 text-[17px] font-semibold text-white"
            >
              {t("sendWrong")}
            </button>
            <button type="button" onClick={() => setDisagree(false)} className="min-h-[52px] rounded-lg border-2 border-neutral-300 bg-white text-[17px] font-semibold">
              {t("back")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              socket.emit(PICKUP_ACCEPT_WEIGHTS_EVENT, { pickupRequestId: pickup.id });
              setSent("ok");
            }}
            className="min-h-[60px] rounded-lg bg-primary-700 text-[19px] font-bold text-white hover:bg-primary-800"
          >
            {t("ok")}
          </button>
          <button type="button" onClick={() => setDisagree(true)} className="min-h-[52px] rounded-lg border-2 border-neutral-300 bg-white text-[17px] font-semibold text-neutral-800">
            {t("wrong")}
          </button>
        </div>
      )}
    </section>
  );
}

function Actions({ pickup, onChanged }: { pickup: PickupRequestSummary; onChanged: () => void }) {
  const t = useTranslations("sale.actions");
  const [mode, setMode] = React.useState<"none" | "reschedule" | "cancel" | "report">("none");
  const [when, setWhen] = React.useState<When>({ day: null, slot: null });
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);

  const stuck = WITH_COLLECTOR.includes(pickup.status) && (!!pickup.stoppedAt || isPickupDateExpired(pickup.pickupDate));
  const canReschedule = pickup.status === "PENDING";
  const canCancel = pickup.status === "PENDING" || stuck;
  const canReport = WITH_COLLECTOR.includes(pickup.status);
  if (!canReschedule && !canCancel && !canReport) return null;

  async function run(fn: () => Promise<unknown>, okText: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setDone(okText);
      setMode("none");
      onChanged();
    } catch {
      setError(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-neutral-100 pt-4">
      {done && <p role="status" className="text-[16px] text-primary-800">{done}</p>}
      {error && <ErrorBanner>{error}</ErrorBanner>}

      {mode === "none" && (
        <div className="flex flex-wrap gap-2">
          {canReschedule && <SecondaryButton onClick={() => setMode("reschedule")}>{t("reschedule")}</SecondaryButton>}
          {canReport && <SecondaryButton onClick={() => setMode("report")}>{t("report")}</SecondaryButton>}
          {canCancel && <SecondaryButton onClick={() => setMode("cancel")} danger>{t("cancel")}</SecondaryButton>}
        </div>
      )}

      {mode === "reschedule" && (
        <div className="flex flex-col gap-3">
          <WhenPicker value={when} onChange={setWhen} />
          <ConfirmRow
            busy={busy}
            disabled={when.day === null || when.slot === null}
            confirm={t("saveDate")}
            onConfirm={() => void run(() => reschedulePickupRequest(pickup.id, whenToDate(when.day!, when.slot!).toISOString()), t("dateChanged"))}
            onBack={() => setMode("none")}
            back={t("back")}
          />
        </div>
      )}

      {mode === "cancel" && (
        <div className="flex flex-col gap-3">
          <p className="text-[16px]">{t("cancelSure")}</p>
          <ConfirmRow busy={busy} confirm={t("yesCancel")} onConfirm={() => void run(() => cancelPickupRequest(pickup.id), t("cancelled"))} onBack={() => setMode("none")} back={t("keep")} danger />
        </div>
      )}

      {mode === "report" && (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[16px] font-semibold">{t("reportWhat")}</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} className="rounded-lg border border-neutral-300 bg-white p-3 text-[17px]" />
          </label>
          <ConfirmRow
            busy={busy}
            disabled={text.trim().length < 10}
            confirm={t("send")}
            onConfirm={() =>
              void run(() => {
                // Tied to this sale automatically — nobody types order or user IDs.
                const fd = new FormData();
                fd.append("requestId", pickup.id);
                fd.append("description", text.trim());
                return createComplaint(fd);
              }, t("reported"))
            }
            onBack={() => setMode("none")}
            back={t("back")}
          />
        </div>
      )}
    </div>
  );
}

function SecondaryButton({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("min-h-[48px] rounded-lg border-2 px-4 text-[16px] font-semibold", danger ? "border-error-200 text-error-700" : "border-neutral-300 text-neutral-800")}>
      {children}
    </button>
  );
}

function ConfirmRow(props: { busy: boolean; disabled?: boolean; confirm: string; back: string; onConfirm: () => void; onBack: () => void; danger?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        disabled={props.busy || props.disabled}
        onClick={props.onConfirm}
        className={cn("min-h-[52px] rounded-lg text-[17px] font-semibold text-white disabled:opacity-50", props.danger ? "bg-error-700" : "bg-primary-700")}
      >
        {props.confirm}
      </button>
      <button type="button" disabled={props.busy} onClick={props.onBack} className="min-h-[52px] rounded-lg border-2 border-neutral-300 text-[17px] font-semibold">
        {props.back}
      </button>
    </div>
  );
}
