"use client";

import * as React from "react";
import { Ban, Clock, Compass, MapPin, Navigation, Scale, Package, ChevronRight, ChevronDown, ChevronUp, CheckCircle2, Phone, Sparkles, X } from "lucide-react";
import { Button } from "@/components/Button";
import { CollectorEmptyState } from "@/components/CollectorEmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { formatDate } from "@/components/AvailableJobListItem";
import { Icon } from "@/components/Icon";
import { Input } from "@/components/Input";
import { ChatWidget } from "@/components/ChatWidget";
import { Avatar } from "@/components/Avatar";
import { Modal } from "@/components/Modal";
import { formatAddressParts, cn } from "@/lib/utils";

import { StatusPill } from "@/components/StatusPill";
import { StatusTimeline, type PickupTrackingStatus } from "@/components/StatusTimeline";
import { SummaryRow } from "@/components/SummaryPanel";
import { Map as MapView } from "@/components/Map";
import { AuthApiError } from "@/lib/api/auth";
import {
  listAssignedPickups,
  stopPickupRequest,
  formatEstimatedWeightRange,
  type PickupRequestSummary,
  type PickupStatus,
  type PickupStopReason,
} from "@/lib/api/pickups";
import { getActiveRoute } from "@/lib/api/routes";
import { publicEnv } from "@/lib/env";
import { resolveAvatarUrl } from "@/lib/api/users";
import { PICKUP_STATUS_TONE, usePickupStatusLabel, usePickupStopReasonLabel } from "@/lib/pickupStatus";
import {
  getTrackingSocket,
  JOB_ASSIGNED_EVENT,
  PICKUP_ERROR_EVENT,
  PICKUP_JOIN_EVENT,
  PICKUP_LOCATION_EVENT,
  PICKUP_LOCATION_UPDATE_EVENT,
  PICKUP_STATUS_EVENT,
  PICKUP_STATUS_UPDATE_EVENT,
  PICKUP_SUBMIT_WEIGHTS_EVENT,
  type JobAssignedPayload,
  type PickupErrorPayload,
  type PickupLocationPayload,
  type PickupStatusPayload,
} from "@/lib/socket";
import { useTranslations } from "next-intl";

type LoadState = "loading" | "ready" | "error";

/** Future-dated assigned pickups aren't due yet — the backend won't let them into today's
 * route, so the collector shouldn't be able to Start or Stop them here either. */
function isPickupDueToday(pickupDateIso: string): boolean {
  const startOfTomorrow = new Date();
  startOfTomorrow.setHours(0, 0, 0, 0);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  return new Date(pickupDateIso) < startOfTomorrow;
}

const STOP_REASONS: PickupStopReason[] = [
  "UNABLE_TO_COMPLETE",
  "CUSTOMER_UNAVAILABLE",
  "VEHICLE_PROBLEM",
  "EMERGENCY",
  "ROUTE_SCHEDULING_ISSUE",
  "OTHER",
];

function resolveLoadErrorMessage(err: unknown, t: ReturnType<typeof useTranslations>): string {
  if (err instanceof AuthApiError) {
    if (err.code === "FORBIDDEN") return t("loadErrors.FORBIDDEN");
    return t("loadErrors.fallback");
  }
  return t("loadErrors.generic");
}

