"use client";

import { itemKey, useItemLabel } from "@/lib/materials";

import * as React from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import {
  BadgeCheck,
  Calendar,
  Camera,
  Check,
  Clock,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { Map } from "@/components/Map";
import { ChatWidget } from "@/components/ChatWidget";
import { WhenPicker, describeWhen, whenToDate, type When } from "@/components/household/WhenPicker";
import {
  cancelPickupRequest,
  confirmPickupWeights,
  getPickupDetail,
  getPickupOffers,
  getPickupTracking,
  openPickupToAll,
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
import { resolveApiError, resolveSocketError } from "@/lib/apiError";
import { publicEnv } from "@/lib/env";
import { toDisplayDigits } from "@/lib/phoneNumber";
import {
  getTrackingSocket,
  PICKUP_LOCATION_EVENT,
  PICKUP_OFFER_CREATED_EVENT,
  PICKUP_REJECT_WEIGHTS_EVENT,
  type PickupLocationPayload,
  type PickupOfferCreatedPayload,
  type PickupSocketAck,
} from "@/lib/socket";
import { isPickupDateExpired, formatPickupStopReason, usePickupStopReasonLabel } from "@/lib/pickupStatus";
import { expectedTaka } from "@/lib/estimate";
import { orderNumber } from "@/lib/orderNumber";
import { cn } from "@/lib/utils";

const STEPS: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
const WITH_COLLECTOR: PickupStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

const STATUS_BADGE_MAP: Record<PickupStatus, string> = {
  PENDING: "bg-warning-50 text-warning-700 border-warning-500/30",
  ASSIGNED: "bg-info-50 text-info-700 border-info-500/30",
  EN_ROUTE: "bg-info-50 text-info-700 border-info-500/30",
  ARRIVED: "bg-primary-50 text-primary-800 border-primary-200",
  VERIFYING_WEIGHTS: "bg-warning-50 text-warning-700 border-warning-500/40",
  COMPLETED: "bg-success-50 text-success-700 border-success-500/30",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

function resolvePhotoUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`;
}

function useItemName() {
  const tSell = useTranslations("sell");
  const label = useItemLabel((c) => tSell(`items.${c}`));
  // A family key ("PAPER") or an item (shows its material name, e.g. "কার্টন").
  return (x: string | { category: string; materialKey?: string | null }) => (typeof x === "string" ? tSell(`items.${x}`) : label(x));
}

function useTaka() {
  const locale = useLocale();
  const fmt = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  return (n: number) => `৳${fmt.format(Math.round(n * 100) / 100)}`;
}

/**
 * One household sale, from request to weighing. Responsive 12-col desktop grid
 * pairing status timeline & order actions on the left with live offers, tracking,
 * or weight check on the right.
 */
export function SaleCard({
  pickup,
  onChanged,
  onCompleted,
}: {
  pickup: PickupRequestSummary;
  onChanged: () => void;
  onCompleted?: (pickupId: string) => void;
}) {
  const t = useTranslations("sale");
  const tSell = useTranslations("sell");
  const tHomeStatus = useTranslations("home2.status");
  const locale = useLocale();
  const status = pickup.status;
  const hasCollector = WITH_COLLECTOR.includes(status);
  const itemName = useItemName();
  const itemNames = pickup.items.map((i) => itemName(i)).join(", ");

  return (
    <article className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
      <header className="flex flex-col gap-3 border-b border-[#DFECE5] bg-gradient-to-r from-[#F2FAF6] via-[#F9FCFA] to-[#FFFFFF] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-white px-2.5 py-1 font-data text-caption font-bold text-[#147D64] border border-[#CBEAD9]">
              {t("order", { number: orderNumber(pickup.id) })}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                STATUS_BADGE_MAP[status],
              )}
            >
              {tHomeStatus(status)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pickup.items.map((item) => (
              <span
                key={item.id ?? item.category}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFECE5] bg-white/95 px-2.5 py-1 text-body-sm font-bold text-neutral-900 shadow-sm"
              >
                <MaterialCategorySticker category={item.category} className="h-6 w-7" />
                <span>{itemName(item)}</span>
              </span>
            ))}
            {pickup.items.length === 0 && (
              <h3 className="font-heading text-h3 font-bold leading-snug text-neutral-900">{itemNames}</h3>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 text-body-sm text-neutral-600 sm:items-end sm:text-right shrink-0">
          <span className="inline-flex items-center gap-2 font-medium text-neutral-800">
            <Calendar className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
            <span>{describeWhen(pickup.pickupDate, (k) => tSell(k), locale)}</span>
          </span>
          {(pickup.pickupFormattedAddress || pickup.serviceArea) && (
            <span className="inline-flex items-start gap-2 text-body-sm text-neutral-600">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
              <span className="max-w-md">{pickup.pickupFormattedAddress ?? pickup.serviceArea ?? ""}</span>
            </span>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12 items-start">
        {/* Left column: Stepper, Stop notice & Order Actions */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <Progress status={status} />

          {pickup.stoppedAt && <StoppedNotice pickup={pickup} />}

          <Actions pickup={pickup} onChanged={onChanged} />
        </div>

        {/* Right column: Active Offers OR Assigned Collector / Tracking / Weights */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {status === "PENDING" && <Offers pickup={pickup} onAccepted={onChanged} />}
          {hasCollector && <WithCollector pickup={pickup} onChanged={onChanged} onCompleted={onCompleted} />}
        </div>
      </div>
    </article>
  );
}

function Progress({ status }: { status: PickupStatus }) {
  const t = useTranslations("sale.steps");
  const current = STEPS.indexOf(status);
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <ol className="flex flex-col gap-3" aria-label={t("label")}>
        {STEPS.map((step, i) => {
          const done = i < current;
          const now = i === current;
          if (i > current + 1) return null;
          return (
            <li
              key={step}
              className={cn(
                "flex items-center gap-3 text-body-sm",
                now ? "font-semibold text-neutral-900" : done ? "text-neutral-700" : "text-neutral-500",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                  done
                    ? "border-primary-700 bg-primary-700 text-white"
                    : now
                      ? "border-warning-500 bg-warning-50"
                      : "border-neutral-300 bg-white",
                )}
              >
                {done ? (
                  <Icon icon={Check} size="sm" />
                ) : now ? (
                  <span className="h-2 w-2 rounded-full bg-warning-700" />
                ) : null}
              </span>
              <span>
                {t(step)}
                {now && <span className="sr-only"> ({t("now")})</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StoppedNotice({ pickup }: { pickup: PickupRequestSummary }) {
  const t = useTranslations("sale");
  const labels = usePickupStopReasonLabel();
  const reason = formatPickupStopReason(pickup.latestStopReason, labels);
  return (
    <p role="status" className="rounded-xl border border-warning-500/50 bg-warning-50 p-4 text-body-sm leading-relaxed text-neutral-900">
      {t("stopped", { reason: reason ?? "" })}
    </p>
  );
}

function Offers({ pickup, onAccepted }: { pickup: PickupRequestSummary; onAccepted: () => void }) {
  const t = useTranslations("sale.offers");
  const tSale = useTranslations("sale");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const headingId = React.useId();
  const taka = useTaka();
  const itemName = useItemName();
  const [offers, setOffers] = React.useState<PickupOffer[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [openingToAll, setOpeningToAll] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadOffersKey, setReloadOffersKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    getPickupOffers(pickup.id)
      .then(({ items }) => {
        if (!active) return;
        setLoadError(null);
        setOffers(items);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadError")));
      });
    const socket = getTrackingSocket();
    const onNew = (o: PickupOfferCreatedPayload) => {
      if (o.pickupRequestId === pickup.id) {
        setOffers((prev) => (prev && !prev.some((x) => x.id === o.id) ? [o, ...prev] : prev));
      }
    };
    socket.on(PICKUP_OFFER_CREATED_EVENT, onNew);
    return () => {
      active = false;
      socket.off(PICKUP_OFFER_CREATED_EVENT, onNew);
    };
  }, [pickup.id, reloadOffersKey, t, tErrors, tFields]);

  async function take(offerId: string) {
    setBusy(true);
    setError(null);
    try {
      await acceptOffer(offerId);
      onAccepted();
    } catch (err) {
      setError(
        err instanceof AuthApiError && err.code === "COLLECTOR_UNAVAILABLE"
          ? t("unavailable")
          : resolveApiError(err, tErrors, tFields, t("failed")),
      );
      setLoadError(null);
      setReloadOffersKey((k) => k + 1);
    } finally {
      setBusy(false);
      setConfirmId(null);
    }
  }

  async function handleOpenToAll() {
    setOpeningToAll(true);
    setError(null);
    try {
      await openPickupToAll(pickup.id);
      onAccepted();
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("openToAllFailed")));
    } finally {
      setOpeningToAll(false);
    }
  }

  const exclusiveBanner = pickup.isExclusiveToPreferred ? (
    <div className="flex flex-col gap-3 rounded-xl border border-info-500/30 bg-info-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-body-sm leading-relaxed text-neutral-900">{t("exclusiveNotice")}</p>
      <button
        type="button"
        disabled={openingToAll || busy}
        onClick={() => void handleOpenToAll()}
        className="min-h-[48px] shrink-0 rounded-xl border border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 disabled:opacity-60 transition-colors"
      >
        {openingToAll ? t("openingToAll") : t("openToAll")}
      </button>
    </div>
  ) : null;

  if (offers === null) {
    if (loadError) {
      return (
        <div className="flex flex-col gap-3">
          {exclusiveBanner}
          <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-white p-4">
            <ErrorBanner>{loadError}</ErrorBanner>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setReloadOffersKey((k) => k + 1);
              }}
              className="min-h-[48px] self-start rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
            >
              {t("retry")}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <div
          role="status"
          aria-label={t("loading")}
          className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 rounded-full bg-neutral-200" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-[144px] rounded bg-neutral-200" />
              <div className="h-4 w-[112px] rounded bg-neutral-100" />
            </div>
          </div>
          <div className="h-12 w-full rounded-xl bg-neutral-100" />
        </div>
        {exclusiveBanner}
      </div>
    );
  }

  const pending = offers.filter((o) => o.status === "PENDING");
  if (pending.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {loadError && (
          <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-white p-4">
            <ErrorBanner>{loadError}</ErrorBanner>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setReloadOffersKey((k) => k + 1);
              }}
              className="min-h-[48px] self-start rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
            >
              {t("retry")}
            </button>
          </div>
        )}
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-neutral-200 text-neutral-600">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-body-sm leading-relaxed text-neutral-700">{t("none")}</p>
        </div>
        {exclusiveBanner}
      </div>
    );
  }

  const sorted = [...pending].sort((a, b) => (b.estimatedTotal?.max ?? b.bidAmount) - (a.estimatedTotal?.max ?? a.bidAmount));

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h4 id={headingId} className="font-heading text-h4 font-semibold text-neutral-900">
        {t("title", { count: sorted.length })}
      </h4>
      {loadError && (
        <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-white p-4">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setReloadOffersKey((k) => k + 1);
            }}
            className="min-h-[48px] self-start rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50"
          >
            {t("retry")}
          </button>
        </div>
      )}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {exclusiveBanner}

      <div className={cn("grid grid-cols-1 gap-4", sorted.length > 1 && "md:grid-cols-2")}>
        {sorted.map((offer, i) => (
          <div
            key={offer.id}
            className={cn(
              "flex flex-col justify-between gap-4 rounded-xl border-2 bg-white p-4 transition-shadow hover:shadow-sm",
              i === 0 ? "border-primary-600" : "border-neutral-200",
            )}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={resolveAvatarUrl(offer.collector.avatarUrl)} name={offer.collector.fullName} size="md" accent="collector" />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-body font-semibold text-neutral-900">{offer.collector.fullName}</span>
                    <span className="text-caption text-neutral-600">
                      {offer.collector.averageRating ? (
                        <>
                          <Icon icon={Star} size="sm" className="inline text-warning-500" aria-hidden />{" "}
                          {offer.collector.averageRating.toFixed(1)} · {t("ratings", { count: offer.collector.totalRatings ?? 0 })}
                        </>
                      ) : (
                        t("new")
                      )}
                      {offer.collector.vehicleType ? ` · ${tSale(`vehicleTypes.${offer.collector.vehicleType}`)}` : ""}
                    </span>
                  </div>
                </div>
                {i === 0 && sorted.length > 1 && (
                  <span className="shrink-0 rounded-full bg-primary-100 px-3 py-1 text-caption font-semibold text-primary-800">
                    {t("best")}
                  </span>
                )}
              </div>

              <dl className="flex flex-col gap-2 rounded-xl border border-[#DFECE5] bg-[#F7FCF9] p-3 text-body-sm">
                {pickup.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-neutral-800 font-medium">
                      <MaterialCategorySticker category={item.category} className="h-6 w-7 shrink-0" />
                      <span>{t("rateFor", { item: itemName(item) })}</span>
                    </dt>
                    <dd className="font-data font-bold tabular-nums text-[#147D64]">
                      {t("perKg", { amount: taka(offer.bidAmountsPerKg?.[itemKey(item)] ?? 0) })}
                    </dd>
                  </div>
                ))}
              </dl>

              {offer.estimatedTotal && (
                <p className="text-body-sm text-neutral-700">
                  {t("youGet")}{" "}
                  <span className="font-data text-data-lg font-bold tabular-nums text-primary-800">
                    {taka(offer.estimatedTotal.min)} – {taka(offer.estimatedTotal.max)}
                  </span>
                </p>
              )}
            </div>

            {confirmId === offer.id ? (
              <div className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
                <p className="text-body-sm font-medium text-neutral-800">{t("confirm", { name: offer.collector.fullName })}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void take(offer.id)}
                    className="min-h-[48px] rounded-xl bg-primary-700 text-body-sm font-semibold text-white disabled:opacity-60 hover:bg-primary-800 transition-colors"
                  >
                    {busy ? t("taking") : t("yes")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmId(null)}
                    className="min-h-[48px] rounded-xl border border-neutral-300 bg-white text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
                  >
                    {t("no")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmId(offer.id)}
                className="min-h-[48px] w-full rounded-xl bg-primary-700 px-4 text-body-sm font-semibold text-white hover:bg-primary-800 transition-colors"
              >
                {t("take")}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function WithCollector({
  pickup,
  onChanged,
  onCompleted,
}: {
  pickup: PickupRequestSummary;
  onChanged: () => void;
  onCompleted?: (pickupId: string) => void;
}) {
  const t = useTranslations("sale");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const taka = useTaka();
  const itemName = useItemName();
  const [collector, setCollector] = React.useState<TrackedCollector | null>(null);
  const [home, setHome] = React.useState<{ lat: number; lng: number } | null>(null);
  const [collectorAt, setCollectorAt] = React.useState<{ lat: number; lng: number } | null>(null);
  const [routeInfo, setRouteInfo] = React.useState<{ distance: string; duration: string } | null>(null);
  const [trackingLoaded, setTrackingLoaded] = React.useState(false);
  const [trackingError, setTrackingError] = React.useState<string | null>(null);
  const [reloadTrackingKey, setReloadTrackingKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    getPickupTracking(pickup.id)
      .then((tr) => {
        if (!active) return;
        setTrackingError(null);
        setCollector(tr.collector);
        setHome(tr.pickupLocation);
        if (tr.collectorLocation) setCollectorAt({ lat: tr.collectorLocation.lat, lng: tr.collectorLocation.lng });
        setTrackingLoaded(true);
      })
      .catch((err) => {
        if (!active) return;
        setTrackingError(resolveApiError(err, tErrors, tFields, t("trackingLoadError")));
        setTrackingLoaded(true);
      });
    const socket = getTrackingSocket();
    const onLoc = (p: PickupLocationPayload) => p.pickupRequestId === pickup.id && setCollectorAt({ lat: p.lat, lng: p.lng });
    socket.on(PICKUP_LOCATION_EVENT, onLoc);
    return () => {
      active = false;
      socket.off(PICKUP_LOCATION_EVENT, onLoc);
    };
  }, [pickup.id, reloadTrackingKey, t, tErrors, tFields]);

  const rates = pickup.bidAmountsPerKg ?? {};
  const expected = expectedTaka(pickup.items, rates);
  const weightRejections = pickup.weightRejectionCount ?? 0;

  if (pickup.status === "VERIFYING_WEIGHTS") {
    return <WeightsCheck pickup={pickup} onChanged={onChanged} onCompleted={onCompleted} />;
  }

  const collectorVehicleParts = [
    collector?.vehicleType ? t(`vehicleTypes.${collector.vehicleType}`) : null,
    collector?.vehicleNumber || null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {pickup.status === "ARRIVED" && (
        pickup.handoverVerified ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-success-500/40 bg-success-50 p-4 text-body-sm font-semibold text-neutral-900"
          >
            <Icon icon={ShieldCheck} size="md" className="shrink-0 text-success-700" aria-hidden />
            <span>{t("handover.verified")}</span>
          </div>
        ) : pickup.handoverCode ? (
          <section
            aria-label={t("handover.title")}
            className="flex flex-col gap-3 rounded-xl border-2 border-primary-600 bg-primary-50 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-body font-bold text-primary-900">
                <Icon icon={ShieldCheck} size="md" className="shrink-0 text-primary-700" aria-hidden />
                <span>{t("handover.title")}</span>
              </div>
              <p className="text-body-sm leading-relaxed text-neutral-800">{t("handover.description")}</p>
            </div>
            <p className="shrink-0 rounded-xl border border-primary-200 bg-white px-6 py-3 text-center font-data text-data-xl font-bold tracking-[0.25em] text-primary-900 select-all">
              {toDisplayDigits(pickup.handoverCode, locale)}
            </p>
          </section>
        ) : null
      )}

      {pickup.status === "ARRIVED" && weightRejections > 0 && (
        <div
          role="status"
          className={cn(
            "flex flex-col gap-2 rounded-xl border-2 p-4 text-body-sm leading-relaxed text-neutral-900",
            weightRejections >= 3 ? "border-error-500 bg-error-50" : "border-warning-500 bg-warning-50",
          )}
        >
          <p className="font-semibold">
            {weightRejections >= 3
              ? t("weights.lockedNotice")
              : weightRejections >= 2
                ? t("weights.escalatedNotice")
                : t("weights.waitingReweigh")}
          </p>
          {pickup.lastWeightRejectionReason && (
            <p className="text-body-sm text-neutral-700">
              {t("weights.rejectedReasonNote", { reason: pickup.lastWeightRejectionReason })}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {!trackingLoaded ? (
          <div aria-hidden="true" className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 rounded-full bg-neutral-200" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-4 w-[144px] rounded bg-neutral-200" />
                <div className="h-4 w-[112px] rounded bg-neutral-100" />
              </div>
            </div>
            <div className="h-12 w-full rounded-xl bg-neutral-100" />
          </div>
        ) : trackingError && !collector ? (
          <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-white p-4">
            <ErrorBanner>{trackingError}</ErrorBanner>
            <button
              type="button"
              onClick={() => {
                setTrackingLoaded(false);
                setTrackingError(null);
                setReloadTrackingKey((k) => k + 1);
              }}
              className="min-h-[48px] self-start rounded-xl border border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50"
            >
              {tCommon("retry")}
            </button>
          </div>
        ) : collector ? (
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={resolveAvatarUrl(collector.avatarUrl)} name={collector.fullName} size="lg" accent="collector" />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-body font-semibold text-neutral-900">{collector.fullName}</span>
                <span className="flex items-center gap-1 text-caption font-medium text-primary-800">
                  <Icon icon={BadgeCheck} size="sm" aria-hidden /> {t("verified")}
                </span>
                <span className="flex flex-wrap items-center gap-1 text-caption text-neutral-600">
                  {collector.averageRating ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-neutral-800">
                      <Star className="h-3.5 w-3.5 fill-warning-500 text-warning-500" aria-hidden="true" />
                      <span>{collector.averageRating.toFixed(1)} ·</span>
                    </span>
                  ) : null}
                  <span>{t("pickupsDone", { count: collector.completedPickups ?? 0 })}</span>
                  {collectorVehicleParts.length > 0 ? <span>· {collectorVehicleParts.join(" · ")}</span> : null}
                </span>
              </div>
            </div>
            {collector.phone && (
              <a
                href={`tel:${collector.phone}`}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 text-body-sm font-semibold text-white hover:bg-primary-800 transition-colors"
              >
                <Icon icon={Phone} size="sm" aria-hidden />
                {t("call")}
              </a>
            )}
          </div>
        ) : null}

        <div className="flex flex-col justify-between rounded-2xl border border-[#CBEAD9] bg-gradient-to-br from-[#EFF9F4] to-[#F7FCF9] p-4 shadow-sm">
          <div>
            <p className="text-body-sm font-bold text-neutral-900">{t("agreed")}</p>
            <dl className="mt-2.5 flex flex-col gap-2 text-body-sm">
              {pickup.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 font-medium text-neutral-800">
                    <MaterialCategorySticker category={item.category} className="h-6 w-7 shrink-0" />
                    <span>{t("offers.rateFor", { item: itemName(item) })}</span>
                  </dt>
                  <dd className="font-data font-bold tabular-nums text-[#147D64]">
                    {t("offers.perKg", { amount: taka(rates[itemKey(item)] ?? 0) })}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          {expected.max > 0 && (
            <p className="mt-3 border-t border-[#CBEAD9] pt-2.5 text-body-sm text-neutral-700">
              {t("offers.youGet")}{" "}
              <span className="font-data text-data-base font-extrabold tabular-nums text-[#0F6E52]">
                {taka(expected.min)} – {taka(expected.max)}
              </span>
            </p>
          )}
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-caption sm:text-body-sm leading-relaxed text-neutral-700">
        <Icon icon={ShieldAlert} size="sm" className="mt-1 shrink-0 text-warning-700" aria-hidden />
        <span>{t("safety")}</span>
      </p>

      {pickup.status === "EN_ROUTE" && home && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#CBEAD9] bg-[#F5FBF8] p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="inline-flex items-center gap-2 text-body-sm font-bold text-neutral-900">
              <Navigation className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t("liveTrackingTitle")}</span>
            </span>
            {routeInfo && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8D6F5] bg-[#EBF3FE] px-3 py-1 font-data text-caption font-bold text-[#1D5B9E]">
                <span>{routeInfo.duration}</span>
                <span>·</span>
                <span>{routeInfo.distance}</span>
              </span>
            )}
          </div>
          <Map
            center={collectorAt ?? home}
            marker={{ ...home, label: "HOME" }}
            routeOrigin={collectorAt ?? undefined}
            routeDestination={collectorAt ? home : undefined}
            onRouteCalculated={setRouteInfo}
            zoom={14}
            className="h-[280px] w-full"
          />
        </div>
      )}

      {collector && (
        <details className="group overflow-hidden rounded-2xl border border-[#CBEAD9] bg-white shadow-sm">
          <summary className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 bg-gradient-to-r from-[#F2FAF6] via-[#F9FCFA] to-[#FFFFFF] px-4 text-body-sm font-bold text-neutral-900 hover:bg-[#EAF8F2] transition-colors">
            <span className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#147D64] border border-[#CBEAD9]">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("message")}</span>
            </span>
            <span className="rounded-full bg-[#EAF8F2] px-2.5 py-0.5 text-caption font-semibold text-[#147D64] border border-[#CBEAD9]">
              {collector.fullName}
            </span>
          </summary>
          <div className="h-[360px] border-t border-[#DFECE5]">
            <ChatWidget targetUserId={collector.id} targetUserName={collector.fullName} isActive showHeader={false} className="h-full rounded-none border-0" />
          </div>
        </details>
      )}
    </div>
  );
}

function WeightsCheck({
  pickup,
  onChanged,
  onCompleted,
}: {
  pickup: PickupRequestSummary;
  onChanged: () => void;
  onCompleted?: (pickupId: string) => void;
}) {
  const t = useTranslations("sale.weights");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const taka = useTaka();
  const itemName = useItemName();
  const [items, setItems] = React.useState<{ id: string; category: string; exactWeightKg: number | null }[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [scalePhotoUrls, setScalePhotoUrls] = React.useState<Record<string, string>>(pickup.scalePhotoUrls ?? {});
  const [previewPhotoUrl, setPreviewPhotoUrl] = React.useState<string | null>(null);
  const [disagree, setDisagree] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [busyAction, setBusyAction] = React.useState<"cash" | "online" | "reject" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<"ok" | "cashOk" | "rejected" | "escalated" | null>(null);
  const mountedRef = React.useRef(true);
  const [reloadDetailKey, setReloadDetailKey] = React.useState(0);
  const busy = busyAction !== null;

  React.useEffect(() => {
    mountedRef.current = true;
    let active = true;
    getPickupDetail(pickup.id)
      .then(({ pickup: d }) => {
        if (!active) return;
        setLoadError(null);
        setItems(d.items);
        setScalePhotoUrls(d.weightRecord?.scalePhotoUrls ?? d.scalePhotoUrls ?? pickup.scalePhotoUrls ?? {});
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadError")));
      });
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [pickup.id, pickup.scalePhotoUrls, reloadDetailKey, t, tErrors, tFields]);

  React.useEffect(() => {
    if (!previewPhotoUrl) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewPhotoUrl(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [previewPhotoUrl]);

  const rates = pickup.bidAmountsPerKg ?? {};
  const total = (items ?? []).reduce((s, i) => s + (i.exactWeightKg ?? 0) * (rates[itemKey(i)] ?? 0), 0);
  const priorRejections = pickup.weightRejectionCount ?? 0;
  const quickReasons = [
    t("quickReasons.lowReading"),
    t("quickReasons.tareMissing"),
    t("quickReasons.notWeighedSeparately"),
  ];

  async function confirmWeights(cashReceived: boolean) {
    setBusyAction(cashReceived ? "cash" : "online");
    setError(null);
    try {
      await confirmPickupWeights(pickup.id, cashReceived);
      if (!mountedRef.current) return;
      setSent(cashReceived ? "cashOk" : "ok");
      onCompleted?.(pickup.id);
      onChanged();
    } catch (err) {
      if (!mountedRef.current) return;
      setError(resolveApiError(err, tErrors, tFields, t("submitFailed")));
    } finally {
      if (mountedRef.current) setBusyAction(null);
    }
  }

  function submitReject(payload: Record<string, unknown>) {
    const socket = getTrackingSocket();
    if (!socket.connected) socket.connect();
    setBusyAction("reject");
    setError(null);
    socket.timeout(8000).emit(PICKUP_REJECT_WEIGHTS_EVENT, payload, (err: Error | null, ack?: PickupSocketAck) => {
      if (!mountedRef.current) return;
      setBusyAction(null);
      if (err) {
        setError(t("submitFailed"));
        return;
      }
      if (!ack?.ok) {
        setError(resolveSocketError(ack?.error, tErrors, tFields, t("submitFailed")));
        return;
      }
      setSent(ack.escalated || ack.weightDisputeEscalated ? "escalated" : "rejected");
    });
  }

  if (sent) {
    return (
      <p role="status" className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-body-sm leading-relaxed text-neutral-900">
        {sent === "cashOk"
          ? t("sentCashOk")
          : sent === "ok"
            ? t("sentOk")
            : sent === "escalated"
              ? t("sentEscalated")
              : t("sentRejected")}
      </p>
    );
  }

  if (!items) {
    if (loadError) {
      return (
        <div className="flex flex-col gap-3 rounded-xl border-2 border-warning-500 bg-warning-50 p-4">
          <ErrorBanner>{loadError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setReloadDetailKey((k) => k + 1);
            }}
            className="min-h-[48px] self-start rounded-xl border border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50"
          >
            {t("retry")}
          </button>
        </div>
      );
    }
    return (
      <div
        role="status"
        aria-label={t("loading")}
        className="flex flex-col gap-3 rounded-xl border-2 border-warning-500 bg-warning-50 p-4 animate-pulse"
      >
        <div className="h-5 w-[192px] rounded bg-neutral-200" />
        <div className="h-14 rounded-lg bg-white" />
        <div className="h-14 rounded-lg bg-white" />
      </div>
    );
  }

  return (
    <section aria-label={t("title")} className="flex flex-col gap-4 rounded-xl border-2 border-warning-500 bg-warning-50 p-5">
      <h4 className="font-heading text-h4 font-bold text-neutral-900">{t("title")}</h4>
      {priorRejections >= 2 && (
        <p className="rounded-xl border border-warning-500 bg-white p-3 text-body-sm leading-relaxed text-neutral-800">
          {t("supportNotifiedReminder")}
        </p>
      )}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const rawUrl = scalePhotoUrls[itemKey(i)];
          const scalePhotoSrc = rawUrl ? resolvePhotoUrl(rawUrl) : null;
          return (
            <li key={i.id} className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-warning-500/25 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-body-sm font-bold text-neutral-900">
                  <MaterialCategorySticker category={i.category} className="h-8 w-9 shrink-0" />
                  <span>
                    {t("line", { item: itemName(i), kg: i.exactWeightKg ?? 0, rate: taka(rates[itemKey(i)] ?? 0) })}
                  </span>
                </span>
                <span className="font-data text-data-base font-extrabold tabular-nums text-[#0F6E52]">
                  {taka((i.exactWeightKg ?? 0) * (rates[itemKey(i)] ?? 0))}
                </span>
              </div>
              {scalePhotoSrc && (
                <button
                  type="button"
                  onClick={() => setPreviewPhotoUrl(scalePhotoSrc)}
                  className="flex min-h-[48px] items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-left hover:bg-neutral-100 transition-colors"
                >
                  <Image
                    src={scalePhotoSrc}
                    alt={t("scalePhotoAlt", { item: itemName(i) })}
                    width={56}
                    height={56}
                    unoptimized
                    className="h-12 w-12 shrink-0 rounded-md object-cover border border-neutral-200"
                  />
                  <span className="flex items-center gap-2 text-body-sm font-semibold text-primary-700">
                    <Icon icon={Camera} size="sm" aria-hidden />
                    {t("viewScalePhoto")}
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {previewPhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("scalePhotoModalTitle")}
          onClick={() => setPreviewPhotoUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            aria-label={t("closePhoto")}
            onClick={() => setPreviewPhotoUrl(null)}
            className="absolute right-4 top-4 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <Image
            src={previewPhotoUrl}
            alt={t("scalePhotoModalTitle")}
            width={1200}
            height={1200}
            unoptimized
            onClick={(event: React.MouseEvent<HTMLImageElement>) => event.stopPropagation()}
            className="h-auto w-auto max-h-[85vh] max-w-full rounded-lg object-contain"
          />
        </div>
      )}
      <p className="flex items-baseline justify-between border-t border-warning-500/30 pt-3 text-body font-semibold text-neutral-900">
        {t("total")}{" "}
        <span className="font-data text-data-xl font-bold tabular-nums text-primary-800">{taka(total)}</span>
      </p>

      {disagree ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-body-sm font-semibold text-neutral-900">{t("whatWrong")}</span>
            <div className="flex flex-wrap gap-2">
              {quickReasons.map((chip) => {
                const active = reason.trim() === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    disabled={busy}
                    onClick={() => setReason(active ? "" : chip)}
                    className={cn(
                      "min-h-[48px] rounded-xl border px-4 py-2 text-left text-body-sm font-semibold transition-colors",
                      active
                        ? "border-primary-700 bg-primary-50 text-primary-900"
                        : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                    )}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <textarea
              aria-label={t("whatWrong")}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              maxLength={300}
              disabled={busy}
              placeholder={t("whatWrongHint")}
              className="rounded-xl border border-neutral-300 bg-white p-3 text-body-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => submitReject({ pickupRequestId: pickup.id, reason: reason.trim() || undefined })}
              className="min-h-[48px] rounded-xl bg-neutral-900 text-body-sm font-semibold text-white disabled:opacity-60 hover:bg-neutral-800 transition-colors"
            >
              {busyAction === "reject" ? t("sending") : t("sendWrong")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setDisagree(false);
              }}
              className="min-h-[48px] rounded-xl border border-neutral-300 bg-white text-body-sm font-semibold text-neutral-800 disabled:opacity-60 hover:bg-neutral-50 transition-colors"
            >
              {t("back")}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmWeights(true)}
            className="min-h-[48px] rounded-xl bg-primary-700 px-4 text-body-sm font-bold text-white hover:bg-primary-800 disabled:opacity-60 transition-colors sm:col-span-2"
          >
            {busyAction === "cash" ? t("confirming") : t("confirmCash")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmWeights(false)}
            className="min-h-[48px] rounded-xl border border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 disabled:opacity-60 transition-colors"
          >
            {busyAction === "online" ? t("confirming") : t("confirmOnline")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError(null);
              setDisagree(true);
            }}
            className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60 transition-colors sm:col-span-3"
          >
            {t("wrong")}
          </button>
        </div>
      )}
    </section>
  );
}

function Actions({ pickup, onChanged }: { pickup: PickupRequestSummary; onChanged: () => void }) {
  const t = useTranslations("sale.actions");
  const tComplaintFields = useTranslations("complaints.newModal.fields");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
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
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("failed")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {done && <p role="status" className="text-body-sm font-medium text-primary-800">{done}</p>}
      {error && <ErrorBanner>{error}</ErrorBanner>}

      {mode === "none" && (
        <div className="flex flex-wrap gap-2">
          {canReschedule && <SecondaryButton onClick={() => setMode("reschedule")}>{t("reschedule")}</SecondaryButton>}
          {canReport && <SecondaryButton onClick={() => setMode("report")}>{t("report")}</SecondaryButton>}
          {canCancel && <SecondaryButton onClick={() => setMode("cancel")} danger>{t("cancel")}</SecondaryButton>}
        </div>
      )}

      {mode === "reschedule" && (
        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <WhenPicker value={when} onChange={setWhen} />
          <ConfirmRow
            busy={busy}
            disabled={when.day === null || when.slot === null}
            confirm={t("saveDate")}
            onConfirm={() =>
              void run(
                () => reschedulePickupRequest(pickup.id, whenToDate(when.day!, when.slot!).toISOString()),
                t("dateChanged"),
              )
            }
            onBack={() => setMode("none")}
            back={t("back")}
          />
        </div>
      )}

      {mode === "cancel" && (
        <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-error-50 p-4">
          <p className="text-body-sm font-medium text-neutral-900">{t("cancelSure")}</p>
          <ConfirmRow
            busy={busy}
            confirm={t("yesCancel")}
            onConfirm={() => void run(() => cancelPickupRequest(pickup.id), t("cancelled"))}
            onBack={() => setMode("none")}
            back={t("keep")}
            danger
          />
        </div>
      )}

      {mode === "report" && (
        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <label className="flex flex-col gap-2">
            <span className="text-body-sm font-semibold text-neutral-900">{t("reportWhat")}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              maxLength={1000}
              // Send stays disabled under 10 characters (the server's minimum); the hint says why.
              placeholder={tComplaintFields("descriptionPlaceholder")}
              className="rounded-xl border border-neutral-300 bg-white p-3 text-body-sm"
            />
          </label>
          <ConfirmRow
            busy={busy}
            disabled={text.trim().length < 10}
            confirm={t("send")}
            onConfirm={() =>
              void run(() => {
                const fd = new FormData();
                fd.append("requestId", pickup.id);
                fd.append("description", text.trim());
                return createComplaint(fd).then(() => setText(""));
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
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-[48px] flex-1 rounded-xl border bg-white px-4 text-body-sm font-semibold transition-colors",
        danger
          ? "border-error-500/40 text-error-700 hover:bg-error-50"
          : "border-neutral-300 text-neutral-800 hover:bg-neutral-50",
      )}
    >
      {children}
    </button>
  );
}

function ConfirmRow(props: {
  busy: boolean;
  disabled?: boolean;
  confirm: string;
  back: string;
  onConfirm: () => void;
  onBack: () => void;
  danger?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        disabled={props.busy || props.disabled}
        onClick={props.onConfirm}
        className={cn(
          "min-h-[48px] rounded-xl px-3 text-body-sm font-semibold text-white disabled:opacity-50 transition-colors",
          props.danger ? "bg-error-700 hover:bg-error-500" : "bg-primary-700 hover:bg-primary-800",
        )}
      >
        {props.confirm}
      </button>
      <button
        type="button"
        disabled={props.busy}
        onClick={props.onBack}
        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-3 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
      >
        {props.back}
      </button>
    </div>
  );
}
