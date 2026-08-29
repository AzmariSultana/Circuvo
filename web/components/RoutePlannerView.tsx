"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Compass, MapPin, Navigation, Route as RouteIcon, Clock, Package, MessageSquare, Phone } from "lucide-react";
import { Button } from "@/components/Button";
import { CollectorEmptyState } from "@/components/CollectorEmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { Map } from "@/components/Map";
import { ChatWidget } from "@/components/ChatWidget";
import { formatDate } from "@/components/AvailableJobListItem";
import { ActiveJobTracker } from "@/components/ActiveJobTracker";
import { AuthApiError } from "@/lib/api/auth";
import { formatEstimatedWeightRange } from "@/lib/api/pickups";
import { resolveAvatarUrl } from "@/lib/api/users";
import { formatAddressParts } from "@/lib/utils";
import { getActiveRoute, getSuggestedRoute, startRoute, type SuggestedRoute } from "@/lib/api/routes";
import { groupRouteStopsByHousehold, groupHasSingleDate, buildRouteMapWaypoints, type GroupedRouteStop } from "@/lib/routeGrouping";
import { getTrackingSocket, CHAT_RECEIVE_MESSAGE_EVENT } from "@/lib/socket";
import { getUnreadMessageSenders, type Message } from "@/lib/api/messages";
import { useAuth } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

type LoadState = "loading" | "ready" | "error" | "already_active" | "no_origin";