export function ActiveJobTracker() {
  const t = useTranslations("activeJobTracker");
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<PickupRequestSummary[]>([]);
  const [routeSequenceByPickupId, setRouteSequenceByPickupId] = React.useState<Map<string, number> | null>(null);
  const [routeStopsTotal, setRouteStopsTotal] = React.useState(0);

  const loadJobs = React.useCallback(() => {
    return Promise.all([listAssignedPickups(), getActiveRoute().catch(() => ({ routePlan: null }))]).then(
      ([{ items: pickups }, { routePlan }]) => {
        const queuedStops = routePlan?.stops.filter((s) => s.status === "QUEUED") ?? [];
        const sequenceByPickupId = new Map(queuedStops.map((s) => [s.pickup.id, s.sequence]));
        setRouteSequenceByPickupId(sequenceByPickupId.size > 0 ? sequenceByPickupId : null);
        setRouteStopsTotal(routePlan?.stops.length || 0); // Include completed for total count
        setJobs(
          [...pickups].sort((a, b) => {
            const seqA = sequenceByPickupId.get(a.id);
            const seqB = sequenceByPickupId.get(b.id);
            if (seqA != null && seqB != null) return seqA - seqB;
            if (seqA != null) return -1;
            if (seqB != null) return 1;
            return 0;
          }),
        );
      },
    );
  }, []);

  const fetchJobs = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    return loadJobs()
      .then(() => setLoadState("ready"))
      .catch((err: unknown) => {
        setLoadError(resolveLoadErrorMessage(err, t));
        setLoadState("error");
      });
  }, [loadJobs]);

  React.useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  React.useEffect(() => {
    function handleFocusOrVisible() {
      if (document.visibilityState !== "visible") return;
      void loadJobs().catch(() => { });
    }
    document.addEventListener("visibilitychange", handleFocusOrVisible);
    window.addEventListener("focus", handleFocusOrVisible);
    return () => {
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      window.removeEventListener("focus", handleFocusOrVisible);
    };
  }, [loadJobs]);

  // Pull in newly-assigned pickups the instant a household accepts this
  // collector's offer, so the job (and its chat) shows up without a manual
  // refresh instead of waiting until the collector happens to reload.
  React.useEffect(() => {
    const socket = getTrackingSocket();
    function handleJobAssigned(_payload: JobAssignedPayload) {
      void loadJobs().catch(() => { });
    }
    socket.on(JOB_ASSIGNED_EVENT, handleJobAssigned);
    return () => {
      socket.off(JOB_ASSIGNED_EVENT, handleJobAssigned);
    };
  }, [loadJobs]);

  // A completed job truly leaves the assigned set, so a local filter is enough.
  const handleJobRemoved = React.useCallback((pickupId: string) => {
    setJobs((prev) => prev.filter((job) => job.id !== pickupId));
  }, []);

  // A stopped job stays assigned (just drops back to ASSIGNED) and may also
  // reshuffle who's "current" on the route, so re-fetch everything rather than
  // trying to patch the list locally.
  const handleJobStopped = React.useCallback(() => {
    void loadJobs().catch(() => { });
  }, [loadJobs]);

  if (loadState === "loading") {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-md border border-[#E2E8F0] w-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-role-collector-500 mb-4"></div>
        <p className="text-[12px] font-bold text-neutral-500">{t("loadingActiveJob")}</p>
      </div>
    );
  }

  if (loadState === "error") {
    return <ErrorBanner className="mt-8">{loadError}</ErrorBanner>;
  }

  if (loadState === "ready" && jobs.length === 0) {
    return (
      <CollectorEmptyState
        icon={Compass}
        title={t("empty.title")}
        description={t("empty.description")}
      >
        <Button href="/collector/jobs" className="px-8 bg-role-collector-500 hover:bg-role-collector-700 text-white border-0">{t("empty.browseJobs")}</Button>
        <Button variant="secondary" onClick={() => void fetchJobs()} className="px-8 border-neutral-200">
          {t("empty.checkForUpdates")}
        </Button>
      </CollectorEmptyState>
    );
  }

  // Future-dated pickups aren't actionable yet — keep them out of hero/current
  // selection entirely so a collector can't Start or Stop a job that isn't due.
  const dueJobs = jobs.filter(j => isPickupDueToday(j.pickupDate));
  const notDueJobs = jobs.filter(j => !isPickupDueToday(j.pickupDate));

  // Determine current hero job and others
  const inProgressStatuses = ["EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
  let currentJob = dueJobs.find(j => inProgressStatuses.includes(j.status));
  if (!currentJob) {
    // fallback to first assigned job in route
    currentJob = dueJobs.find(j => j.status === "ASSIGNED" && routeSequenceByPickupId?.has(j.id)) || dueJobs[0];
  }

  const upcomingRouteJobs = dueJobs.filter(j => j.id !== currentJob?.id && routeSequenceByPickupId?.has(j.id));
  const otherJobs = dueJobs.filter(j => j.id !== currentJob?.id && !routeSequenceByPickupId?.has(j.id));

  return (
    <div className="w-full flex flex-col gap-4 pb-8">
      {currentJob && (
        <div className="flex flex-col gap-3">
          <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">{t("currentStop")}</h2>
          <ActiveJobCard
            job={currentJob}
            onRemoved={handleJobRemoved}
            onStopped={handleJobStopped}
            routeBadge={routeSequenceByPickupId?.has(currentJob.id) ? { sequence: routeSequenceByPickupId.get(currentJob.id)!, total: routeStopsTotal } : null}
            isHero={true}
          />
        </div>
      )}

      {upcomingRouteJobs.length > 0 && (
        <div className="flex flex-col gap-3 mt-2">
          <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">{t("nextUp")}</h2>
          <div className="flex flex-col gap-3">
            {upcomingRouteJobs.map(job => (
              <ActiveJobCard
                key={job.id}
                job={job}
                onRemoved={handleJobRemoved}
                onStopped={handleJobStopped}
                routeBadge={routeSequenceByPickupId?.has(job.id) ? { sequence: routeSequenceByPickupId.get(job.id)!, total: routeStopsTotal } : null}
                isHero={false}
              />
            ))}
          </div>
        </div>
      )}

      {otherJobs.length > 0 && (
        <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-[#E2E8F0]">
          <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">{t("otherAssignedPickups")}</h2>
          <div className="flex flex-col gap-3 opacity-80 hover:opacity-100 transition-opacity">
            {otherJobs.map(job => (
              <ActiveJobCard
                key={job.id}
                job={job}
                onRemoved={handleJobRemoved}
                onStopped={handleJobStopped}
                routeBadge={null}
                isHero={false}
              />
            ))}
          </div>
        </div>
      )}

      {notDueJobs.length > 0 && (
        <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-[#E2E8F0]">
          <h2 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">{t("notDueYet")}</h2>
          <div className="flex flex-col gap-3 opacity-70">
            {notDueJobs.map(job => (
              <ActiveJobCard
                key={job.id}
                job={job}
                onRemoved={handleJobRemoved}
                onStopped={handleJobStopped}
                routeBadge={null}
                isHero={false}
                isDueToday={false}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const STATUS_SEQUENCE: PickupStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED"];

function nextStatusInSequence(current: PickupStatus): PickupStatus | null {
  const index = STATUS_SEQUENCE.indexOf(current);
  if (index === -1 || index === STATUS_SEQUENCE.length - 1) return null;
  return STATUS_SEQUENCE[index + 1];
}

const MIN_EMIT_INTERVAL_MS = 2000;
const MIN_EMIT_DISTANCE_METERS = 5;

function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const EARTH_RADIUS_METERS = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

function geolocationErrorMessage(error: GeolocationPositionError, t: ReturnType<typeof useTranslations>): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return t("locationDenied");
    case error.POSITION_UNAVAILABLE:
      return t("locationUnavailable");
    case error.TIMEOUT:
      return t("locationTimeout");
    default:
      return t("locationGenericError");
  }
}

const socketErrorCodes = ["FORBIDDEN", "NOT_FOUND", "VALIDATION_ERROR", "COLLECTOR_PROFILE_NOT_FOUND"] as const;

function resolveSocketErrorMessage(code: string, t: ReturnType<typeof useTranslations>): string {
  if ((socketErrorCodes as readonly string[]).includes(code)) {
    return t(`socketErrors.${code}` as "socketErrors.FORBIDDEN");
  }
  return t("socketErrors.fallback");
}

function resolveStopPickupErrorMessage(err: unknown, t: ReturnType<typeof useTranslations>): string {
  if (err instanceof AuthApiError) {
    if (err.code === "INVALID_STATUS_TRANSITION") return t("stopErrors.INVALID_STATUS_TRANSITION");
    if (err.code === "FORBIDDEN") return t("stopErrors.FORBIDDEN");
    if (err.code === "NOT_FOUND") return t("stopErrors.NOT_FOUND");
    return t("stopErrors.UNKNOWN");
  }
  return t("stopErrors.UNKNOWN");
}

function ActiveJobCard({
  job,
  onRemoved,
  onStopped,
  routeBadge,
  isHero,
  isDueToday = true,
}: {
  job: PickupRequestSummary;
  onRemoved: (pickupId: string) => void;
  onStopped: () => void;
  routeBadge?: { sequence: number; total: number } | null;
  isHero: boolean;
  /** False for a future-dated assigned pickup — hides Start/Stop, since it isn't actionable yet. */
  isDueToday?: boolean;
}) {
  const t = useTranslations("activeJobTracker");
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const STOP_REASON_LABEL = usePickupStopReasonLabel();
  const [status, setStatus] = React.useState<PickupStatus>(job.status);
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = React.useState<string | null>(null);
  const statusRef = React.useRef<PickupStatus>(job.status);
  React.useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const [advancing, setAdvancing] = React.useState(false);
  const [submittingWeights, setSubmittingWeights] = React.useState(false);
  const [exactWeights, setExactWeights] = React.useState<Record<string, string>>({});
  const [statusError, setStatusError] = React.useState<string | null>(null);

  const [isStopModalOpen, setIsStopModalOpen] = React.useState(false);
  const [stopReason, setStopReason] = React.useState<PickupStopReason | "">("");
  const [stopCustomReason, setStopCustomReason] = React.useState("");
  const [isStopping, setIsStopping] = React.useState(false);
  const [stopError, setStopError] = React.useState<string | null>(null);

  function openStopModal() {
    setStopReason("");
    setStopCustomReason("");
    setStopError(null);
    setIsStopModalOpen(true);
  }

  function handleStopPickup() {
    if (!stopReason) return;
    if (stopReason === "OTHER" && !stopCustomReason.trim()) {
      setStopError(t("stopModal.customReasonRequired"));
      return;
    }
    setStopError(null);
    setIsStopping(true);
    stopPickupRequest(job.id, {
      reason: stopReason,
      customReason: stopReason === "OTHER" ? stopCustomReason.trim() : undefined,
    })
      .then(() => {
        setIsStopping(false);
        setIsStopModalOpen(false);
        onStopped();
      })
      .catch((err: unknown) => {
        setIsStopping(false);
        setStopError(resolveStopPickupErrorMessage(err, t));
      });
  }

  const stopModal = (
    <Modal isOpen={isStopModalOpen} onClose={() => !isStopping && setIsStopModalOpen(false)} title={t("stopModal.title")}>
      <p className="text-[12px] font-medium text-neutral-500 mb-4">{t("stopModal.description")}</p>
      <div className="flex flex-col gap-2 mb-4">
        {STOP_REASONS.map((r) => (
          <label
            key={r}
            className={cn(
              "flex items-center gap-2.5 p-3 rounded-md border cursor-pointer transition-colors",
              stopReason === r ? "border-role-collector-500 bg-role-collector-500/5" : "border-neutral-200 hover:bg-neutral-50",
            )}
          >
            <input
              type="radio"
              name={`stopReason-${job.id}`}
              value={r}
              checked={stopReason === r}
              onChange={() => setStopReason(r)}
              className="accent-role-collector-500"
            />
            <span className="text-[12px] font-medium text-neutral-800">{STOP_REASON_LABEL[r]}</span>
          </label>
        ))}
      </div>

      {stopReason === "OTHER" && (
        <div className="mb-4">
          <label className="block text-[11px] font-bold text-neutral-600 mb-1">{t("stopModal.customReasonLabel")}</label>
          <textarea
            rows={3}
            value={stopCustomReason}
            onChange={(e) => setStopCustomReason(e.target.value)}
            placeholder={t("stopModal.customReasonPlaceholder")}
            className="w-full rounded-md border-neutral-300 shadow-sm focus:border-role-collector-500 focus:ring-role-collector-500 text-[12px]"
            disabled={isStopping}
          />
        </div>
      )}

      {stopError && <ErrorBanner className="mb-4 text-xs p-2">{stopError}</ErrorBanner>}

      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={() => setIsStopModalOpen(false)} disabled={isStopping}>
          {t("stopModal.cancel")}
        </Button>
        <Button variant="destructive" onClick={handleStopPickup} disabled={isStopping || !stopReason}>
          {isStopping ? t("stopModal.submitting") : t("stopModal.submit")}
        </Button>
      </div>
    </Modal>
  );

  const [geoError, setGeoError] = React.useState<string | null>(null);
  const [myLocation, setMyLocation] = React.useState<{ lat: number; lng: number } | null>(null);
  const [routeInfo, setRouteInfo] = React.useState<{ distance: string; duration: string } | null>(null);

  const watchIdRef = React.useRef<number | null>(null);
  const lastEmitRef = React.useRef<{ at: number; lat: number; lng: number } | null>(null);

  const stopSharing = React.useCallback(() => {
    if (watchIdRef.current != null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
  }, []);

  const startSharing = React.useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(t("geolocationNotSupported"));
      return;
    }
    setGeoError(null);
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setMyLocation({ lat: latitude, lng: longitude });

        if (statusRef.current === "EN_ROUTE") {
          const distanceToUser = haversineDistanceMeters(latitude, longitude, job.latitude || 0, job.longitude || 0);
          if (distanceToUser <= 50) {
            getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, { pickupRequestId: job.id, status: "ARRIVED" });
          }
        }

        const now = Date.now();
        const last = lastEmitRef.current;
        const shouldEmit =
          !last ||
          now - last.at >= MIN_EMIT_INTERVAL_MS ||
          haversineDistanceMeters(last.lat, last.lng, latitude, longitude) >= MIN_EMIT_DISTANCE_METERS;
        if (!shouldEmit) return;

        lastEmitRef.current = { at: now, lat: latitude, lng: longitude };
        getTrackingSocket().emit(PICKUP_LOCATION_UPDATE_EVENT, {
          pickupRequestId: job.id,
          lat: latitude,
          lng: longitude,
        });
      },
      (err) => {
        if (err.code === err.TIMEOUT) {
          setGeoError(t("gpsWeak"));
          return;
        }
        setGeoError(geolocationErrorMessage(err, t));
        stopSharing();
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    watchIdRef.current = watchId;
  }, [job.id, job.latitude, job.longitude, stopSharing, t]);

  React.useEffect(() => {
    const socket = getTrackingSocket();

    function handleStatus(payload: PickupStatusPayload) {
      if (payload.pickupRequestId !== job.id) return;
      setStatus(payload.status);
      setAdvancing(false);
      setSubmittingWeights(false);
      if (payload.status === "COMPLETED") {
        onRemoved(job.id);
      }
    }

    function handleError(payload: PickupErrorPayload) {
      if (payload.pickupRequestId && payload.pickupRequestId !== job.id) return;
      if (payload.event === PICKUP_STATUS_UPDATE_EVENT || payload.event === PICKUP_SUBMIT_WEIGHTS_EVENT) {
        setAdvancing(false);
        setSubmittingWeights(false);
        setStatusError(resolveSocketErrorMessage(payload.error.code, t));
      } else if (payload.event === PICKUP_LOCATION_UPDATE_EVENT) {
        setGeoError(resolveSocketErrorMessage(payload.error.code, t));
      }
    }

    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    socket.on(PICKUP_ERROR_EVENT, handleError);
    socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: job.id });

    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
      socket.off(PICKUP_ERROR_EVENT, handleError);
    };
  }, [job.id, onRemoved, t]);

  React.useEffect(() => {
    if (status === "EN_ROUTE") {
      startSharing();
    } else {
      stopSharing();
    }
    return () => {
      stopSharing();
    };
  }, [status, startSharing, stopSharing]);

  function handleAdvanceStatus() {
    const next = nextStatusInSequence(status);
    if (!next) return;
    setStatusError(null);
    setAdvancing(true);
    getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, { pickupRequestId: job.id, status: next });
  }

  function handleSubmitWeights() {
    const weights: Record<string, number> = {};
    for (const item of job.items) {
      const raw = exactWeights[item.category] ?? "";
      const num = Number(raw);
      if (!raw.trim() || !Number.isFinite(num) || num <= 0) {
        setStatusError(t("enterValidWeight", { category: item.category }));
        return;
      }
      weights[item.category] = num;
    }
    setStatusError(null);
    setSubmittingWeights(true);
    getTrackingSocket().emit(PICKUP_SUBMIT_WEIGHTS_EVENT, { pickupRequestId: job.id, weights });
  }

  const nextStatus = nextStatusInSequence(status);

  const resolvePhotoUrl = (url: string) =>
    url.startsWith("http") ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`;

  const photosAndAiReport = (job.photoUrls.length > 0 || (job.aiConditionReports && job.aiConditionReports.length > 0) || job.wasteDescription) && (
    <div className="flex flex-col gap-3">
      {job.photoUrls.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {job.photoUrls.map((url, i) => (
            <div
              key={i}
              onClick={() => setSelectedImageUrl(resolvePhotoUrl(url))}
              className="w-20 h-20 flex-shrink-0 rounded-md overflow-hidden border border-[#E2E8F0] cursor-pointer hover:opacity-80 transition-opacity"
            >
              <img src={resolvePhotoUrl(url)} alt={t("aiReport.wasteItemAlt")} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}
      {job.aiConditionReports && job.aiConditionReports.length > 0 && (
        <div className="bg-role-collector-50 border border-role-collector-500/20 rounded-md p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Icon icon={Sparkles} size="sm" className="text-role-collector-700" />
            <h3 className="text-[11px] font-bold text-role-collector-700 uppercase tracking-wide">
              {t("aiReport.title")}
              {job.aiConditionReports.length > 1 ? ` (${t("aiReport.itemCount", { count: job.aiConditionReports.length })})` : ""}
            </h3>
          </div>
          <div className="flex flex-col gap-3">
            {job.aiConditionReports.map((report, idx) => (
              <div key={idx} className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white p-3 rounded-md border border-role-collector-500/20 shadow-sm">
                    <p className="text-[10px] text-neutral-500 uppercase font-bold mb-1">{t("aiReport.visualCondition")}</p>
                    <p className="text-[12px] font-bold text-neutral-900">{report.visualCondition || t("aiReport.unknown")}</p>
                  </div>
                  <div className="bg-white p-3 rounded-md border border-role-collector-500/20 shadow-sm">
                    <p className="text-[10px] text-neutral-500 uppercase font-bold mb-1">{t("aiReport.visibleDamage")}</p>
                    <p className="text-[12px] font-bold text-red-600 line-clamp-2">{report.visibleDamage || t("aiReport.noneVisible")}</p>
                  </div>
                </div>
                {report.aiSummary && (
                  <p className="text-[11px] font-medium text-neutral-600 leading-relaxed italic border-l-2 border-role-collector-500 pl-3">
                    &quot;{report.aiSummary}&quot;
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {(!job.aiConditionReports || job.aiConditionReports.length === 0) && job.wasteDescription && (
        <div className="bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
          <p className="text-[11px] font-bold text-neutral-900 mb-1">{t("aiReport.descriptionNotes")}</p>
          <p className="text-[12px] font-medium text-neutral-700">{job.wasteDescription}</p>
        </div>
      )}
    </div>
  );

  const photoLightbox = selectedImageUrl && (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
      onClick={() => setSelectedImageUrl(null)}
    >
      <button
        className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-md transition-colors text-white"
        onClick={() => setSelectedImageUrl(null)}
      >
        <X size={24} />
      </button>
      <img
        src={selectedImageUrl}
        alt={t("aiReport.fullPreviewAlt")}
        className="max-w-full max-h-full object-contain rounded-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );

  if (!isHero) {
    // Compact View for Queue
    return (
      <>
        <div className="bg-white border border-[#E2E8F0] rounded-md p-4 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between cursor-pointer group" onClick={() => setIsExpanded(!isExpanded)}>
            <div className="flex items-center gap-3">
              {routeBadge ? (
                <div className="flex shrink-0 items-center justify-center w-8 h-8 rounded-full font-bold text-[11px] bg-neutral-100 text-neutral-500">
                  {routeBadge.sequence < 10 ? `0${routeBadge.sequence}` : routeBadge.sequence}
                </div>
              ) : (
                <div className="flex shrink-0 items-center justify-center w-8 h-8 rounded-full font-bold text-[11px] bg-neutral-100 text-neutral-500">
                  -
                </div>
              )}

              <div className="flex flex-col">
                <h3 className="text-[12px] font-bold text-[#0F172A] truncate">{formatAddressParts(job.pickupFormattedAddress).title}</h3>
                <div className="flex items-center gap-2 text-[10px] font-medium text-neutral-500 mt-0.5">
                  <span>{job.items.map(i => i.category).join(" · ")}</span>
                  {formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items) && (
                    <>
                      <span>•</span>
                      <span>{formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isDueToday && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-2 py-1">
                  {t("notDueYetBadge", { date: formatDate(job.pickupDate) })}
                </span>
              )}
              {isDueToday && status === "ASSIGNED" && nextStatus && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => { e.stopPropagation(); handleAdvanceStatus(); }}
                  disabled={advancing}
                  className="text-role-collector-700 hover:bg-role-collector-50 text-[10px] font-bold uppercase tracking-wide"
                >
                  {advancing ? t("startBusy") : t("start")}
                </Button>
              )}
              <div className="p-1 text-neutral-400 group-hover:text-neutral-600 transition-colors">
                <Icon icon={isExpanded ? ChevronUp : ChevronDown} />
              </div>
            </div>
          </div>

          {isExpanded && (
            <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-3 mt-1 animate-in fade-in slide-in-from-top-2">
              {job.requester && (
                <div className="flex items-center gap-3 mb-1">
                  <Avatar src={resolveAvatarUrl(job.requester.avatarUrl ?? null)} name={job.requester.fullName} size="md" />
                  <div className="flex flex-col">
                    <span className="text-[12px] font-bold text-[#0F172A]">{job.requester.fullName}</span>
                    {job.requester.phone ? (
                      <div className="flex items-center gap-1 text-[11px]">
                        <Icon icon={Phone} size="sm" className="text-role-collector-500" />
                        <a href={`tel:${job.requester.phone}`} onClick={e => e.stopPropagation()} className="text-role-collector-700 hover:underline font-bold">
                          {job.requester.phone}
                        </a>
                      </div>
                    ) : (
                      <span className="text-[11px] text-neutral-400 italic">{t("noPhoneProvided")}</span>
                    )}
                  </div>
                </div>
              )}

              {photosAndAiReport}

              <ChatWidget
                targetUserId={job.requesterId}
                targetUserName={job.requester?.fullName ?? t("requesterFallback")}
                isActive={status !== "COMPLETED" && status !== "CANCELLED"}
                showHeader={false}
                className="border border-[#E2E8F0] rounded-md bg-[#F8FAFC] max-h-[350px]"
              />

              {isDueToday && status !== "ASSIGNED" && status !== "COMPLETED" && status !== "CANCELLED" && (
                <div className="flex items-center justify-end pt-1">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={(e) => { e.stopPropagation(); openStopModal(); }}
                  >
                    <Icon icon={Ban} size="sm" className="w-4 h-4" />
                    {t("stopPickup")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
        {stopModal}
        {photoLightbox}
      </>
    );
  }

  // Hero View for Current Job
  return (
    <>
      <div className="bg-white border border-[#E2E8F0] shadow-sm flex flex-col rounded-md overflow-hidden">
        {/* Header Info */}
        <div className="p-4 md:p-5 flex flex-col md:flex-row items-start justify-between gap-4 border-b border-[#E2E8F0]">
          <div className="flex items-start gap-4">
            <div className="flex flex-col w-full">
              {job.requester ? (
                <div className="flex items-start gap-3 mb-3">
                  <Avatar src={resolveAvatarUrl(job.requester.avatarUrl ?? null)} name={job.requester.fullName} size="md" />
                  <div className="flex flex-col gap-1">
                    <h1 className="text-[15px] font-bold text-[#0F172A] leading-tight">
                      {job.requester.fullName}
                    </h1>
                    {job.requester.phone ? (
                      <div className="flex items-center gap-1 text-[12px]">
                        <Icon icon={Phone} size="sm" className="text-role-collector-500" />
                        <a href={`tel:${job.requester.phone}`} className="text-role-collector-700 hover:underline font-bold">
                          {job.requester.phone}
                        </a>
                      </div>
                    ) : (
                      <span className="text-[12px] text-neutral-400 italic">{t("noPhoneProvided")}</span>
                    )}
                    <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                      <Icon icon={MapPin} size="sm" />
                      <span className="line-clamp-1">{formatAddressParts(job.pickupFormattedAddress).title}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1 mb-3">
                  <h1 className="text-[15px] font-bold text-[#0F172A]">{t("pickupRequestFallback")}</h1>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                    <Icon icon={MapPin} size="sm" />
                    <span className="line-clamp-1">{formatAddressParts(job.pickupFormattedAddress).title}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-3 border-t border-[#E2E8F0]">
                <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide ${status === "EN_ROUTE" || status === "ARRIVED" || status === "VERIFYING_WEIGHTS" ? "bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20" :
                      "bg-neutral-100 text-neutral-600"
                  }`}>
                  {PICKUP_STATUS_LABEL[status]}
                </span>
                <span className="text-[11px] font-bold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-md">
                  {job.items.map(i => i.category).join(" · ")}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col md:items-end gap-1 text-[11px] font-medium bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2 rounded-md w-full md:w-auto">
            <div className="flex justify-between md:justify-start w-full gap-4">
              <span className="text-neutral-500">{t("amount")}</span>
              <span className="font-bold text-[#0F172A]">{formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items) || "—"}</span>
            </div>
            <div className="flex justify-between md:justify-start w-full gap-4">
              <span className="text-neutral-500">{t("window")}</span>
              <span className="font-bold text-[#0F172A]">{formatDate(job.pickupDate)}</span>
            </div>
          </div>
        </div>

        {photosAndAiReport && <div className="px-4 md:px-5 pt-4">{photosAndAiReport}</div>}

        {statusError && <div className="px-6 py-2"><ErrorBanner>{statusError}</ErrorBanner></div>}
        {geoError && <div className="px-6 py-2"><ErrorBanner>{geoError}</ErrorBanner></div>}

        {/* Hero Body */}
        <div className="flex flex-col">
          {status === "EN_ROUTE" && job.latitude != null && job.longitude != null && (
            <div className="flex flex-col gap-4">
              <div className="relative h-[300px] w-full bg-neutral-100 rounded-b-md overflow-hidden">
                <MapView
                  center={myLocation ?? { lat: job.latitude, lng: job.longitude }}
                  marker={myLocation ? { ...myLocation, label: t("youMarkerLabel") } : undefined}
                  routeOrigin={myLocation ?? undefined}
                  routeDestination={{ lat: job.latitude, lng: job.longitude }}
                  onRouteCalculated={setRouteInfo}
                  className="absolute inset-0 w-full h-full border-0"
                />

                {/* Live Navigation Overlay */}
                {routeInfo && (
                  <div className="absolute top-4 left-4 right-4 md:right-auto bg-white/95 backdrop-blur-md p-4 rounded-md shadow-lg border border-[#E2E8F0] flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xl font-bold text-[#0F172A] leading-none">{routeInfo.duration}</p>
                      <p className="text-[11px] font-medium text-neutral-500 mt-1">{t("away", { distance: routeInfo.distance })}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-center p-4 bg-[#F8FAFC] border-t border-[#E2E8F0]">
                <Button
                  size="lg"
                  disabled={advancing}
                  onClick={handleAdvanceStatus}
                  className="bg-role-collector-500 hover:bg-role-collector-700 text-white font-bold px-12 border-0 shadow-sm w-full sm:w-auto"
                >
                  {advancing ? t("updatingEllipsis") : t("arrived")}
                </Button>
              </div>
            </div>
          )}

          {status === "ARRIVED" && (
            <div className="p-4 md:p-5 bg-[#F8FAFC] flex flex-col items-center">
              <div className="w-full max-w-2xl bg-white border border-[#E2E8F0] p-4 md:p-5 rounded-md shadow-sm">
                <div className="flex flex-col items-center text-center mb-6">
                  <div className="w-12 h-12 bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20 rounded-md flex items-center justify-center mb-3">
                    <Scale className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-[#0F172A]">{t("recordWeightTitle")}</h2>
                  <p className="text-[12px] font-medium text-neutral-500 mt-1">{t("recordWeightSubtitle")}</p>
                </div>

                <div className="flex flex-col gap-3 mb-6">
                  {job.items.map((item) => {
                    const quantityLabel = item.exactWeightKg ? `${item.exactWeightKg} kg` : (item.quantity && item.quantityUnit ? `${item.quantity} ${item.quantityUnit}` : t("pending"));
                    return (
                      <div key={item.category} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md gap-4">
                        <div className="flex flex-col">
                          <span className="text-[12px] font-bold text-[#0F172A]">{item.category}</span>
                          <span className="text-[11px] font-medium text-neutral-500">{quantityLabel}</span>
                        </div>
                        <div className="w-full sm:w-48">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="any"
                            placeholder="0.0"
                            className="bg-white text-right font-bold text-lg"
                            value={exactWeights[item.category] ?? ""}
                            onChange={(e) => setExactWeights(prev => ({ ...prev, [item.category]: e.target.value }))}
                            icon={<span className="text-neutral-400 font-bold">kg</span>}
                            iconPosition="right"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                  <Button
                    variant="ghost"
                    onClick={() => getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, { pickupRequestId: job.id, status: "EN_ROUTE" })}
                    className="text-neutral-500 w-full sm:w-auto"
                  >
                    {t("backToEnRoute")}
                  </Button>
                  <Button
                    size="lg"
                    disabled={submittingWeights}
                    onClick={handleSubmitWeights}
                    className="bg-role-collector-500 hover:bg-role-collector-700 text-white font-bold w-full sm:w-auto px-8 border-0"
                  >
                    {submittingWeights ? t("submittingEllipsis") : t("submitWeights")}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {status === "VERIFYING_WEIGHTS" && (
            <div className="p-8 md:p-10 bg-[#F8FAFC] flex flex-col items-center justify-center min-h-[300px]">
              <div className="w-12 h-12 bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20 rounded-md flex items-center justify-center mb-4 animate-pulse">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[#0F172A] mb-1 text-center">{t("waitingConfirmationTitle")}</h2>
              <p className="text-[12px] font-medium text-neutral-500 text-center max-w-md">
                {t("waitingConfirmationDescription")}
              </p>
            </div>
          )}

          {status === "ASSIGNED" && (
            <div className="p-4 md:p-5 bg-[#F8FAFC] flex flex-col items-center justify-center min-h-[250px] border-t border-[#E2E8F0]">
              <h3 className="text-[15px] font-bold text-[#0F172A] mb-1">{t("readyToCollectTitle")}</h3>
              <p className="text-[12px] font-medium text-neutral-500 mb-4">{t("readyToCollectDescription")}</p>
              <Button
                size="lg"
                disabled={advancing}
                onClick={handleAdvanceStatus}
                className="bg-role-collector-500 hover:bg-role-collector-700 text-white font-bold px-12 border-0 shadow-sm"
              >
                {advancing ? t("startingEllipsis") : t("startDriving")}
              </Button>
            </div>
          )}
        </div>

        <ChatWidget
          targetUserId={job.requesterId}
          targetUserName={job.requester?.fullName ?? t("requesterFallback")}
          isActive={status !== "COMPLETED" && status !== "CANCELLED"}
          showHeader={false}
          className="mt-4 border-t-0 border-x-0 border-b-0 rounded-none bg-[#F8FAFC]"
        />

        {status !== "ASSIGNED" && status !== "COMPLETED" && status !== "CANCELLED" && (
          <div className="flex flex-col items-stretch sm:items-end gap-2 px-4 md:px-5 py-3 border-t border-[#E2E8F0]">
            <Button
              variant="destructive"
              size="md"
              onClick={openStopModal}
              className="w-full sm:w-auto"
            >
              <Icon icon={Ban} size="sm" className="w-4 h-4" />
              {t("stopPickup")}
            </Button>
          </div>
        )}
      </div>
      {stopModal}
      {photoLightbox}
    </>
  );
}