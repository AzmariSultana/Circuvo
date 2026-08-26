"use client";

import * as React from "react";
import { Inbox } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { OfferListItem } from "@/components/OfferListItem";
import { AuthApiError } from "@/lib/api/auth";
import { acceptOffer } from "@/lib/api/offers";
import {
  getPickupOffers,
  type PickupOffer,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { resolveAvatarUrl } from "@/lib/api/users";
import {
  getTrackingSocket,
  PICKUP_OFFER_CREATED_EVENT,
  type PickupOfferCreatedPayload,
} from "@/lib/socket";
import { useTranslations } from "next-intl";

function resolveAcceptErrorMessage(err: unknown, t: any): string {
  if (err instanceof AuthApiError) {
    if (err.code === "FORBIDDEN") return t("offers.acceptErrors.FORBIDDEN");
    if (err.code === "NOT_FOUND") return t("offers.acceptErrors.NOT_FOUND");
    if (err.code === "PICKUP_NOT_OPEN") return t("offers.acceptErrors.PICKUP_NOT_OPEN");
    if (err.code === "OFFER_NOT_PENDING") return t("offers.acceptErrors.OFFER_NOT_PENDING");
    return t("offers.acceptErrors.UNKNOWN");
  }
  return t("offers.acceptErrors.UNKNOWN");
}

export function PickupOffersPanel({
  pickup,
  onOfferAccepted,
}: {
  pickup: PickupRequestSummary;
  onOfferAccepted: () => void;
}) {
  const [loadState, setLoadState] = React.useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [offers, setOffers] = React.useState<PickupOffer[]>([]);
  const t = useTranslations("pickups");

  const [acceptingOfferId, setAcceptingOfferId] = React.useState<string | null>(null);
  const [acceptErrors, setAcceptErrors] = React.useState<Record<string, string>>({});

  const fetchOffers = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    getPickupOffers(pickup.id)
      .then(({ items: offerRows }) => {
        setOffers(offerRows);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof AuthApiError) {
          setLoadError(err.code === "FORBIDDEN" ? t("offers.loadErrors.FORBIDDEN") : t("offers.loadErrors.NOT_FOUND"));
        } else {
          setLoadError(t("offers.loadErrors.UNKNOWN"));
        }
        setLoadState("error");
      });
  }, [pickup.id, t]);

  React.useEffect(() => {
    void fetchOffers();
  }, [fetchOffers]);

  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleOfferCreated(payload: PickupOfferCreatedPayload) {
      if (payload.pickupRequestId !== pickup.id) return;
      setOffers((prev) => {
        if (prev.some((offer) => offer.id === payload.id)) return prev;
        return [payload, ...prev];
      });
    }

    socket.on(PICKUP_OFFER_CREATED_EVENT, handleOfferCreated);
    return () => {
      socket.off(PICKUP_OFFER_CREATED_EVENT, handleOfferCreated);
    };
  }, [pickup.id]);

  async function handleAcceptOffer(offerId: string) {
    setAcceptErrors((prev) => {
      const next = { ...prev };
      delete next[offerId];
      return next;
    });
    setAcceptingOfferId(offerId);
    try {
      await acceptOffer(offerId);
      setAcceptingOfferId(null);
      onOfferAccepted();
    } catch (err) {
      setAcceptingOfferId(null);
      setAcceptErrors((prev) => ({ ...prev, [offerId]: resolveAcceptErrorMessage(err, t) }));
      if (
        err instanceof AuthApiError &&
        (err.code === "PICKUP_NOT_OPEN" || err.code === "OFFER_NOT_PENDING" || err.code === "NOT_FOUND")
      ) {
        void fetchOffers();
      }
    }
  }

  if (loadState === "loading") {
    return <div className="py-8 text-center text-body-sm text-neutral-500">{t("offers.loading")}</div>;
  }

  if (loadState === "error") {
    return <ErrorBanner className="mt-4">{loadError}</ErrorBanner>;
  }

  if (offers.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 mt-4 text-center bg-white/50 rounded-xl border border-neutral-100 animate-slide-up">
        <Icon icon={Inbox} size="lg" className="text-neutral-400" aria-hidden />
        <div>
          <p className="text-h4 text-neutral-900">{t("offers.noOffersTitle")}</p>
          <p className="mt-1 text-body-sm text-neutral-500">
            {t("offers.noOffersDesc")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 mt-6 pt-6 border-t border-neutral-100 animate-slide-up">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-neutral-900">{t("offers.availableOffers")}</h3>
        <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{t("offers.offersCount", { count: offers.length })}</span>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-2 pb-2">
        {offers.map((offer) => {
          const itemsWithoutExactWeight = pickup.items.filter((item) => typeof item.exactWeightKg !== "number").length;
          // The household only entered one total weight estimate, not a per-category
          // breakdown — split it evenly across categories still awaiting a weigh-in.
          const perItemEstimateMinKg = itemsWithoutExactWeight > 0 ? (pickup.estimatedMinKg ?? 0) / itemsWithoutExactWeight : 0;
          const perItemEstimateMaxKg = itemsWithoutExactWeight > 0 ? (pickup.estimatedMaxKg ?? 0) / itemsWithoutExactWeight : 0;
          const estimatedTotalBidRange = offer.bidAmountsPerKg
            ? pickup.items.reduce(
                (acc, item) => {
                  const bid = offer.bidAmountsPerKg?.[item.category] ?? 0;
                  if (typeof item.exactWeightKg === "number") {
                    return {
                      min: acc.min + bid * item.exactWeightKg,
                      max: acc.max + bid * item.exactWeightKg,
                    };
                  }
                  return {
                    min: acc.min + bid * perItemEstimateMinKg,
                    max: acc.max + bid * perItemEstimateMaxKg,
                  };
                },
                { min: 0, max: 0 }
              )
            : undefined;

          return (
            <React.Fragment key={offer.id}>
              {acceptErrors[offer.id] && <ErrorBanner>{acceptErrors[offer.id]}</ErrorBanner>}
              <OfferListItem
                offer={{
                  ...offer,
                  collector: {
                    ...offer.collector,
                    avatarUrl: resolveAvatarUrl(offer.collector.avatarUrl),
                  },
                }}
                pickupItems={pickup.items}
                estimatedTotalBidRange={estimatedTotalBidRange}
                isPickupOpen={pickup.status === "PENDING"}
                isAccepting={acceptingOfferId === offer.id}
                onAccept={(offerId) => void handleAcceptOffer(offerId)}
              />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
