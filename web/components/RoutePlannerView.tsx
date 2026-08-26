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
import { groupRouteStopsByHouseholdAndDate, buildRouteMapWaypoints, type GroupedRouteStop } from "@/lib/routeGrouping";
import { useTranslations } from "next-intl";

type LoadState = "loading" | "ready" | "error" | "already_active" | "no_origin";

export function RoutePlannerView() {
  const t = useTranslations("routePlannerView");
  const router = useRouter();
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [route, setRoute] = React.useState<SuggestedRoute | null>(null);
  const [excludedPickupIds, setExcludedPickupIds] = React.useState<Set<string>>(new Set());
  const [starting, setStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [isNearbyOpen, setIsNearbyOpen] = React.useState(false);
  const [openChatRequesterId, setOpenChatRequesterId] = React.useState<string | null>(null);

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
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl border border-neutral-200">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#16A34A] mb-4"></div>
        <p className="text-sm font-medium text-neutral-500">{t("calculating")}</p>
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
        <Button href="/collector/profile" className="px-8 bg-[#EA580C] hover:bg-[#C2410C] text-white border-0">{t("noOrigin.goToProfile")}</Button>
      </CollectorEmptyState>
    );
  }

  if (!route) return null;

  // Assigned but not due yet — held out of today's route, so surface it here
  // instead of letting the job disappear from the collector's view entirely.
  const upcomingPickupsPanel = route.upcomingPickups.length > 0 && (
    <div className="mt-4 border border-neutral-200 rounded-lg overflow-hidden bg-white">
      <div className="p-3 bg-amber-50 border-b border-amber-100">
        <h3 className="text-sm font-bold text-[#1A1A1A] flex items-center justify-between">
          {t("upcomingPickups.title")}
          <span className="text-xs font-normal text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
            {t("upcomingPickups.count", { count: route.upcomingPickups.length })}
          </span>
        </h3>
        <p className="text-xs text-neutral-500 mt-1">{t("upcomingPickups.description")}</p>
      </div>
      <div className="p-3 flex flex-col gap-2">
        {route.upcomingPickups.map((pickup) => (
          <div key={pickup.id} className="flex flex-col gap-2 p-2 border border-neutral-100 rounded bg-neutral-50">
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
                    <p className="text-xs font-bold text-[#1A1A1A] truncate">{pickup.requester?.fullName ?? t("householdFallback")}</p>
                    {pickup.requester?.phone && (
                      <a
                        href={`tel:${pickup.requester.phone}`}
                        className="shrink-0 flex items-center justify-center w-5 h-5 rounded-full bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-colors"
                      >
                        <Icon icon={Phone} size="sm" className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setOpenChatRequesterId((prev) => (prev === pickup.requesterId ? null : pickup.requesterId))
                      }
                      aria-label={
                        openChatRequesterId === pickup.requesterId
                          ? t("hideChat")
                          : t("messageHousehold", { name: pickup.requester?.fullName?.split(" ")[0] ?? t("householdFallback") })
                      }
                      className={`shrink-0 flex items-center justify-center w-5 h-5 rounded-full transition-colors ${
                        openChatRequesterId === pickup.requesterId
                          ? "bg-[#16A34A] text-white"
                          : "bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A] hover:text-white"
                      }`}
                    >
                      <Icon icon={MessageSquare} size="sm" className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-[11px] text-neutral-500 truncate">{formatAddressParts(pickup.pickupFormattedAddress).title}</p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 px-2 py-0.5 rounded-md">
                {formatDate(pickup.pickupDate)}
              </span>
            </div>

            {openChatRequesterId === pickup.requesterId && (
              <ChatWidget
                targetUserId={pickup.requesterId}
                targetUserName={pickup.requester?.fullName ?? t("householdFallback")}
                isActive={true}
                className="border border-neutral-200 rounded-xl bg-white h-[280px]"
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
            <Button href="/collector/jobs" className="px-8 bg-[#16A34A] hover:bg-[#15803d] text-white border-0">{t("allClear.findJobs")}</Button>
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

  // Same household, same scheduled date → one physical visit, so collapse
  // those into a single stop card (and a single map marker) even though
  // each pickup keeps its own offer/weight/payment underneath.
  const groupedStops = groupRouteStopsByHouseholdAndDate(route.stops);

  return (
    <div className="flex flex-col gap-6">
      {/* Action Bar (Top) */}
      <div className="flex flex-col sm:flex-row items-center justify-between bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-6 mb-4 sm:mb-0">
          <div>
            <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1">{t("readyToStart")}</p>
            <div className="flex items-center gap-4 text-sm font-medium text-[#1A1A1A]">
              <span className="flex items-center gap-1"><MapPin className="w-4 h-4 text-[#16A34A]" /> {t("stopsCount", { count: includedCount })}</span>
              <span className="flex items-center gap-1"><Navigation className="w-4 h-4 text-neutral-400" /> {t("distanceKm", { km: totalIncludedDistance.toFixed(1) })}</span>
              <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-neutral-400" /> {t("etaMin", { min: totalIncludedEta })}</span>
            </div>
          </div>
        </div>
        <Button
          size="lg"
          disabled={starting || includedCount === 0}
          onClick={handleStart}
          className="w-full sm:w-auto bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold px-8 shadow-sm border-0"
        >
          {starting ? t("starting") : t("startRoute")}
        </Button>
      </div>

      {startError && <ErrorBanner>{startError}</ErrorBanner>}

      {/* Main Workspace */}
      <div className="flex flex-col lg:flex-row gap-6 lg:h-[70vh] min-h-[600px]">
        {/* Map Area (60%) */}
        <div className="lg:w-[60%] flex flex-col h-[400px] lg:h-full relative rounded-xl overflow-hidden border border-neutral-200 shadow-sm bg-neutral-100">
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
        <div className="lg:w-[40%] flex flex-col h-full bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-sm">
          <div className="bg-neutral-50 px-4 py-3 border-b border-neutral-200">
            <h3 className="text-sm font-bold text-[#1A1A1A]">{t("routeSequence")}</h3>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            <div className="flex flex-col gap-2">
              {groupedStops.map((group) => {
                const isGroupExcluded = group.pickups.every((p) => excludedPickupIds.has(p.id));
                const isGrouped = group.pickups.length > 1;
                const primary = group.pickups[0];

                return (
                  <div
                    key={group.key}
                    className={`group relative p-3 rounded-lg border transition-colors ${
                      isGroupExcluded ? "bg-neutral-50 border-transparent opacity-60" : "bg-white border-neutral-100 hover:border-neutral-300 shadow-sm"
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
                              <p className="text-sm font-bold text-[#1A1A1A] truncate">{primary.requester?.fullName ?? t("householdFallback")}</p>
                              {primary.requester?.phone && (
                                <a
                                  href={`tel:${primary.requester.phone}`}
                                  className="shrink-0 flex items-center justify-center w-5 h-5 rounded-full bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-colors"
                                >
                                  <Icon icon={Phone} size="sm" className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenChatRequesterId((prev) => (prev === primary.requesterId ? null : primary.requesterId))
                                }
                                aria-label={
                                  openChatRequesterId === primary.requesterId
                                    ? t("hideChat")
                                    : t("messageHousehold", { name: primary.requester?.fullName?.split(" ")[0] ?? t("householdFallback") })
                                }
                                className={`shrink-0 flex items-center justify-center w-5 h-5 rounded-full transition-colors ${
                                  openChatRequesterId === primary.requesterId
                                    ? "bg-[#16A34A] text-white"
                                    : "bg-[#16A34A]/10 text-[#16A34A] hover:bg-[#16A34A] hover:text-white"
                                }`}
                              >
                                <Icon icon={MessageSquare} size="sm" className="w-3 h-3" />
                              </button>
                            </div>
                            <p className="text-xs text-neutral-500 truncate">{formatAddressParts(primary.pickupFormattedAddress).title}</p>
                          </div>
                          <label className="flex items-center cursor-pointer shrink-0 mt-1">
                            <input
                              type="checkbox"
                              checked={!isGroupExcluded}
                              onChange={() => toggleGroup(group)}
                              className="h-4 w-4 rounded border-neutral-300 text-[#16A34A] focus:ring-[#16A34A] transition-colors"
                            />
                          </label>
                        </div>

                        {!isGrouped && (
                          <div className="mt-2 flex items-center flex-wrap gap-2 text-xs">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-medium">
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
                                <span className="shrink-0 w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] text-[10px] font-bold flex items-center justify-center">
                                  {String.fromCharCode(65 + idx)}
                                </span>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-medium text-xs">
                                  {pickup.items.map(i => i.category).join(" · ")}
                                </span>
                                {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                                  <span className="flex items-center text-neutral-500 text-xs">
                                    <Package className="w-3 h-3 mr-1" />
                                    {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                          <span className="flex items-center gap-1">
                            <Navigation className="w-3 h-3" />
                            {group.distanceFromPrevKm.toFixed(1)} km · ~{group.etaMinutes} min
                          </span>
                          <span className="font-semibold text-neutral-900">{formatDate(primary.pickupDate)}</span>
                        </div>

                        {openChatRequesterId === primary.requesterId && (
                          <div className="mt-3">
                            <ChatWidget
                              targetUserId={primary.requesterId}
                              targetUserName={primary.requester?.fullName ?? t("householdFallback")}
                              isActive={true}
                              className="border border-neutral-200 rounded-xl bg-neutral-50/50 h-[320px]"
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
              <div className="mt-4 border border-neutral-200 rounded-lg overflow-hidden">
                <button 
                  onClick={() => setIsNearbyOpen(!isNearbyOpen)}
                  className="w-full flex items-center justify-between p-3 bg-neutral-50 hover:bg-neutral-100 transition-colors text-sm font-bold text-[#1A1A1A]"
                >
                  {t("nearbyOpportunities")}
                  <span className="text-xs font-normal text-[#16A34A] bg-[#16A34A]/10 px-2 py-0.5 rounded-full">{t("available", { count: route.nearbyOpenPickups.length })}</span>
                </button>

                {isNearbyOpen && (
                  <div className="p-3 bg-white border-t border-neutral-200 flex flex-col gap-3">
                    <p className="text-xs text-neutral-500">{t("openPickupsAlongRoute")}</p>
                    <div className="flex flex-col gap-2">
                      {route.nearbyOpenPickups.map((pickup) => (
                        <div key={pickup.id} className="flex flex-col gap-1 p-2 border border-neutral-100 rounded bg-neutral-50">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#1A1A1A] truncate">{formatAddressParts(pickup.pickupFormattedAddress).title}</span>
                            {formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items) && (
                              <span className="text-xs text-neutral-500 font-medium">{formatEstimatedWeightRange(pickup.estimatedMinKg, pickup.estimatedMaxKg, pickup.items)}</span>
                            )}
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-neutral-500 truncate">{pickup.items.map(i => i.category).join(" · ")}</span>
                            <Button href="/collector/jobs" variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-[#16A34A] hover:bg-[#16A34A]/10">{t("viewJobs")}</Button>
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