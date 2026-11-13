"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  Phone,
  Route,
  Search,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ActiveJobTracker } from "@/components/ActiveJobTracker";
import { Avatar } from "@/components/Avatar";
import { formatDate } from "@/components/AvailableJobListItem";
import { ChatWidget } from "@/components/ChatWidget";
import { CollectorEmptyState } from "@/components/CollectorEmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { describeWhen } from "@/components/household/WhenPicker";
import { Map } from "@/components/Map";
import { AuthApiError } from "@/lib/api/auth";
import { getUnreadMessageSenders, type Message } from "@/lib/api/messages";
import { formatEstimatedWeightRange } from "@/lib/api/pickups";
import { getActiveRoute, getSuggestedRoute, startRoute, type SuggestedRoute } from "@/lib/api/routes";
import { resolveAvatarUrl } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  buildRouteMapWaypoints,
  groupHasSingleDate,
  groupRouteStopsByHousehold,
  type GroupedRouteStop,
} from "@/lib/routeGrouping";
import { CHAT_RECEIVE_MESSAGE_EVENT, getTrackingSocket } from "@/lib/socket";
import { cn, formatAddressParts } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";

type LoadState = "loading" | "ready" | "error" | "already_active" | "no_origin";

export function RoutePlannerView() {
  const t = useTranslations("routePlannerView");
  const tSell = useTranslations("sell");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    maximumFractionDigits: 1,
  });
  const intFmt = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD");

  const categoryLabel = React.useCallback(
    (category: string) => (isWasteCategory(category) ? tWaste(`${category}.label`) : category),
    [tWaste],
  );
  const { user } = useAuth();
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [route, setRoute] = React.useState<SuggestedRoute | null>(null);
  const [excludedPickupIds, setExcludedPickupIds] = React.useState<Set<string>>(new Set());
  const [starting, setStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [isNearbyOpen, setIsNearbyOpen] = React.useState(false);
  const [isMapOpen, setIsMapOpen] = React.useState(false);
  const [openChatRequesterId, setOpenChatRequesterId] = React.useState<string | null>(null);
  const [unreadRequesterIds, setUnreadRequesterIds] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getUnreadMessageSenders()
      .then((res) => {
        if (!cancelled) setUnreadRequesterIds((prev) => new Set([...prev, ...res.senderIds]));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  React.useEffect(() => {
    if (!user) return;
    const socket = getTrackingSocket();
    function handleReceiveMessage(msg: Message) {
      if (msg.receiverId !== user!.id) return;
      setUnreadRequesterIds((prev) => {
        if (prev.has(msg.senderId)) return prev;
        const next = new Set(prev);
        next.add(msg.senderId);
        return next;
      });
    }
    socket.on(CHAT_RECEIVE_MESSAGE_EVENT, handleReceiveMessage);
    return () => {
      socket.off(CHAT_RECEIVE_MESSAGE_EVENT, handleReceiveMessage);
    };
  }, [user]);

  function toggleChat(requesterId: string) {
    setOpenChatRequesterId((prev) => (prev === requesterId ? null : requesterId));
    setUnreadRequesterIds((prev) => {
      if (!prev.has(requesterId)) return prev;
      const next = new Set(prev);
      next.delete(requesterId);
      return next;
    });
  }

  const fetchRoute = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    getActiveRoute()
      .then(({ routePlan }) => {
        if (routePlan) {
          setLoadState("already_active");
          return;
        }
        return getSuggestedRoute()
          .then((suggested) => {
            setRoute(suggested);
            setExcludedPickupIds(new Set());
            setLoadState("ready");
          })
          .catch((err: unknown) => {
            if (err instanceof AuthApiError && err.code === "NO_ORIGIN") {
              setLoadState("no_origin");
              return;
            }
            setLoadError(resolveApiError(err, tErrors, tFields, t("loadErrors.generic")));
            setLoadState("error");
          });
      })
      .catch((err: unknown) => {
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadErrors.generic")));
        setLoadState("error");
      });
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    fetchRoute();
  }, [fetchRoute]);

  function toggleGroup(group: GroupedRouteStop) {
    const allExcluded = group.pickups.every((p) => excludedPickupIds.has(p.id));
    setExcludedPickupIds((prev) => {
      const next = new Set(prev);
      for (const pickup of group.pickups) {
        if (allExcluded) next.delete(pickup.id);
        else next.add(pickup.id);
      }
      return next;
    });
  }

  function handleStart() {
    if (!route) return;
    const includedIds = route.stops
      .map((s) => s.pickup.id)
      .filter((id) => !excludedPickupIds.has(id));
    if (includedIds.length === 0) {
      setStartError(t("includeAtLeastOneStop"));
      return;
    }
    setStartError(null);
    setStarting(true);
    startRoute(includedIds)
      .then(() => {
        setLoadState("already_active");
      })
      .catch((err: unknown) => {
        setStarting(false);
        setStartError(resolveApiError(err, tErrors, tFields, t("startFailed")));
      });
  }

  if (loadState === "loading") {
    return (
      <div
        role="status"
        aria-label={t("calculating")}
        className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-12 shadow-sm"
      >
        <div className="mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-role-collector-700" />
        <p className="text-body-sm font-semibold text-neutral-600">{t("calculating")}</p>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <ErrorBanner>{loadError}</ErrorBanner>
        <button
          type="button"
          onClick={() => fetchRoute()}
          className="min-h-[48px] shrink-0 self-start rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50 sm:self-auto"
        >
          {tCommon("retry")}
        </button>
      </div>
    );
  }

  if (loadState === "already_active") {
    return <ActiveJobTracker />;
  }

  if (loadState === "no_origin") {
    return (
      <CollectorEmptyState
        icon={MapPin}
        tone="amber"
        title={t("noOrigin.title")}
        description={t("noOrigin.description")}
      >
        <Link
          href="/collector/profile"
          className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
        >
          {t("noOrigin.goToProfile")}
        </Link>
      </CollectorEmptyState>
    );
  }

  if (!route) return null;

  const upcomingPickupsPanel = route.upcomingPickups.length > 0 && (
    <section
      aria-labelledby="upcoming-pickups-heading"
      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning-500/20 bg-warning-50 px-5 py-4">
        <div>
          <h3 id="upcoming-pickups-heading" className="font-heading text-h4 font-semibold text-neutral-900">
            {t("upcomingPickups.title")}
          </h3>
          <p className="mt-1 text-caption text-neutral-600">{t("upcomingPickups.description")}</p>
        </div>
        <span className="rounded-full border border-warning-500/30 bg-white px-3 py-1 text-caption font-semibold text-warning-700">
          {t("upcomingPickups.count", { count: route.upcomingPickups.length })}
        </span>
      </div>

      <div className="divide-y divide-neutral-200">
        {route.upcomingPickups.map((pickup) => {
          const customerName = pickup.requester?.fullName ?? t("householdFallback");
          return (
            <div key={pickup.id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar
                    src={resolveAvatarUrl(pickup.requester?.avatarUrl ?? null)}
                    name={customerName}
                    size="sm"
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-body-sm font-semibold text-neutral-900 truncate">
                      {customerName}
                    </p>
                    <p className="text-caption text-neutral-600 truncate">
                      {formatAddressParts(pickup.pickupFormattedAddress, pickup.serviceArea).title}
                      {" · "}
                      {describeWhen(pickup.pickupDate, (k) => tSell(k), locale)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {pickup.requester?.phone && (
                    <a
                      href={`tel:${pickup.requester.phone}`}
                      aria-label={t("callHousehold", { name: customerName })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-role-collector-500/30 bg-role-collector-50 text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleChat(pickup.requesterId)}
                    aria-label={
                      openChatRequesterId === pickup.requesterId
                        ? t("hideChat")
                        : t("messageHousehold", {
                            name: customerName.split(" ")[0] ?? t("householdFallback"),
                          })
                    }
                    className={cn(
                      "relative flex h-12 w-12 items-center justify-center rounded-xl border transition-colors",
                      openChatRequesterId === pickup.requesterId
                        ? "border-role-collector-700 bg-role-collector-700 text-white"
                        : "border-role-collector-500/30 bg-role-collector-50 text-role-collector-700 hover:bg-role-collector-700 hover:text-white",
                    )}
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    {unreadRequesterIds.has(pickup.requesterId) && (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white" />
                    )}
                  </button>
                </div>
              </div>

              {openChatRequesterId === pickup.requesterId && (
                <ChatWidget
                  targetUserId={pickup.requesterId}
                  targetUserName={customerName}
                  isActive={true}
                  showHeader={false}
                  className="h-[280px] rounded-xl border border-neutral-200 bg-neutral-50"
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  // If there are NO stops due today: distinguish between "has future upcoming pickups" vs "truly all clear"
  if (route.stops.length === 0) {
    if (route.upcomingPickups.length > 0) {
      return (
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                <Clock className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-h3 font-semibold text-neutral-900">
                  {t("upcomingOnly.title")}
                </h2>
                <p className="mt-1 text-body-sm text-neutral-600">{t("upcomingOnly.description")}</p>
              </div>
            </div>
            <Link
              href="/collector/jobs"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-role-collector-700 px-5 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{t("allClear.findJobs")}</span>
            </Link>
          </section>

          {upcomingPickupsPanel}
        </div>
      );
    }

    return (
      <CollectorEmptyState
        icon={Compass}
        title={t("allClear.title")}
        description={t("allClear.description")}
      >
        <Link
          href="/collector/jobs"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t("allClear.findJobs")}</span>
        </Link>
      </CollectorEmptyState>
    );
  }

  const includedCount = route.stops.length - excludedPickupIds.size;
  const totalIncludedDistance = route.stops
    .filter((s) => !excludedPickupIds.has(s.pickup.id))
    .reduce((acc, curr) => acc + curr.distanceFromPrevKm, 0);
  const totalIncludedEta = route.stops
    .filter((s) => !excludedPickupIds.has(s.pickup.id))
    .reduce((acc, curr) => acc + curr.etaMinutes, 0);

  const groupedStops = groupRouteStopsByHousehold(route.stops);

  return (
    <div className="flex flex-col gap-5">
      {/* Top Action Card */}
      <section className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-body-sm font-medium text-neutral-600">{t("readyToStart")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-body-sm font-semibold text-neutral-900">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4 text-role-collector-700" aria-hidden="true" />
              <span>{t("stopsCount", { count: includedCount })}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Navigation className="h-4 w-4 text-neutral-500" aria-hidden="true" />
              <span className="font-data tabular-nums">
                {t("distanceKm", { km: nf.format(totalIncludedDistance) })}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4 text-neutral-500" aria-hidden="true" />
              <span className="font-data tabular-nums">
                {t("etaMin", { min: intFmt.format(totalIncludedEta) })}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={starting || includedCount === 0}
          onClick={handleStart}
          className="inline-flex min-h-[56px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-role-collector-700 px-6 text-body font-semibold text-white shadow-sm transition-colors hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500 sm:w-auto"
        >
          <Route className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{starting ? t("starting") : t("startRoute")}</span>
        </button>
      </section>

      {startError && <ErrorBanner>{startError}</ErrorBanner>}

      {/* Mobile Collapsible Map Button */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMapOpen((v) => !v)}
          aria-expanded={isMapOpen}
          className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-neutral-200 bg-white px-5 py-3 text-body-sm font-semibold text-neutral-900 shadow-sm transition-colors hover:bg-neutral-50"
        >
          <span className="inline-flex items-center gap-2">
            <MapPin className="h-4 w-4 text-role-collector-700" aria-hidden="true" />
            <span>{isMapOpen ? t("hideMap") : t("showMap")}</span>
          </span>
          {isMapOpen ? (
            <ChevronUp className="h-5 w-5 text-neutral-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-neutral-500" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        {/* Route Map (collapsible on < lg, side-by-side 55% on lg) */}
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 shadow-sm lg:sticky lg:top-24 lg:block lg:h-[560px] lg:w-[55%]",
            isMapOpen ? "block h-[320px]" : "hidden",
          )}
        >
          <Map
            center={route.origin}
            waypoints={buildRouteMapWaypoints(
              groupedStops.filter((g) => g.pickups.some((p) => !excludedPickupIds.has(p.id))),
            )}
            routeOrigin={route.origin}
            className="h-full w-full border-0 shadow-none"
          />
        </div>

        {/* Route Sequence Stops List (45% on lg) */}
        <div className="flex w-full flex-col gap-5 lg:w-[45%]">
          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="border-b border-neutral-200 px-5 py-4">
              <h2 className="font-heading text-h4 font-semibold text-neutral-900">
                {t("routeSequence")}
              </h2>
            </div>

            <div className="flex flex-col divide-y divide-neutral-200">
              {groupedStops.map((group) => {
                const isGroupExcluded = group.pickups.every((p) => excludedPickupIds.has(p.id));
                const isGrouped = group.pickups.length > 1;
                const primary = group.pickups[0];
                const hasSingleDate = groupHasSingleDate(group);
                const customerName = primary.requester?.fullName ?? t("householdFallback");

                return (
                  <div
                    key={group.key}
                    className={cn(
                      "p-4 transition-colors",
                      isGroupExcluded ? "bg-neutral-50 opacity-60" : "bg-white",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-role-collector-50 font-data text-body-sm font-bold text-role-collector-700 border border-role-collector-500/20">
                        {intFmt.format(group.sequence)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar
                              src={resolveAvatarUrl(primary.requester?.avatarUrl ?? null)}
                              name={customerName}
                              size="sm"
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-body-sm font-semibold text-neutral-900 truncate">
                                {customerName}
                              </p>
                              <p className="text-caption text-neutral-600 truncate">
                                {formatAddressParts(primary.pickupFormattedAddress, primary.serviceArea).title}
                              </p>
                            </div>
                          </div>

                          <label
                            aria-label={t("toggleStopAria", { name: customerName })}
                            className="flex min-h-[48px] min-w-[48px] shrink-0 cursor-pointer items-center justify-center"
                          >
                            <input
                              type="checkbox"
                              checked={!isGroupExcluded}
                              onChange={() => toggleGroup(group)}
                              className="h-5 w-5 rounded border-neutral-300 accent-role-collector-700"
                            />
                          </label>
                        </div>

                        {!isGrouped && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-caption">
                            <span className="inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 font-semibold text-neutral-800">
                              {primary.items.map((i) => categoryLabel(i.category)).join(" · ")}
                            </span>
                            {formatEstimatedWeightRange(primary.estimatedMinKg, primary.estimatedMaxKg, primary.items, { locale }) && (
                              <span className="inline-flex items-center gap-1 text-neutral-600">
                                <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {formatEstimatedWeightRange(primary.estimatedMinKg, primary.estimatedMaxKg, primary.items, { locale })}
                                </span>
                              </span>
                            )}
                          </div>
                        )}

                        {isGrouped && (
                          <div className="mt-2 flex flex-col gap-2">
                            {group.pickups.map((pickup, idx) => (
                              <div
                                key={pickup.id}
                                className="flex flex-wrap items-center gap-2 border-l-2 border-neutral-200 pl-3 text-caption"
                              >
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-role-collector-50 font-bold text-role-collector-700">
                                  {String.fromCharCode(65 + idx)}
                                </span>
                                <span className="inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 font-semibold text-neutral-800">
                                  {pickup.items.map((i) => categoryLabel(i.category)).join(" · ")}
                                </span>
                                {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items, { locale }) && (
                                  <span className="text-neutral-600">
                                    {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items, { locale })}
                                  </span>
                                )}
                                {!hasSingleDate && (
                                  <span className="text-neutral-500">
                                    {formatDate(pickup.pickupDate, locale)}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
                          <span className="inline-flex items-center gap-1">
                            <Navigation className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                            <span>
                              {nf.format(group.distanceFromPrevKm)} km · {intFmt.format(group.etaMinutes)} min
                            </span>
                          </span>
                          {hasSingleDate ? (
                            <span className="font-semibold text-neutral-800">
                              {describeWhen(primary.pickupDate, (k) => tSell(k), locale)}
                            </span>
                          ) : (
                            <span className="font-semibold text-warning-700">{t("multipleDates")}</span>
                          )}
                        </div>

                        {/* Quick Actions: Call & Chat */}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {primary.requester?.phone && (
                            <a
                              href={`tel:${primary.requester.phone}`}
                              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-role-collector-500/30 bg-role-collector-50 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
                            >
                              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>{t("callButton")}</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleChat(primary.requesterId)}
                            className={cn(
                              "relative inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-body-sm font-semibold transition-colors",
                              openChatRequesterId === primary.requesterId
                                ? "border-role-collector-700 bg-role-collector-700 text-white"
                                : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
                            )}
                          >
                            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {openChatRequesterId === primary.requesterId
                                ? t("hideChat")
                                : t("chatButton")}
                            </span>
                            {unreadRequesterIds.has(primary.requesterId) && (
                              <span className="h-2 w-2 rounded-full bg-error-500" />
                            )}
                          </button>
                        </div>

                        {openChatRequesterId === primary.requesterId && (
                          <div className="mt-3">
                            <ChatWidget
                              targetUserId={primary.requesterId}
                              targetUserName={customerName}
                              isActive={true}
                              showHeader={false}
                              className="h-[300px] rounded-xl border border-neutral-200 bg-neutral-50"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {upcomingPickupsPanel}

          {route.nearbyOpenPickups.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setIsNearbyOpen((v) => !v)}
                className="flex min-h-[48px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-neutral-50"
              >
                <span className="text-body-sm font-semibold text-neutral-900">
                  {t("nearbyOpportunities")}
                </span>
                <span className="rounded-full border border-role-collector-500/20 bg-role-collector-50 px-3 py-1 text-caption font-semibold text-role-collector-700">
                  {t("available", { count: route.nearbyOpenPickups.length })}
                </span>
              </button>

              {isNearbyOpen && (
                <div className="flex flex-col gap-3 border-t border-neutral-200 p-4">
                  <p className="text-caption text-neutral-600">{t("openPickupsAlongRoute")}</p>
                  <div className="flex flex-col gap-2">
                    {route.nearbyOpenPickups.map((pickup) => (
                      <div
                        key={pickup.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-body-sm font-semibold text-neutral-900 truncate">
                            {formatAddressParts(pickup.pickupFormattedAddress, pickup.serviceArea).title}
                          </p>
                          <p className="text-caption text-neutral-600 truncate">
                            {pickup.items.map((i) => categoryLabel(i.category)).join(" · ")}
                            {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items, { locale })
                              ? ` · ${formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items, { locale })}`
                              : ""}
                          </p>
                        </div>
                        <Link
                          href="/collector/jobs"
                          className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50"
                        >
                          {t("viewJobs")}
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