export function RoutePlannerView() {
  const t = useTranslations("routePlannerView");
  const router = useRouter();
  const { user } = useAuth();
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [route, setRoute] = React.useState<SuggestedRoute | null>(null);
  const [excludedPickupIds, setExcludedPickupIds] = React.useState<Set<string>>(new Set());
  const [starting, setStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [isNearbyOpen, setIsNearbyOpen] = React.useState(false);
  const [openChatRequesterId, setOpenChatRequesterId] = React.useState<string | null>(null);
  const [unreadRequesterIds, setUnreadRequesterIds] = React.useState<Set<string>>(new Set());

  // Seed unread state from the backend (messages that arrived before this
  // page was even open), then keep it live via the socket listener below.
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

  // Flags a household's chat icon with a red dot the instant they message us,
  // regardless of which (if any) chat panel is currently expanded — cleared
  // when the collector actually opens that conversation below.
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
            setLoadError(
              err instanceof AuthApiError && err.code === "COLLECTOR_NOT_VERIFIED"
                ? t("loadErrors.collectorNotVerified")
                : t("loadErrors.generic"),
            );
            setLoadState("error");
          });
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        setLoadError(t("loadErrors.withError", { message: msg }));
        setLoadState("error");
      });
  }, [t]);

  React.useEffect(() => {
    fetchRoute();
  }, [fetchRoute]);

  // A grouped stop is one visit — toggling it includes/excludes every pickup
  // in the group together, since there's no separate travel cost to save by
  // splitting them.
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
    const includedIds = route.stops.map((s) => s.pickup.id).filter((id) => !excludedPickupIds.has(id));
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
        setStartError(
          err instanceof AuthApiError
            ? (err.message || t("startFailed"))
            : t("startFailed"),
        );
      });
  }

  if (loadState === "loading") {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-md border border-[#E2E8F0]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-role-collector-500 mb-4"></div>
        <p className="text-[12px] font-bold text-neutral-500">{t("calculating")}</p>
      </div>
    );
  }

  if (loadState === "error") {
    return <ErrorBanner className="mt-8">{loadError}</ErrorBanner>;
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
        <Button href="/collector/profile" className="px-8 bg-role-collector-500 hover:bg-role-collector-700 text-white border-0">{t("noOrigin.goToProfile")}</Button>
      </CollectorEmptyState>
    );
  }

  if (!route) return null;

  // Assigned but not due yet — held out of today's route, so surface it here
  // instead of letting the job disappear from the collector's view entirely.
  const upcomingPickupsPanel = route.upcomingPickups.length > 0 && (
    <div className="mt-4 border border-[#E2E8F0] rounded-md overflow-hidden bg-white">
      <div className="p-3 bg-amber-50 border-b border-amber-100">
        <h3 className="text-[12px] font-bold text-[#0F172A] flex items-center justify-between">
          {t("upcomingPickups.title")}
          <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded">
            {t("upcomingPickups.count", { count: route.upcomingPickups.length })}
          </span>
        </h3>
        <p className="text-[11px] font-medium text-neutral-500 mt-1">{t("upcomingPickups.description")}</p>
      </div>
      <div className="p-3 flex flex-col gap-2">
        {route.upcomingPickups.map((pickup) => (
          <div key={pickup.id} className="flex flex-col gap-2 p-2 border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  src={resolveAvatarUrl(pickup.requester?.avatarUrl ?? null)}
                  name={pickup.requester?.fullName ?? t("householdFallback")}
                  size="sm"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-[#0F172A] truncate">{pickup.requester?.fullName ?? t("householdFallback")}</p>
                    {pickup.requester?.phone && (
                      <a
                        href={`tel:${pickup.requester.phone}`}
                        className="shrink-0 flex items-center justify-center w-5 h-5 rounded-md bg-role-collector-50 text-role-collector-500 hover:bg-role-collector-500 hover:text-white transition-colors"
                      >
                        <Icon icon={Phone} size="sm" className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleChat(pickup.requesterId)}
                      aria-label={
                        openChatRequesterId === pickup.requesterId
                          ? t("hideChat")
                          : t("messageHousehold", { name: pickup.requester?.fullName?.split(" ")[0] ?? t("householdFallback") })
                      }
                      className={`relative shrink-0 flex items-center justify-center w-5 h-5 rounded-md transition-colors ${openChatRequesterId === pickup.requesterId
                          ? "bg-role-collector-500 text-white"
                          : "bg-role-collector-50 text-role-collector-500 hover:bg-role-collector-500 hover:text-white"
                        }`}
                    >
                      <Icon icon={MessageSquare} size="sm" className="w-3 h-3" />
                      {unreadRequesterIds.has(pickup.requesterId) && (
                        <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white animate-pulse" />
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] font-medium text-neutral-500 truncate">{formatAddressParts(pickup.pickupFormattedAddress).title}</p>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-bold text-neutral-700 bg-white border border-[#E2E8F0] px-2 py-0.5 rounded">
                {formatDate(pickup.pickupDate)}
              </span>
            </div>

            {openChatRequesterId === pickup.requesterId && (
              <ChatWidget
                targetUserId={pickup.requesterId}
                targetUserName={pickup.requester?.fullName ?? t("householdFallback")}
                isActive={true}
                showHeader={false}
                className="border border-[#E2E8F0] rounded-md bg-white h-[280px]"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );

  if (route.stops.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <CollectorEmptyState
          icon={Compass}
          title={t("allClear.title")}
          description={t("allClear.description")}
        >
          {route.nearbyOpenPickups.length === 0 && (
            <Button href="/collector/jobs" className="px-8 bg-role-collector-500 hover:bg-role-collector-700 text-white border-0">{t("allClear.findJobs")}</Button>
          )}
        </CollectorEmptyState>
        {upcomingPickupsPanel}
      </div>
    );
  }

  const includedCount = route.stops.length - excludedPickupIds.size;
  const totalIncludedDistance = route.stops
    .filter(s => !excludedPickupIds.has(s.pickup.id))
    .reduce((acc, curr) => acc + curr.distanceFromPrevKm, 0);
  const totalIncludedEta = route.stops
    .filter(s => !excludedPickupIds.has(s.pickup.id))
    .reduce((acc, curr) => acc + curr.etaMinutes, 0);

  // Same household → one physical visit, so collapse those into a single
  // stop card (and a single map marker) even though each pickup keeps its
  // own offer/weight/payment underneath.
  const groupedStops = groupRouteStopsByHousehold(route.stops);

  return (
    <div className="flex flex-col gap-4">
      {/* Action Bar (Top) */}
      <div className="flex flex-col sm:flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-md p-4 shadow-sm">
        <div className="flex items-center gap-6 mb-4 sm:mb-0">
          <div>
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-1">{t("readyToStart")}</p>
            <div className="flex items-center gap-4 text-[12px] font-bold text-[#0F172A]">
              <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-role-collector-500" /> {t("stopsCount", { count: includedCount })}</span>
              <span className="flex items-center gap-1"><Navigation className="w-4 h-4 text-neutral-400" /> {t("distanceKm", { km: totalIncludedDistance.toFixed(1) })}</span>
              <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-neutral-400" /> {t("etaMin", { min: totalIncludedEta })}</span>
            </div>
          </div>
        </div>
        <Button
          size="lg"
          disabled={starting || includedCount === 0}
          onClick={handleStart}
          className="w-full sm:w-auto bg-role-collector-500 hover:bg-role-collector-700 text-white font-bold px-8 shadow-sm border-0"
        >
          {starting ? t("starting") : t("startRoute")}
        </Button>
      </div>

      {startError && <ErrorBanner>{startError}</ErrorBanner>}

      {/* Main Workspace */}
      <div className="flex flex-col lg:flex-row gap-4 lg:h-[70vh] min-h-[600px]">
        {/* Map Area (60%) */}
        <div className="lg:w-[60%] flex flex-col h-[400px] lg:h-full relative rounded-md overflow-hidden border border-[#E2E8F0] shadow-sm bg-neutral-100">
          <Map
            center={route.origin}
            waypoints={buildRouteMapWaypoints(
              groupedStops.filter((g) => g.pickups.some((p) => !excludedPickupIds.has(p.id))),
            )}
            routeOrigin={route.origin}
            className="absolute inset-0 w-full h-full border-0 shadow-none"
          />
        </div>

        {/* Route List (40%) */}
        <div className="lg:w-[40%] flex flex-col h-full bg-white border border-[#E2E8F0] rounded-md overflow-hidden shadow-sm">
          <div className="bg-[#F1F5F9] px-4 py-3 border-b border-[#E2E8F0]">
            <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("routeSequence")}</h3>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            <div className="flex flex-col gap-2">
              {groupedStops.map((group) => {
                const isGroupExcluded = group.pickups.every((p) => excludedPickupIds.has(p.id));
                const isGrouped = group.pickups.length > 1;
                const primary = group.pickups[0];
                const hasSingleDate = groupHasSingleDate(group);

                return (
                  <div
                    key={group.key}
                    className={`group relative p-3 rounded-md border transition-colors ${isGroupExcluded ? "bg-[#F8FAFC] border-transparent opacity-60" : "bg-white border-[#E2E8F0] hover:border-[#CBD5E1] shadow-sm"
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar
                        src={resolveAvatarUrl(primary.requester?.avatarUrl ?? null)}
                        name={primary.requester?.fullName ?? t("householdFallback")}
                        size="sm"
                        className="shrink-0"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2.5">
                              <p className="text-[12px] font-bold text-[#0F172A] truncate">{primary.requester?.fullName ?? t("householdFallback")}</p>
                              {primary.requester?.phone && (
                                <a
                                  href={`tel:${primary.requester.phone}`}
                                  className="shrink-0 flex items-center justify-center w-5 h-5 rounded-md bg-role-collector-50 text-role-collector-500 hover:bg-role-collector-500 hover:text-white transition-colors"
                                >
                                  <Icon icon={Phone} size="sm" className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleChat(primary.requesterId)}
                                aria-label={
                                  openChatRequesterId === primary.requesterId
                                    ? t("hideChat")
                                    : t("messageHousehold", { name: primary.requester?.fullName?.split(" ")[0] ?? t("householdFallback") })
                                }
                                className={`relative shrink-0 flex items-center justify-center w-5 h-5 rounded-md transition-colors ${openChatRequesterId === primary.requesterId
                                    ? "bg-role-collector-500 text-white"
                                    : "bg-role-collector-50 text-role-collector-500 hover:bg-role-collector-500 hover:text-white"
                                  }`}
                              >
                                <Icon icon={MessageSquare} size="sm" className="w-3 h-3" />
                                {unreadRequesterIds.has(primary.requesterId) && (
                                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white animate-pulse" />
                                )}
                              </button>
                            </div>
                            <p className="text-[10px] font-medium text-neutral-500 truncate">{formatAddressParts(primary.pickupFormattedAddress).title}</p>
                          </div>
                          <label className="flex items-center cursor-pointer shrink-0 mt-1">
                            <input
                              type="checkbox"
                              checked={!isGroupExcluded}
                              onChange={() => toggleGroup(group)}
                              className="h-4 w-4 rounded border-neutral-300 text-role-collector-500 focus:ring-role-collector-500 transition-colors"
                            />
                          </label>
                        </div>

                        {!isGrouped && (
                          <div className="mt-2 flex items-center flex-wrap gap-2 text-[11px]">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-neutral-200 bg-neutral-50 text-neutral-700 font-bold">
                              {primary.items.map(i => i.category).join(" · ")}
                            </span>

                            {formatEstimatedWeightRange(primary.estimatedMinKg, primary.estimatedMaxKg, primary.items) && (
                              <span className="flex items-center text-neutral-500">
                                <Package className="w-3 h-3 mr-1" />
                                {formatEstimatedWeightRange(primary.estimatedMinKg, primary.estimatedMaxKg, primary.items)}
                              </span>
                            )}
                          </div>
                        )}

                        {isGrouped && (
                          <div className="mt-2 flex flex-col gap-2">
                            {group.pickups.map((pickup, idx) => (
                              <div key={pickup.id} className="flex items-center gap-2 pl-3.5 border-l-2 border-neutral-200">
                                <span className="shrink-0 w-4 h-4 rounded-full bg-role-collector-50 text-role-collector-500 text-[10px] font-bold flex items-center justify-center">
                                  {String.fromCharCode(65 + idx)}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-neutral-200 bg-neutral-50 text-neutral-700 font-bold text-[10px]">
                                  {pickup.items.map(i => i.category).join(" · ")}
                                </span>
                                {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                                  <span className="flex items-center text-neutral-500 text-[10px]">
                                    <Package className="w-3 h-3 mr-1" />
                                    {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}
                                  </span>
                                )}
                                {!hasSingleDate && (
                                  <span className="text-neutral-400 text-[10px] font-medium">
                                    {formatDate(pickup.pickupDate)}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between text-[10px] text-neutral-500">
                          <span className="flex items-center gap-1">
                            <Navigation className="w-3 h-3" />
                            {group.distanceFromPrevKm.toFixed(1)} km · ~{group.etaMinutes} min
                          </span>
                          {hasSingleDate ? (
                            <span className="font-bold text-neutral-900">{formatDate(primary.pickupDate)}</span>
                          ) : (
                            <span className="font-bold text-amber-700">{t("multipleDates")}</span>
                          )}
                        </div>

                        {openChatRequesterId === primary.requesterId && (
                          <div className="mt-3">
                            <ChatWidget
                              targetUserId={primary.requesterId}
                              targetUserName={primary.requester?.fullName ?? t("householdFallback")}
                              isActive={true}
                              showHeader={false}
                              className="border border-[#E2E8F0] rounded-md bg-[#F8FAFC] h-[320px]"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {upcomingPickupsPanel}

            {/* Nearby Jobs Expandable Panel */}
            {route.nearbyOpenPickups.length > 0 && (
              <div className="mt-4 border border-[#E2E8F0] rounded-md overflow-hidden">
                <button
                  onClick={() => setIsNearbyOpen(!isNearbyOpen)}
                  className="w-full flex items-center justify-between p-3 bg-[#F8FAFC] hover:bg-[#F1F5F9] transition-colors text-[12px] font-bold text-[#0F172A]"
                >
                  {t("nearbyOpportunities")}
                  <span className="text-[10px] font-bold uppercase tracking-wide text-role-collector-700 bg-role-collector-50 border border-role-collector-500/20 px-2 py-0.5 rounded">{t("available", { count: route.nearbyOpenPickups.length })}</span>
                </button>

                {isNearbyOpen && (
                  <div className="p-3 bg-white border-t border-[#E2E8F0] flex flex-col gap-3">
                    <p className="text-[11px] font-medium text-neutral-500">{t("openPickupsAlongRoute")}</p>
                    <div className="flex flex-col gap-2">
                      {route.nearbyOpenPickups.map((pickup) => (
                        <div key={pickup.id} className="flex flex-col gap-1 p-2 border border-[#E2E8F0] rounded-md bg-[#F8FAFC]">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-[#0F172A] truncate">{formatAddressParts(pickup.pickupFormattedAddress).title}</span>
                            {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                              <span className="text-[10px] text-neutral-500 font-medium">{formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}</span>
                            )}
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-[10px] text-neutral-500 truncate">{pickup.items.map(i => i.category).join(" · ")}</span>
                            <Button href="/collector/jobs" variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-role-collector-700 hover:bg-role-collector-50">{t("viewJobs")}</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}