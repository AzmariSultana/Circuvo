"use client";

import { formatItemAmount } from "@/lib/estimate";
import { itemKey, useItemLabel, useMaterials } from "@/lib/materials";

import * as React from "react";
import Link from "next/link";
import { ClipboardX, Minus, Plus, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AvailableJobListItem } from "@/components/AvailableJobListItem";
import { ErrorBanner } from "@/components/ErrorBanner";
import { AuthApiError } from "@/lib/api/auth";
import { submitOffer } from "@/lib/api/offers";
import {
  formatEstimatedWeightRange,
  getMarketPrices,
  ignorePickupRequest,
  listOpenPickups,
  type MarketPrice,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { normalizeDigits } from "@/lib/phoneNumber";
import { getTrackingSocket, PICKUP_CLAIMED_EVENT, type PickupClaimedPayload } from "@/lib/socket";
import { cn } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";

type LoadState = "loading" | "ready" | "error" | "unverified";

function buildRatePresets(guide: MarketPrice): number[] {
  const min = Math.max(1, Math.round(guide.pricePerKgMin));
  const mid = Math.max(1, Math.round((guide.pricePerKgMin + guide.pricePerKgMax) / 2));
  const max = Math.max(1, Math.round(guide.pricePerKgMax));
  return Array.from(new Set([min, mid, max])).sort((a, b) => a - b);
}

export function AvailableJobsBoard() {
  const t = useTranslations("availableJobsBoard");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD", {
    maximumFractionDigits: 0,
  });

  const categoryLabel = React.useCallback(
    (category: string) => (isWasteCategory(category) ? tWaste(`${category}.label`) : category),
    [tWaste],
  );
  const itemLabel = useItemLabel(categoryLabel);
  const materials = useMaterials();

  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<PickupRequestSummary[]>([]);
  const [marketPrices, setMarketPrices] = React.useState<Record<string, MarketPrice>>({});

  const [expandedJobId, setExpandedJobId] = React.useState<string | null>(null);
  const [bidAmountsByJob, setBidAmountsByJob] = React.useState<Record<string, Record<string, string>>>({});
  const [submittingJobId, setSubmittingJobId] = React.useState<string | null>(null);
  const [bidErrors, setBidErrors] = React.useState<Record<string, { message: string; code?: string }>>({});
  const [submittedJobIds, setSubmittedJobIds] = React.useState<Set<string>>(new Set());

  const fetchJobs = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    return Promise.all([
      listOpenPickups(),
      getMarketPrices().catch(() => ({ prices: [] as MarketPrice[] })),
    ])
      .then(([{ pickups }, { prices }]) => {
        setJobs(pickups);
        const priceMap: Record<string, MarketPrice> = {};
        for (const p of prices) {
          priceMap[p.category] = p;
        }
        setMarketPrices(priceMap);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof AuthApiError && err.code === "COLLECTOR_NOT_VERIFIED") {
          setLoadState("unverified");
          return;
        }
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadErrors.generic")));
        setLoadState("error");
      });
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  React.useEffect(() => {
    const socket = getTrackingSocket();
    function handlePickupClaimed(payload: PickupClaimedPayload) {
      setJobs((prev) => prev.filter((j) => j.id !== payload.pickupRequestId));
      setExpandedJobId((prev) => (prev === payload.pickupRequestId ? null : prev));
    }
    socket.on(PICKUP_CLAIMED_EVENT, handlePickupClaimed);
    return () => {
      socket.off(PICKUP_CLAIMED_EVENT, handlePickupClaimed);
    };
  }, []);

  function setBidForItem(pickupId: string, category: string, value: string) {
    setBidAmountsByJob((prev) => ({
      ...prev,
      [pickupId]: {
        ...(prev[pickupId] || {}),
        [category]: value,
      },
    }));
  }

  function stepBidForItem(pickupId: string, category: string, delta: number, guide?: MarketPrice) {
    const currentRaw = normalizeDigits(bidAmountsByJob[pickupId]?.[category] ?? "");
    const current = Number(currentRaw);
    if (!currentRaw.trim() || !Number.isFinite(current) || current <= 0) {
      const starter = guide
        ? Math.max(1, Math.round((guide.pricePerKgMin + guide.pricePerKgMax) / 2))
        : 10;
      setBidForItem(pickupId, category, String(starter));
      return;
    }
    const next = Math.max(1, Math.round(current) + delta);
    setBidForItem(pickupId, category, String(next));
  }

  async function handleIgnoreJob(pickupId: string) {
    setJobs((prev) => prev.filter((j) => j.id !== pickupId));
    if (expandedJobId === pickupId) setExpandedJobId(null);
    try {
      await ignorePickupRequest(pickupId);
    } catch (err) {
      console.error("Failed to ignore pickup:", err);
    }
  }

  async function handleSubmitBid(pickupId: string) {
    const job = jobs.find((j) => j.id === pickupId);
    if (!job) return;

    const bids = bidAmountsByJob[pickupId] || {};
    const bidAmountsPerKg: Record<string, number> = {};
    let totalEstimatedBid = 0;
    const itemsWithoutExactWeight = job.items.filter((item) => typeof item.exactWeightKg !== "number").length;
    const perItemEstimateKg =
      itemsWithoutExactWeight > 0 ? (job.estimatedMaxKg ?? 0) / itemsWithoutExactWeight : 0;

    for (const item of job.items) {
      const raw = normalizeDigits(bids[itemKey(item)] ?? "");
      const num = Number(raw);
      if (!raw.trim() || !Number.isFinite(num) || num <= 0 || !Number.isInteger(num)) {
        setBidErrors((prev) => ({
          ...prev,
          [pickupId]: {
            message: t("validBidError", { category: itemLabel(item) }),
          },
        }));
        return;
      }
      bidAmountsPerKg[itemKey(item)] = num;
      totalEstimatedBid +=
        num * (typeof item.exactWeightKg === "number" ? item.exactWeightKg : perItemEstimateKg);
    }

    setBidErrors((prev) => {
      const next = { ...prev };
      delete next[pickupId];
      return next;
    });
    setSubmittingJobId(pickupId);

    try {
      await submitOffer({
        pickupRequestId: pickupId,
        bidAmount: totalEstimatedBid,
        bidAmountsPerKg,
      });
      setSubmittingJobId(null);
      setSubmittedJobIds((prev) => new Set(prev).add(pickupId));
      setExpandedJobId(null);
    } catch (err) {
      setSubmittingJobId(null);
      const code = err instanceof AuthApiError ? err.code : undefined;
      setBidErrors((prev) => ({
        ...prev,
        [pickupId]: {
          message: resolveApiError(err, tErrors, tFields, t("bidErrors.UNKNOWN")),
          code,
        },
      }));
      if (err instanceof AuthApiError && err.code === "OFFER_ALREADY_EXISTS") {
        setSubmittedJobIds((prev) => new Set(prev).add(pickupId));
        setExpandedJobId(null);
      }
      if (
        err instanceof AuthApiError &&
        (err.code === "PICKUP_NOT_OPEN" || err.code === "NOT_FOUND")
      ) {
        void fetchJobs();
      }
    }
  }

  return (
    <div className="w-full">
      {loadState === "loading" && (
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-4 animate-pulse">
          {[0, 1].map((i) => (
            <div key={i} className="h-[220px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" />
          ))}
        </div>
      )}

      {loadState === "error" && (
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
      )}

      {loadState === "unverified" && (
        <section className="flex flex-col items-center gap-4 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-warning-500/30 bg-warning-50 text-warning-700">
            <ShieldAlert className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="max-w-md">
            <h2 className="font-heading text-h3 font-semibold text-neutral-900">
              {t("verificationPending.title")}
            </h2>
            <p className="mt-1 text-body-sm text-neutral-600">
              {t("verificationPending.description")}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/collector/profile"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-role-collector-700 px-5 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
            >
              {t("verificationPending.goToProfile")}
            </Link>
            <button
              type="button"
              onClick={() => void fetchJobs()}
              className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
            >
              {t("verificationPending.checkAgain")}
            </button>
          </div>
        </section>
      )}

      {loadState === "ready" && jobs.length === 0 && (
        <section className="flex flex-col items-center gap-4 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
            <ClipboardX className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="max-w-md">
            <h2 className="font-heading text-h3 font-semibold text-neutral-900">
              {t("empty.title")}
            </h2>
            <p className="mt-1 text-body-sm text-neutral-600">{t("empty.description")}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchJobs()}
            className="min-h-[48px] rounded-xl border border-role-collector-700 px-5 text-body-sm font-semibold text-role-collector-700 transition-colors hover:bg-role-collector-50"
          >
            {t("empty.refresh")}
          </button>
        </section>
      )}

      {loadState === "ready" && jobs.length > 0 && (
        <div className="flex flex-col gap-4">
          {jobs.map((job) => {
            const alreadySubmitted = job.hasSubmittedOffer || submittedJobIds.has(job.id);
            const isExpanded = expandedJobId === job.id && !alreadySubmitted;
            const isSubmitting = submittingJobId === job.id;
            const jobBids = bidAmountsByJob[job.id] || {};
            const bidErr = bidErrors[job.id];

            const itemsWithoutExact = job.items.filter(
              (it) => typeof it.exactWeightKg !== "number",
            ).length;
            const perItemMinKg =
              itemsWithoutExact > 0 ? (job.estimatedMinKg ?? 0) / itemsWithoutExact : 0;
            const perItemMaxKg =
              itemsWithoutExact > 0 ? (job.estimatedMaxKg ?? 0) / itemsWithoutExact : 0;
            let allValid = job.items.length > 0;
            let estMin = 0;
            let estMax = 0;
            for (const item of job.items) {
              const num = Number(normalizeDigits(jobBids[itemKey(item)] ?? ""));
              if (!Number.isFinite(num) || num <= 0 || !Number.isInteger(num)) {
                allValid = false;
                break;
              }
              if (typeof item.exactWeightKg === "number") {
                estMin += num * item.exactWeightKg;
                estMax += num * item.exactWeightKg;
              } else {
                estMin += num * perItemMinKg;
                estMax += num * perItemMaxKg;
              }
            }
            const hasEstimatePreview = allValid && estMax > 0;
            const conditionText =
              job.aiConditionReport?.aiSummary || job.aiConditionReport?.visualCondition || null;

            return (
              <div key={job.id} className="flex flex-col gap-3">
                <AvailableJobListItem
                  pickup={{
                    id: job.id,
                    pickupFormattedAddress: job.pickupFormattedAddress,
                    serviceArea: job.serviceArea,
                    pickupDate: job.pickupDate,
                    distanceKm: job.distanceKm,
                    items: job.items.map((item) => ({
                      id: item.id,
                      category: item.category,
                      quantityLabel: formatItemAmount(item, locale === "bn") ?? t("toBeWeighedAtPickup"),
                    })),
                    photoUrls: job.photoUrls,
                    wasteDescription: job.wasteDescription,
                    requester: job.requester,
                  }}
                  isRequestedDirectly={job.isExclusiveToPreferred}
                  alreadySubmitted={alreadySubmitted}
                  isExpanded={isExpanded}
                  estimatedWeightRangeLabel={
                    formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items, { locale }) ??
                    t("notSpecified")
                  }
                  onSelect={(id) => setExpandedJobId(isExpanded ? null : id)}
                  onIgnore={handleIgnoreJob}
                />

                {isExpanded && (
                  <section
                    aria-label={t("placeBid.title")}
                    className="flex flex-col gap-5 rounded-2xl border border-role-collector-500/30 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <h2 className="font-heading text-h4 font-semibold text-neutral-900">
                        {t("placeBid.title")}
                      </h2>
                      <p className="mt-1 text-body-sm text-neutral-600">{t("placeBid.subtitle")}</p>
                    </div>

                    {conditionText && (
                      <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-body-sm text-neutral-700">
                        <span className="font-semibold text-neutral-900">
                          {t("placeBid.conditionNoteLabel")}{" "}
                        </span>
                        <span>{conditionText}</span>
                      </div>
                    )}

                    {bidErr && (
                      <div className="flex flex-col gap-3 rounded-xl border border-error-500/30 bg-error-50 p-4">
                        <p role="alert" className="text-body-sm font-semibold text-error-700">
                          {bidErr.message}
                        </p>
                        {bidErr.code === "CITY_CORPORATION_REQUIRED" && (
                          <Link
                            href="/collector/profile"
                            className="inline-flex min-h-[48px] self-start items-center justify-center rounded-xl bg-role-collector-700 px-4 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
                          >
                            {t("bidErrors.goToProfile")}
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col gap-4">
                      {job.items.map((item) => {
                        // Sub-materials (e.g. copper) have their own price; otherwise the family's.
                        const own = materials.find((m) => m.key === itemKey(item) && m.pricePerKgMin != null && m.pricePerKgMax != null);
                        const guide = own ? { ...marketPrices[item.category], pricePerKgMin: own.pricePerKgMin!, pricePerKgMax: own.pricePerKgMax! } : marketPrices[item.category];
                        const presets = guide ? buildRatePresets(guide) : [];
                        const currentVal = jobBids[itemKey(item)] ?? "";
                        const parsedCurrent = Number(normalizeDigits(currentVal));

                        return (
                          <div
                            key={itemKey(item)}
                            className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-body font-semibold text-neutral-900">
                                {itemLabel(item)}
                              </span>
                              {guide && (
                                <span className="text-caption font-medium text-neutral-600">
                                  {t("placeBid.marketRateHint", {
                                    min: nf.format(guide.pricePerKgMin),
                                    max: nf.format(guide.pricePerKgMax),
                                  })}
                                </span>
                              )}
                            </div>

                            {/* 1-Tap Quick Price Chips */}
                            {presets.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {presets.map((preset) => {
                                  const selected =
                                    Number.isFinite(parsedCurrent) && parsedCurrent === preset;
                                  return (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => setBidForItem(job.id, itemKey(item), String(preset))}
                                      className={cn(
                                        "min-h-[48px] rounded-xl border px-4 font-data text-body-sm font-semibold tabular-nums transition-colors",
                                        selected
                                          ? "border-role-collector-700 bg-role-collector-700 text-white"
                                          : "border-neutral-300 bg-white text-neutral-900 hover:border-role-collector-500 hover:bg-role-collector-50",
                                      )}
                                    >
                                      ৳{nf.format(preset)} / {t("placeBid.unitKg")}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* 48px Stepper + Big Rate Input */}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label={t("placeBid.decreaseRate", {
                                  category: itemLabel(item),
                                })}
                                onClick={() => stepBidForItem(job.id, itemKey(item), -1, guide)}
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-800 transition-colors hover:bg-neutral-100"
                              >
                                <Minus className="h-5 w-5" aria-hidden="true" />
                              </button>

                              <div className="relative flex-1">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  aria-label={t("placeBid.bidLabel", {
                                    category: itemLabel(item),
                                  })}
                                  placeholder={t("placeBid.bidPlaceholder")}
                                  value={currentVal}
                                  onChange={(event) => {
                                    const sanitized = normalizeDigits(event.target.value).replace(/\D/g, "");
                                    setBidForItem(job.id, itemKey(item), sanitized);
                                  }}
                                  className="min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-4 text-center font-data text-h4 font-bold tabular-nums text-neutral-900 placeholder:text-neutral-400 focus:border-role-collector-500 focus:outline-none"
                                />
                              </div>

                              <button
                                type="button"
                                aria-label={t("placeBid.increaseRate", {
                                  category: itemLabel(item),
                                })}
                                onClick={() => stepBidForItem(job.id, itemKey(item), 1, guide)}
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-800 transition-colors hover:bg-neutral-100"
                              >
                                <Plus className="h-5 w-5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {hasEstimatePreview && (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-role-collector-500/20 bg-role-collector-50 px-4 py-3 text-body-sm">
                        <span className="font-semibold text-neutral-800">
                          {t("placeBid.estimatedPayoutLabel")}
                        </span>
                        <span className="font-data text-data-lg font-bold tabular-nums text-role-collector-700">
                          {Math.round(estMin) === Math.round(estMax)
                            ? t("placeBid.estimatedPayoutExact", {
                                amount: nf.format(Math.round(estMax)),
                              })
                            : t("placeBid.estimatedPayoutRange", {
                                min: nf.format(Math.round(estMin)),
                                max: nf.format(Math.round(estMax)),
                              })}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setExpandedJobId(null)}
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
                      >
                        {t("placeBid.cancel")}
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleSubmitBid(job.id)}
                        className="min-h-[56px] rounded-xl bg-role-collector-700 px-6 text-body font-semibold text-white transition-colors hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                      >
                        {isSubmitting ? t("placeBid.submitting") : t("placeBid.submitBid")}
                      </button>
                    </div>
                  </section>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
