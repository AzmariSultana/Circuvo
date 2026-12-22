"use client";

import { formatItemAmount } from "@/lib/estimate";
import { itemKey, useItemLabel } from "@/lib/materials";

import { useL } from "@/lib/useL";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Ban, Camera, CheckCircle2, ChevronDown, ChevronUp, Compass, CreditCard, MapPin, Navigation, Phone, Scale, Search, ShieldCheck, X, Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/Avatar";
import { formatDate } from "@/components/AvailableJobListItem";
import { Button } from "@/components/Button";
import { ChatWidget } from "@/components/ChatWidget";
import { CollectorEmptyState } from "@/components/CollectorEmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { describeWhen } from "@/components/household/WhenPicker";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { Input } from "@/components/Input";
import { MakePaymentModal } from "@/components/MakePaymentModal";
import { Map as MapView } from "@/components/Map";
import { Modal } from "@/components/Modal";
import {
  formatEstimatedWeightRange,
  getPickupDetail,
  listAssignedPickups,
  stopPickupRequest,
  verifyHandoverCode,
  type PickupRequestSummary,
  type PickupStatus,
  type PickupStopReason,
} from "@/lib/api/pickups";
import { getActiveRoute } from "@/lib/api/routes";
import { resolveAvatarUrl } from "@/lib/api/users";
import { uploadWastePhotos } from "@/lib/api/wastePhotos";
import { resolveApiError, resolveSocketError } from "@/lib/apiError";
import { publicEnv } from "@/lib/env";
import { orderNumber } from "@/lib/orderNumber";
import { isValidPin, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { usePickupStatusLabel, usePickupStopReasonLabel } from "@/lib/pickupStatus";
import {
  getTrackingSocket,
  JOB_ASSIGNED_EVENT,
  PICKUP_ERROR_EVENT,
  PICKUP_JOIN_EVENT,
  PICKUP_LOCATION_UPDATE_EVENT,
  PICKUP_STATUS_EVENT,
  PICKUP_STATUS_UPDATE_EVENT,
  PICKUP_SUBMIT_WEIGHTS_EVENT,
  type JobAssignedPayload,
  type PickupErrorPayload,
  type PickupStatusPayload,
} from "@/lib/socket";
import { cn, formatAddressParts } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";
import { portalType } from "@/components/portalType";

type LoadState = "loading" | "ready" | "error";


/** A scrap photo thumbnail button; if the image can't be loaded it isn't shown at all. */
function PhotoThumb({ src, alt, onOpen }: { src: string; alt: string; onOpen: () => void }) {
  const [failed, setFailed] = React.useState(false);
  const wrapRef = React.useRef<HTMLButtonElement>(null);
  // A photo can fail before React is listening (server-rendered page); catch that case on mount too.
  React.useEffect(() => {
    const img = wrapRef.current?.querySelector("img");
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (failed) return null;
  return (
    <button
      ref={wrapRef}
      type="button"
      aria-label={alt}
      onClick={onOpen}
      className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 transition-opacity hover:opacity-80"
    >
      <Image src={src} alt={alt} width={64} height={64} unoptimized onError={() => setFailed(true)} className="h-full w-full object-cover" />
    </button>
  );
}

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

export function ActiveJobTracker() {
  const t = useTranslations("activeJobTracker");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCommon = useTranslations("common");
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
        setRouteStopsTotal(routePlan?.stops.length || 0);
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
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadErrors.generic")));
        setLoadState("error");
      });
  }, [loadJobs, t, tErrors, tFields]);

  React.useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  React.useEffect(() => {
    function handleFocusOrVisible() {
      if (document.visibilityState !== "visible") return;
      void loadJobs().catch(() => {});
    }
    document.addEventListener("visibilitychange", handleFocusOrVisible);
    window.addEventListener("focus", handleFocusOrVisible);
    return () => {
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      window.removeEventListener("focus", handleFocusOrVisible);
    };
  }, [loadJobs]);

  React.useEffect(() => {
    const socket = getTrackingSocket();
    function handleJobAssigned(_payload: JobAssignedPayload) {
      void loadJobs().catch(() => {});
    }
    socket.on(JOB_ASSIGNED_EVENT, handleJobAssigned);
    return () => {
      socket.off(JOB_ASSIGNED_EVENT, handleJobAssigned);
    };
  }, [loadJobs]);

  const handleJobRemoved = React.useCallback((pickupId: string) => {
    setJobs((prev) => prev.filter((job) => job.id !== pickupId));
  }, []);

  const handleJobStopped = React.useCallback(() => {
    void loadJobs().catch(() => {});
  }, [loadJobs]);

  if (loadState === "loading") {
    return (
      <div
        role="status"
        aria-label={t("loadingActiveJob")}
        className="flex w-full flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-12 shadow-sm"
      >
        <div className="mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-role-collector-700" />
        <p className="text-body-sm font-semibold text-neutral-600">{t("loadingActiveJob")}</p>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <ErrorBanner>{loadError}</ErrorBanner>
        <button
          type="button"
          onClick={() => void fetchJobs()}
          className="min-h-[48px] shrink-0 self-start rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50 sm:self-auto"
        >
          {tCommon("retry")}
        </button>
      </div>
    );
  }

  if (loadState === "ready" && jobs.length === 0) {
    return (
      <CollectorEmptyState
        icon={Compass}
        title={t("empty.title")}
        description={t("empty.description")}
      >
        <Link
          href="/collector/jobs"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{t("empty.browseJobs")}</span>
        </Link>
        <button
          type="button"
          onClick={() => void fetchJobs()}
          className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-6 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
        >
          {t("empty.checkForUpdates")}
        </button>
      </CollectorEmptyState>
    );
  }

  const dueJobs = jobs.filter((j) => isPickupDueToday(j.pickupDate));
  const notDueJobs = jobs.filter((j) => !isPickupDueToday(j.pickupDate));

  const inProgressStatuses = ["EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];
  let currentJob = dueJobs.find((j) => inProgressStatuses.includes(j.status));
  if (!currentJob) {
    currentJob =
      dueJobs.find((j) => j.status === "ASSIGNED" && routeSequenceByPickupId?.has(j.id)) ||
      dueJobs[0];
  }

  const upcomingRouteJobs = dueJobs.filter(
    (j) => j.id !== currentJob?.id && routeSequenceByPickupId?.has(j.id),
  );
  const otherJobs = dueJobs.filter(
    (j) => j.id !== currentJob?.id && !routeSequenceByPickupId?.has(j.id),
  );

  return (
    <div className="flex w-full flex-col gap-6 pb-6">
      {currentJob && (
        <section className="flex flex-col gap-3" aria-labelledby="active-current-stop-heading">
          <h2 id="active-current-stop-heading" className={portalType.sectionTitle}>
            {t("currentStop")}
          </h2>
          <ActiveJobCard
            key={currentJob.id}
            job={currentJob}
            onRemoved={handleJobRemoved}
            onStopped={handleJobStopped}
            routeBadge={
              routeSequenceByPickupId?.has(currentJob.id)
                ? { sequence: routeSequenceByPickupId.get(currentJob.id)!, total: routeStopsTotal }
                : null
            }
            isHero={true}
          />
        </section>
      )}

      {upcomingRouteJobs.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="active-next-up-heading">
          <h2 id="active-next-up-heading" className={portalType.sectionTitle}>
            {t("nextUp")}
          </h2>
          <div className="flex flex-col divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            {upcomingRouteJobs.map((job) => (
              <ActiveJobCard
                key={job.id}
                job={job}
                onRemoved={handleJobRemoved}
                onStopped={handleJobStopped}
                routeBadge={
                  routeSequenceByPickupId?.has(job.id)
                    ? { sequence: routeSequenceByPickupId.get(job.id)!, total: routeStopsTotal }
                    : null
                }
                isHero={false}
              />
            ))}
          </div>
        </section>
      )}

      {otherJobs.length > 0 && (
        <section className="flex flex-col gap-3 border-t border-neutral-200 pt-5" aria-labelledby="active-other-heading">
          <h2 id="active-other-heading" className={portalType.sectionTitle}>
            {t("otherAssignedPickups")}
          </h2>
          <div className="flex flex-col divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            {otherJobs.map((job) => (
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
        </section>
      )}

      {notDueJobs.length > 0 && (
        <section className="flex flex-col gap-3 border-t border-neutral-200 pt-5" aria-labelledby="active-not-due-heading">
          <h2 id="active-not-due-heading" className={portalType.sectionTitle}>
            {t("notDueYet")}
          </h2>
          <div className="flex flex-col divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            {notDueJobs.map((job) => (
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
        </section>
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
  isDueToday?: boolean;
}) {
  const t = useTranslations("activeJobTracker");
  const tSell = useTranslations("sell");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
  const intFmt = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD");
  const categoryLabel = React.useCallback(
    (category: string) => (isWasteCategory(category) ? tWaste(`${category}.label`) : category),
    [tWaste],
  );
  const itemLabel = useItemLabel(categoryLabel);
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const STOP_REASON_LABEL = usePickupStopReasonLabel();

  const [liveUpdate, setLiveUpdate] = React.useState<{
    forUpdatedAt: string;
    status: PickupStatus;
    handoverVerified?: boolean;
    rejectionCount?: number;
    rejectionReason?: string | null;
  } | null>(null);
  const activeLive = liveUpdate?.forUpdatedAt === job.updatedAt ? liveUpdate : null;
  const status = activeLive?.status ?? job.status;
  const handoverVerified =
    activeLive?.handoverVerified !== undefined
      ? activeLive.handoverVerified
      : Boolean(job.handoverVerified);
  const rejectionCount = activeLive?.rejectionCount ?? (job.weightRejectionCount ?? 0);
  const rejectionReason =
    activeLive?.rejectionReason !== undefined
      ? activeLive.rejectionReason
      : (job.lastWeightRejectionReason ?? null);
  const weightsLocked = rejectionCount >= 3;

  const [isExpanded, setIsExpanded] = React.useState(false);
  const [showEnRouteMap, setShowEnRouteMap] = React.useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = React.useState<string | null>(null);
  const statusRef = React.useRef<PickupStatus>(status);
  const jobUpdatedAtRef = React.useRef<string>(job.updatedAt);
  React.useEffect(() => {
    statusRef.current = status;
    jobUpdatedAtRef.current = job.updatedAt;
  }, [status, job.updatedAt]);

  const [advancing, setAdvancing] = React.useState(false);
  const [handoverCodeInput, setHandoverCodeInput] = React.useState("");
  const [verifyingHandover, setVerifyingHandover] = React.useState(false);
  const [handoverError, setHandoverError] = React.useState<string | null>(null);
  const [submittingWeights, setSubmittingWeights] = React.useState(false);
  const [exactWeights, setExactWeights] = React.useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of job.items) {
      if (typeof item.exactWeightKg === "number" && item.exactWeightKg > 0) {
        initial[itemKey(item)] = String(item.exactWeightKg);
      }
    }
    return initial;
  });

  const liveTotalPayable = React.useMemo(() => {
    if (!job.bidAmountsPerKg) return 0;
    let total = 0;
    for (const item of job.items) {
      const rate = job.bidAmountsPerKg[itemKey(item)] ?? 0;
      if (rate <= 0) continue;
      const entered = Number(normalizeDigits(exactWeights[itemKey(item)] ?? ""));
      const kg = Number.isFinite(entered) && entered > 0 ? entered : (item.exactWeightKg ?? 0);
      if (kg > 0) total += kg * rate;
    }
    return Math.round(total * 100) / 100;
  }, [job.bidAmountsPerKg, job.items, exactWeights]);
  const liveTotalPayableRef = React.useRef(liveTotalPayable);
  React.useEffect(() => {
    liveTotalPayableRef.current = liveTotalPayable;
  }, [liveTotalPayable]);

  const [completedUnpaidAmount, setCompletedUnpaidAmount] = React.useState<number | null>(null);
  const [showPaymentModal, setShowPaymentModal] = React.useState(false);
  const [uploadedScalePhotos, setUploadedScalePhotos] = React.useState<{
    forJobId: string;
    urls: Record<string, string>;
  }>({ forJobId: job.id, urls: {} });
  const scalePhotos: Record<string, string> = {
    ...(job.scalePhotoUrls ?? {}),
    ...(uploadedScalePhotos.forJobId === job.id ? uploadedScalePhotos.urls : {}),
  };
  const [uploadingCategory, setUploadingCategory] = React.useState<string | null>(null);
  /** Optional grade per material (A clean & sorted, B normal, C dirty/mixed), shown on the receipt. */
  const [grades, setGrades] = React.useState<Record<string, "A" | "B" | "C">>({});
  const L = useL();
  const [scaleUploadError, setScaleUploadError] = React.useState<string | null>(null);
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
        setStopError(resolveApiError(err, tErrors, tFields, t("stopErrors.UNKNOWN")));
      });
  }

  const stopModal = (
    <Modal isOpen={isStopModalOpen} onClose={() => !isStopping && setIsStopModalOpen(false)} title={t("stopModal.title")}>
      <p className="mb-4 text-body-sm text-neutral-600">{t("stopModal.description")}</p>
      <div className="mb-4 flex flex-col gap-2">
        {STOP_REASONS.map((r) => (
          <label
            key={r}
            className={cn(
              "flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors",
              stopReason === r
                ? "border-role-collector-500 bg-role-collector-50"
                : "border-neutral-200 hover:bg-neutral-50",
            )}
          >
            <input
              type="radio"
              name={`stopReason-${job.id}`}
              value={r}
              checked={stopReason === r}
              onChange={() => setStopReason(r)}
              className="h-5 w-5 accent-role-collector-700"
            />
            <span className="text-body-sm font-medium text-neutral-900">{STOP_REASON_LABEL[r]}</span>
          </label>
        ))}
      </div>

      {stopReason === "OTHER" && (
        <div className="mb-4">
          <label className="mb-1 block text-body-sm font-semibold text-neutral-800">
            {t("stopModal.customReasonLabel")}
          </label>
          <textarea
            rows={3}
            value={stopCustomReason}
            onChange={(e) => setStopCustomReason(e.target.value)}
            placeholder={t("stopModal.customReasonPlaceholder")}
            className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-role-collector-500 focus:outline-none"
            disabled={isStopping}
          />
        </div>
      )}

      {stopError && <ErrorBanner className="mb-4">{stopError}</ErrorBanner>}

      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={() => setIsStopModalOpen(false)} disabled={isStopping} className="rounded-xl">
          {t("stopModal.cancel")}
        </Button>
        <Button
          variant="destructive"
          onClick={handleStopPickup}
          disabled={isStopping || !stopReason}
          className="rounded-xl"
        >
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
          const distanceToUser = haversineDistanceMeters(
            latitude,
            longitude,
            job.latitude || 0,
            job.longitude || 0,
          );
          if (distanceToUser <= 50) {
            getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, {
              pickupRequestId: job.id,
              status: "ARRIVED",
            });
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
      setLiveUpdate((prev) => ({
        forUpdatedAt: jobUpdatedAtRef.current,
        status: payload.status,
        handoverVerified:
          payload.handoverVerified !== undefined
            ? payload.handoverVerified
            : payload.status === "EN_ROUTE"
              ? false
              : prev?.forUpdatedAt === jobUpdatedAtRef.current
                ? prev.handoverVerified
                : undefined,
        rejectionCount:
          payload.weightRejectionCount !== undefined
            ? payload.weightRejectionCount
            : prev?.forUpdatedAt === jobUpdatedAtRef.current
              ? prev.rejectionCount
              : undefined,
        rejectionReason:
          payload.lastWeightRejectionReason !== undefined
            ? payload.lastWeightRejectionReason
            : prev?.forUpdatedAt === jobUpdatedAtRef.current
              ? prev.rejectionReason
              : undefined,
      }));
      setAdvancing(false);
      setSubmittingWeights(false);
      if (payload.status === "CANCELLED" || payload.status === "PENDING") {
        onRemoved(job.id);
        return;
      }
      if (payload.status === "COMPLETED") {
        if (payload.hasPayment !== false) {
          onRemoved(job.id);
          return;
        }
        const immediateAmount = liveTotalPayableRef.current;
        if (immediateAmount > 0) {
          setCompletedUnpaidAmount(immediateAmount);
        }
        void getPickupDetail(job.id)
          .then(({ pickup }) => {
            if (pickup.hasPayment) {
              onRemoved(job.id);
              return;
            }
            const verifiedTotal = pickup.bidAmountsPerKg
              ? pickup.items.reduce(
                  (sum, it) => sum + (it.exactWeightKg ?? 0) * (pickup.bidAmountsPerKg?.[itemKey(it)] ?? 0),
                  0,
                )
              : 0;
            const rounded = Math.round(verifiedTotal * 100) / 100;
            if (rounded > 0) {
              setCompletedUnpaidAmount(rounded);
            } else if (immediateAmount <= 0) {
              onRemoved(job.id);
            }
          })
          .catch(() => {
            if (immediateAmount <= 0) onRemoved(job.id);
          });
      }
    }

    function handleError(payload: PickupErrorPayload) {
      if (payload.pickupRequestId && payload.pickupRequestId !== job.id) return;
      if (payload.event === PICKUP_STATUS_UPDATE_EVENT || payload.event === PICKUP_SUBMIT_WEIGHTS_EVENT) {
        setAdvancing(false);
        setSubmittingWeights(false);
        setStatusError(resolveSocketError(payload.error, tErrors, tFields, t("socketErrors.fallback")));
      } else if (payload.event === PICKUP_LOCATION_UPDATE_EVENT) {
        setGeoError(resolveSocketError(payload.error, tErrors, tFields, t("socketErrors.fallback")));
      }
    }

    const joinRoom = () => socket.emit(PICKUP_JOIN_EVENT, { pickupRequestId: job.id });

    socket.on(PICKUP_STATUS_EVENT, handleStatus);
    socket.on(PICKUP_ERROR_EVENT, handleError);
    socket.on("connect", joinRoom);
    joinRoom();

    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleStatus);
      socket.off(PICKUP_ERROR_EVENT, handleError);
      socket.off("connect", joinRoom);
    };
  }, [job.id, onRemoved, t, tErrors, tFields]);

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

  async function handleVerifyHandover(event: React.FormEvent) {
    event.preventDefault();
    const cleanCode = normalizePin(handoverCodeInput);
    if (!isValidPin(cleanCode)) {
      setHandoverError(t("handover.invalidFormat"));
      return;
    }

    setHandoverError(null);
    setVerifyingHandover(true);
    try {
      await verifyHandoverCode(job.id, cleanCode);
      setLiveUpdate((prev) => ({
        forUpdatedAt: jobUpdatedAtRef.current,
        status: prev?.status ?? statusRef.current,
        handoverVerified: true,
        rejectionCount: prev?.rejectionCount,
        rejectionReason: prev?.rejectionReason,
      }));
      setHandoverCodeInput("");
    } catch (err) {
      setHandoverError(resolveApiError(err, tErrors, tFields, t("handover.verifyFailed")));
    } finally {
      setVerifyingHandover(false);
    }
  }

  async function handleScalePhotoUpload(category: string, file: File | undefined) {
    if (!file) return;
    setScaleUploadError(null);
    setUploadingCategory(category);
    try {
      const { urls } = await uploadWastePhotos([file]);
      if (urls[0]) {
        setUploadedScalePhotos((prev) => ({
          forJobId: job.id,
          urls: {
            ...(prev.forJobId === job.id ? prev.urls : {}),
            [category]: urls[0],
          },
        }));
      }
    } catch (err) {
      setScaleUploadError(resolveApiError(err, tErrors, tFields, t("scalePhotoUploadFailed")));
    } finally {
      setUploadingCategory(null);
    }
  }

  function handleSubmitWeights() {
    if (!handoverVerified) {
      setStatusError(t("handover.requiredBeforeSubmit"));
      return;
    }

    const weights: Record<string, number> = {};
    const verifiedScalePhotos: Record<string, string> = {};
    for (const item of job.items) {
      const raw = normalizeDigits(exactWeights[itemKey(item)] ?? "");
      const num = Number(raw);
      if (!raw.trim() || !Number.isFinite(num) || num <= 0) {
        setStatusError(t("enterValidWeight", { category: itemLabel(item) }));
        return;
      }
      const scalePhotoUrl = scalePhotos[itemKey(item)];
      if (!scalePhotoUrl) {
        setStatusError(t("scalePhotoRequired", { category: itemLabel(item) }));
        return;
      }
      weights[itemKey(item)] = num;
      verifiedScalePhotos[itemKey(item)] = scalePhotoUrl;
    }
    setStatusError(null);
    setSubmittingWeights(true);
    getTrackingSocket().emit(PICKUP_SUBMIT_WEIGHTS_EVENT, {
      pickupRequestId: job.id,
      weights,
      scalePhotos: verifiedScalePhotos,
      grades,
    });
  }

  const nextStatus = nextStatusInSequence(status);
  const resolvePhotoUrl = (url: string) =>
    url.startsWith("http") ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`;
  const conditionNote =
    job.aiConditionReport?.aiSummary || job.aiConditionReport?.visualCondition || null;

  const photosAndNotes = (job.photoUrls.length > 0 || conditionNote || job.wasteDescription) && (
    <div className="flex flex-col gap-3">
      {job.photoUrls.length > 0 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-hide empty:hidden">
          {job.photoUrls.map((url, i) => (
            <PhotoThumb
              key={i}
              src={resolvePhotoUrl(url)}
              alt={t("aiReport.wasteItemAlt")}
              onOpen={() => setSelectedImageUrl(resolvePhotoUrl(url))}
            />
          ))}
        </div>
      )}
      {conditionNote && (
        <p className="text-body-sm leading-relaxed text-neutral-700">
          <span className="mr-1.5 text-caption font-semibold uppercase tracking-wide text-neutral-500">{t("aiReport.conditionLabel")}</span>
          <span>{conditionNote}</span>
        </p>
      )}
      {job.wasteDescription && (
        <div className="text-body-sm leading-relaxed text-neutral-700">
          <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500">{t("aiReport.descriptionNotes")}</p>
          <p className="mt-0.5">{job.wasteDescription}</p>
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
        type="button"
        aria-label={t("stopModal.cancel")}
        className="absolute right-6 top-6 flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
        onClick={() => setSelectedImageUrl(null)}
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
      <Image
        src={selectedImageUrl}
        alt={t("aiReport.fullPreviewAlt")}
        width={1200}
        height={1200}
        unoptimized
        className="h-auto max-h-[85vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
        onClick={(e: React.MouseEvent<HTMLImageElement>) => e.stopPropagation()}
      />
    </div>
  );

  const customerName = job.requester?.fullName ?? t("requesterFallback");
  const addressTitle = formatAddressParts(job.pickupFormattedAddress, job.serviceArea).title;

  if (!isHero && status !== "COMPLETED") {
    return (
      <>
        <div className="flex flex-col gap-3 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((v) => !v)}
              className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-3 text-left"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 font-data text-body-sm font-bold text-neutral-700">
                  {routeBadge ? intFmt.format(routeBadge.sequence) : "-"}
                </div>

                <div className="flex min-w-0 flex-col">
                  <h3 className="truncate text-body-sm font-semibold text-neutral-900">
                    {addressTitle}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-neutral-600">
                    <span className="font-data font-semibold text-neutral-800">{orderNumber(job.id)}</span>
                    <span>·</span>
                    <span>{job.items.map((i) => itemLabel(i)).join(" · ")}</span>
                    {formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items, { locale }) && (
                      <>
                        <span>·</span>
                        <span>
                          {formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items, { locale })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 p-2 text-neutral-500">
                {isExpanded ? (
                  <ChevronUp className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-2">
              {!isDueToday && (
                <span className="rounded-full bg-warning-50 px-2.5 py-0.5 text-caption font-semibold text-warning-700">
                  {t("notDueYetBadge", { date: formatDate(job.pickupDate, locale) })}
                </span>
              )}
              {isDueToday && status === "ASSIGNED" && nextStatus && (
                <button
                  type="button"
                  onClick={handleAdvanceStatus}
                  disabled={advancing}
                  className="min-h-[40px] rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:bg-neutral-200 disabled:text-neutral-500"
                >
                  {advancing ? t("startBusy") : t("start")}
                </button>
              )}
            </div>
          </div>

          {isExpanded && (
            <div className="flex flex-col gap-3 border-t border-neutral-200 pt-3">
              {job.placedByCallCenter && (
                <p role="note" className="rounded-xl border border-info-500/30 bg-info-50 px-4 py-3 text-body-sm text-neutral-900">
                  <span className="font-semibold">{t("phoneOrder.title")}</span> {t("phoneOrder.body")}
                </p>
              )}
              {job.requester && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      src={resolveAvatarUrl(job.requester.avatarUrl ?? null)}
                      name={customerName}
                      size="md"
                    />
                    <div className="flex flex-col">
                      <span className="text-body-sm font-semibold text-neutral-900">{customerName}</span>
                      {job.requester.phone ? (
                        <span className="font-data text-caption text-neutral-600">{job.requester.phone}</span>
                      ) : (
                        <span className="text-caption text-neutral-500">{t("noPhoneProvided")}</span>
                      )}
                    </div>
                  </div>
                  {job.requester.phone && (
                    <a
                      href={`tel:${job.requester.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-role-collector-500/30 bg-role-collector-50 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
                    >
                      <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("callButton")}</span>
                    </a>
                  )}
                </div>
              )}

              {photosAndNotes}

              <ChatWidget
                targetUserId={job.requesterId}
                targetUserName={customerName}
                isActive={status !== "CANCELLED"}
                showHeader={false}
                className="max-h-[320px] rounded-xl border border-neutral-200 bg-neutral-50"
              />

              {isDueToday && status !== "ASSIGNED" && status !== "CANCELLED" && (
                <div className="flex justify-end">
                  <Button variant="destructive" onClick={openStopModal} className="min-h-[48px] rounded-xl px-5">
                    <Ban className="h-4 w-4" aria-hidden="true" />
                    <span>{t("stopPickup")}</span>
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

  // Hero Step Indicator (1 -> 4)
  const currentStep =
    status === "ASSIGNED"
      ? 1
      : status === "EN_ROUTE" || (status === "ARRIVED" && !handoverVerified)
        ? 2
        : status === "ARRIVED" && handoverVerified
          ? 3
          : 4;

  const steps = [
    { num: 1, label: t("steps.start") },
    { num: 2, label: t("steps.pin") },
    { num: 3, label: t("steps.weight") },
    { num: 4, label: t("steps.pay") },
  ];

  return (
    <>
      <div className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {/* Top Header */}
        <div className="flex flex-col gap-4 border-b border-neutral-200 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <Avatar
                src={resolveAvatarUrl(job.requester?.avatarUrl ?? null)}
                name={customerName}
                size="md"
                className="shrink-0"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-700">
                    {orderNumber(job.id)}
                  </span>
                  <span className="rounded-full border border-role-collector-500/20 bg-role-collector-50 px-3 py-1 text-caption font-semibold text-role-collector-700">
                    {PICKUP_STATUS_LABEL[status]}
                  </span>
                </div>
                <h3 className={`${portalType.sectionTitle} font-heading  truncate`}>
                  {job.requester ? customerName : t("pickupRequestFallback")}
                </h3>
                <p className="flex items-center gap-1 text-body-sm text-neutral-600">
                  <MapPin className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                  <span className="truncate">{addressTitle}</span>
                </p>
              </div>
            </div>

            {job.requester?.phone && (
              <a
                href={`tel:${job.requester.phone}`}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-role-collector-500/30 bg-role-collector-50 px-4 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-700 hover:text-white"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("callButton")}</span>
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 border-y border-neutral-100 py-4 text-body-sm sm:grid-cols-3">
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("materialsLabel")}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {job.items.map((i) => (
                  <span
                    key={i.id ?? i.category}
                    className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-neutral-900"
                  >
                    <MaterialCategorySticker category={i.category} className="h-5 w-6" />
                    <span>{itemLabel(i)}</span>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("amount")}</p>
              <p className="mt-1 font-semibold tabular-nums text-neutral-900">
                {formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items, { locale }) || "-"}
              </p>
            </div>
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("window")}</p>
              <p className="mt-1 font-semibold text-neutral-900">
                {describeWhen(job.pickupDate, (k) => tSell(k), locale)}
              </p>
            </div>
          </div>

          {/* 4-Step Progress Bar */}
          <ol aria-label={t("stepsAriaLabel")} className="grid grid-cols-4 gap-1.5 rounded-full bg-neutral-100 p-1">
            {steps.map((s) => {
              const done = s.num < currentStep;
              const active = s.num === currentStep;
              return (
                <li
                  key={s.num}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "flex min-h-[40px] items-center justify-center gap-2 rounded-full px-2 text-center",
                    done ? "text-[#147D64]" : active ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-500",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                      done ? "bg-[#147D64] text-white" : active ? "bg-white/25 text-white" : "bg-white text-neutral-500",
                    )}
                  >
                    {done ? <Check className="h-3 w-3" aria-hidden="true" /> : intFmt.format(s.num)}
                  </span>
                  <span className="truncate text-caption font-semibold leading-tight">{s.label}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {photosAndNotes && <div className="px-5 pt-4">{photosAndNotes}</div>}
        {statusError && (
          <div className="px-5 pt-4">
            <ErrorBanner>{statusError}</ErrorBanner>
          </div>
        )}
        {geoError && (
          <div className="px-5 pt-4">
            <ErrorBanner>{geoError}</ErrorBanner>
          </div>
        )}

        {/* Step Body */}
        <div className="flex flex-col">
          {status === "ASSIGNED" && (
            <div className="flex flex-col items-center justify-center gap-4 bg-neutral-50/70 px-5 py-8 text-center">
              <div>
                <h4 className={`${portalType.sectionTitle} font-heading`}>
                  {t("readyToCollectTitle")}
                </h4>
                <p className="mt-1 text-body-sm text-neutral-600">{t("readyToCollectDescription")}</p>
              </div>
              <button
                type="button"
                disabled={advancing}
                onClick={handleAdvanceStatus}
                className="min-h-[56px] w-full rounded-xl bg-role-collector-700 px-8 text-body font-semibold text-white shadow-sm transition-colors hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-500 sm:w-auto"
              >
                {advancing ? t("startingEllipsis") : t("startDriving")}
              </button>
            </div>
          )}

          {status === "EN_ROUTE" && (
            <div className="flex flex-col gap-4 p-5">
              {routeInfo && (
                <div className="flex items-center gap-3 rounded-xl border border-role-collector-500/20 bg-role-collector-50 px-4 py-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-role-collector-700 border border-role-collector-500/20">
                    <Navigation className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-body font-bold text-neutral-900">{routeInfo.duration}</p>
                    <p className="text-caption font-medium text-neutral-600">
                      {t("away", { distance: routeInfo.distance })}
                    </p>
                  </div>
                </div>
              )}

              {/* Primary Arrived CTA always above the map on mobile */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  disabled={advancing}
                  onClick={handleAdvanceStatus}
                  className="min-h-[56px] w-full rounded-xl bg-role-collector-700 px-8 text-body font-semibold text-white shadow-sm transition-colors hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-500 sm:w-auto"
                >
                  {advancing ? t("updatingEllipsis") : t("arrived")}
                </button>

                {job.latitude != null && job.longitude != null && (
                  <button
                    type="button"
                    onClick={() => setShowEnRouteMap((v) => !v)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 md:hidden"
                  >
                    <MapPin className="h-4 w-4 text-role-collector-700" aria-hidden="true" />
                    <span>{showEnRouteMap ? t("hideMap") : t("showMap")}</span>
                  </button>
                )}
              </div>

              {job.latitude != null && job.longitude != null && (
                <div
                  className={cn(
                    "relative h-[280px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 md:block md:h-[320px]",
                    showEnRouteMap ? "block" : "hidden",
                  )}
                >
                  <MapView
                    center={myLocation ?? { lat: job.latitude, lng: job.longitude }}
                    marker={myLocation ? { ...myLocation, label: t("youMarkerLabel") } : undefined}
                    routeOrigin={myLocation ?? undefined}
                    routeDestination={{ lat: job.latitude, lng: job.longitude }}
                    onRouteCalculated={setRouteInfo}
                    className="h-full w-full border-0"
                  />
                </div>
              )}
            </div>
          )}

          {status === "ARRIVED" && (
            <div className="bg-neutral-50/70 p-5">
              <div className="mx-auto w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                {rejectionCount > 0 && (
                  <div
                    role="status"
                    className={cn(
                      "mb-5 flex items-start gap-3 rounded-xl border p-4 text-left",
                      rejectionCount >= 2
                        ? "border-error-500 bg-error-50 text-neutral-900"
                        : "border-warning-500 bg-warning-50 text-neutral-900",
                    )}
                  >
                    <AlertTriangle
                      className={cn(
                        "mt-1 h-5 w-5 shrink-0",
                        rejectionCount >= 2 ? "text-error-700" : "text-warning-700",
                      )}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="text-body-sm font-bold">
                        {weightsLocked
                          ? t("weightsLockedTitle")
                          : rejectionCount >= 2
                            ? t("weightsEscalatedTitle")
                            : t("weightsRejectedTitle", { count: rejectionCount })}
                      </p>
                      <p className="text-body-sm font-medium text-neutral-800">
                        {rejectionReason
                          ? t("weightsRejectedReason", { reason: rejectionReason })
                          : t("weightsRejectedNoReason")}
                      </p>
                      <p className="text-caption text-neutral-700">
                        {weightsLocked
                          ? t("weightsLockedHint")
                          : rejectionCount >= 2
                            ? t("weightsEscalatedHint")
                            : t("weightsRejectedHint")}
                      </p>
                    </div>
                  </div>
                )}

                {!handoverVerified ? (
                  <form onSubmit={(event) => void handleVerifyHandover(event)} className="flex flex-col gap-5">
                    <div className="flex flex-col items-center text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                        <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <h4 className={`${portalType.sectionTitle} font-heading`}>
                        {t("handover.title")}
                      </h4>
                      <p className="mt-1 max-w-md text-body-sm text-neutral-600">
                        {t("handover.subtitle")}
                      </p>
                    </div>

                    {handoverError && <ErrorBanner>{handoverError}</ErrorBanner>}

                    <div className="mx-auto w-full max-w-xs">
                      <Input
                        label={t("handover.codeLabel")}
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={4}
                        placeholder="0000"
                        comfortable
                        value={handoverCodeInput}
                        onChange={(event) =>
                          setHandoverCodeInput(
                            normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4),
                          )
                        }
                        disabled={verifyingHandover}
                        className="text-center font-data text-2xl font-bold tracking-[0.35em]"
                        required
                      />
                    </div>

                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                      <button
                        type="button"
                        disabled={verifyingHandover}
                        onClick={() =>
                          getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, {
                            pickupRequestId: job.id,
                            status: "EN_ROUTE",
                          })
                        }
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                      >
                        {t("backToEnRoute")}
                      </button>
                      <button
                        type="submit"
                        disabled={verifyingHandover || !isValidPin(handoverCodeInput)}
                        className="min-h-[56px] rounded-xl bg-role-collector-700 px-8 text-body font-semibold text-white transition-colors hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                      >
                        {verifyingHandover ? t("handover.verifying") : t("handover.verifyButton")}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-success-500/30 bg-success-50 px-4 py-3 text-body-sm font-semibold text-success-700">
                      <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{t("handover.verifiedBadge")}</span>
                    </div>

                    <div className="flex flex-col items-center text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                        <Scale className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <h4 className={`${portalType.sectionTitle} font-heading`}>
                        {t("recordWeightTitle")}
                      </h4>
                      <p className="mt-1 text-body-sm text-neutral-600">{t("recordWeightSubtitle")}</p>
                    </div>

                    {scaleUploadError && <ErrorBanner>{scaleUploadError}</ErrorBanner>}

                    <div className="flex flex-col gap-3">
                      {job.items.map((item) => {
                        const quantityLabel = formatItemAmount(item, locale === "bn") ?? t("pending");
                        const agreedRate = job.bidAmountsPerKg?.[itemKey(item)];
                        const scalePhotoUrl = scalePhotos[itemKey(item)];
                        const isUploadingThis = uploadingCategory === itemKey(item);
                        const fileInputId = `scale-photo-${job.id}-${itemKey(item)}`;

                        return (
                          <div
                            key={itemKey(item)}
                            className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-center gap-3">
                                <MaterialCategorySticker category={item.category} className="h-10 w-12 shrink-0" />
                                <div>
                                  <p className="text-body font-bold text-neutral-900">
                                    {itemLabel(item)}
                                  </p>
                                  <p className="mt-0.5 text-caption font-medium text-neutral-600">
                                    {quantityLabel}
                                    {typeof agreedRate === "number" && agreedRate > 0
                                      ? ` · ${t("ratePerKg", { rate: nf.format(agreedRate) })}`
                                      : ""}
                                  </p>
                                </div>
                              </div>

                              <div className="w-full sm:w-48">
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="0.0"
                                  comfortable
                                  disabled={weightsLocked}
                                  className="bg-white text-right font-data text-h4 font-bold"
                                  value={exactWeights[itemKey(item)] ?? ""}
                                  onChange={(e) => {
                                    const cleaned = normalizeDigits(e.target.value)
                                      .replace(/[^0-9.]/g, "")
                                      .replace(/(\..*)\./g, "$1");
                                    setExactWeights((prev) => ({
                                      ...prev,
                                      [itemKey(item)]: cleaned,
                                    }));
                                  }}
                                  icon={<span className="font-bold text-neutral-500">kg</span>}
                                  iconPosition="right"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={L("মালের মান (গ্রেড)", "Material grade")}>
                              <span className="text-caption font-semibold text-neutral-700">{L("মান:", "Grade:")}</span>
                              {(["A", "B", "C"] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  role="radio"
                                  aria-checked={grades[itemKey(item)] === g}
                                  disabled={weightsLocked}
                                  onClick={() => setGrades((prev) => ({ ...prev, [itemKey(item)]: g }))}
                                  className={cn(
                                    "min-h-[40px] rounded-lg border px-3 text-caption font-semibold",
                                    grades[itemKey(item)] === g ? "border-role-collector-500 bg-role-collector-50 text-role-collector-700" : "border-neutral-300 bg-white text-neutral-700",
                                  )}
                                >
                                  {g === "A" ? L("A · পরিষ্কার", "A · clean") : g === "B" ? L("B · সাধারণ", "B · normal") : L("C · ময়লা/মিশ্র", "C · dirty/mixed")}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
                              <div className="flex items-center gap-3">
                                {scalePhotoUrl ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedImageUrl(resolvePhotoUrl(scalePhotoUrl))}
                                      className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-white"
                                    >
                                      <Image
                                        src={resolvePhotoUrl(scalePhotoUrl)}
                                        alt={t("scalePhotoAlt", { category: itemLabel(item) })}
                                        width={48}
                                        height={48}
                                        unoptimized
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                    <span className="text-body-sm font-semibold text-success-700">
                                      {t("scalePhotoAttached")}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-body-sm text-neutral-600">
                                    {t("scalePhotoPrompt")}
                                  </span>
                                )}
                              </div>

                              <label
                                htmlFor={fileInputId}
                                className={cn(
                                  "inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-body-sm font-semibold transition-colors",
                                  weightsLocked || (uploadingCategory !== null && !isUploadingThis)
                                    ? "pointer-events-none border-neutral-200 bg-neutral-100 text-neutral-400"
                                    : "border-role-collector-500/40 bg-white text-role-collector-700 hover:bg-role-collector-50",
                                )}
                              >
                                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {isUploadingThis
                                    ? t("uploadingScalePhoto")
                                    : scalePhotoUrl
                                      ? t("retakeScalePhoto")
                                      : t("takeScalePhoto")}
                                </span>
                              </label>
                              <input
                                id={fileInputId}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                disabled={weightsLocked || uploadingCategory !== null}
                                className="sr-only"
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = "";
                                  void handleScalePhotoUpload(itemKey(item), file);
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {liveTotalPayable > 0 && (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-role-collector-500/20 bg-role-collector-50 px-4 py-3">
                        <span className="text-body-sm font-semibold text-neutral-800">
                          {t("estimatedTotalPayableLabel")}
                        </span>
                        <span className="font-data text-data-xl font-bold tabular-nums text-role-collector-700">
                          {t("currencyAmount", { amount: nf.format(liveTotalPayable) })}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          getTrackingSocket().emit(PICKUP_STATUS_UPDATE_EVENT, {
                            pickupRequestId: job.id,
                            status: "EN_ROUTE",
                          })
                        }
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                      >
                        {t("backToEnRoute")}
                      </button>
                      <button
                        type="button"
                        disabled={submittingWeights || weightsLocked || uploadingCategory !== null}
                        onClick={handleSubmitWeights}
                        className="min-h-[56px] rounded-xl bg-role-collector-700 px-8 text-body font-semibold text-white transition-colors hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                      >
                        {submittingWeights ? t("submittingEllipsis") : t("submitWeights")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {status === "VERIFYING_WEIGHTS" && (
            <div className="mx-5 mt-4 flex items-start gap-3 rounded-2xl bg-[#F4FBF7] px-4 py-3.5">
              <span className="flex h-9 w-9 shrink-0 animate-pulse items-center justify-center rounded-full bg-white text-[#147D64]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h4 className="text-body-sm font-semibold text-neutral-900">{t("waitingConfirmationTitle")}</h4>
                <p className="mt-0.5 text-caption leading-snug text-neutral-600">{t("waitingConfirmationDescription")}</p>
              </div>
            </div>
          )}

          {status === "COMPLETED" && completedUnpaidAmount !== null && completedUnpaidAmount > 0 && (
            <div className="flex flex-col items-center justify-center gap-4 border-t border-success-500/20 bg-success-50 px-5 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-success-500/30 bg-white text-success-700">
                <CreditCard className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h4 className={`${portalType.sectionTitle} font-heading`}>
                  {t("completedPayTitle")}
                </h4>
                <p className="mt-1 max-w-md text-body-sm text-neutral-700">
                  {t("completedPayDescription", { amount: nf.format(completedUnpaidAmount) })}
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(true)}
                  className="min-h-[56px] rounded-xl bg-role-collector-700 px-8 text-body font-semibold text-white transition-colors hover:bg-role-collector-900"
                >
                  {t("completedPayButton")}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoved(job.id)}
                  className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-6 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  {t("completedPayLaterButton")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Direct Household Chat */}
        <ChatWidget
          targetUserId={job.requesterId}
          targetUserName={customerName}
          isActive={status !== "COMPLETED" && status !== "CANCELLED"}
          showHeader={false}
          className="mt-4 rounded-none border-x-0 border-b-0 border-t border-neutral-100 bg-white"
        />

        {status !== "ASSIGNED" && status !== "COMPLETED" && status !== "CANCELLED" && (
          <div className="flex justify-end border-t border-neutral-100 px-5 py-3">
            <button
              type="button"
              onClick={openStopModal}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-body-sm font-semibold text-error-700 transition-colors hover:bg-error-50"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              <span>{t("stopPickup")}</span>
            </button>
          </div>
        )}
      </div>
      {stopModal}
      {photoLightbox}
      {showPaymentModal && completedUnpaidAmount !== null && completedUnpaidAmount > 0 && (
        <MakePaymentModal
          pickupId={job.id}
          amount={completedUnpaidAmount}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={() => {
            setShowPaymentModal(false);
            onRemoved(job.id);
          }}
        />
      )}
    </>
  );
}
