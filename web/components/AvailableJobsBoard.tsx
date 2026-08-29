"use client";

import * as React from "react";
import { ClipboardX, ShieldAlert, Sparkles } from "lucide-react";
import { AvailableJobListItem } from "@/components/AvailableJobListItem";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Input } from "@/components/Input";

import { AuthApiError } from "@/lib/api/auth";
import { submitOffer } from "@/lib/api/offers";
import {
  listOpenPickups,
  formatEstimatedWeightRange,
  ignorePickupRequest,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { getTrackingSocket, PICKUP_CLAIMED_EVENT, type PickupClaimedPayload } from "@/lib/socket";
import { useTranslations } from "next-intl";

const bidErrorCodes = ["COLLECTOR_NOT_VERIFIED", "CITY_CORPORATION_REQUIRED", "PICKUP_NOT_OPEN", "OFFER_ALREADY_EXISTS", "NOT_FOUND", "VALIDATION_ERROR"] as const;

function resolveBidErrorMessage(err: unknown, t: ReturnType<typeof useTranslations>): string {
  if (err instanceof AuthApiError) {
    if ((bidErrorCodes as readonly string[]).includes(err.code)) {
      return t(`bidErrors.${err.code}` as "bidErrors.COLLECTOR_NOT_VERIFIED");
    }
    return t("bidErrors.UNKNOWN");
  }
  return t("bidErrors.UNKNOWN");
}

type LoadState = "loading" | "ready" | "error" | "unverified";

export function AvailableJobsBoard() {
  const t = useTranslations("availableJobsBoard");
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [jobs, setJobs] = React.useState<PickupRequestSummary[]>([]);

  const [expandedJobId, setExpandedJobId] = React.useState<string | null>(null);
  const [bidAmountsByJob, setBidAmountsByJob] = React.useState<Record<string, Record<string, string>>>({});
  const [submittingJobId, setSubmittingJobId] = React.useState<string | null>(null);
  const [bidErrors, setBidErrors] = React.useState<Record<string, string>>({});
  const [submittedJobIds, setSubmittedJobIds] = React.useState<Set<string>>(new Set());

  const fetchJobs = React.useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    return listOpenPickups()
      .then(({ pickups }) => {
        setJobs(pickups);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof AuthApiError && err.code === "COLLECTOR_NOT_VERIFIED") {
          setLoadState("unverified");
          return;
        }
        setLoadError(
          err instanceof AuthApiError
            ? t("loadErrors.authApi")
            : t("loadErrors.generic"),
        );
        setLoadState("error");
      });
  }, []);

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
    // The household only enters one total weight estimate now, not a per-category
    // breakdown — split it evenly across categories still awaiting an exact weigh-in.
    const perItemEstimateKg = itemsWithoutExactWeight > 0 ? (job.estimatedMaxKg ?? 0) / itemsWithoutExactWeight : 0;

    for (const item of job.items) {
      const raw = bids[item.category] ?? "";
      const num = Number(raw);
      if (!raw.trim() || !Number.isFinite(num) || num <= 0 || !Number.isInteger(num)) {
        setBidErrors((prev) => ({ ...prev, [pickupId]: t("validBidError", { category: item.category }) }));
        return;
      }
      bidAmountsPerKg[item.category] = num;
      totalEstimatedBid += num * (typeof item.exactWeightKg === "number" ? item.exactWeightKg : perItemEstimateKg);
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
      setBidErrors((prev) => ({ ...prev, [pickupId]: resolveBidErrorMessage(err, t) }));
      if (err instanceof AuthApiError && err.code === "OFFER_ALREADY_EXISTS") {
        setSubmittedJobIds((prev) => new Set(prev).add(pickupId));
      }
      if (err instanceof AuthApiError && (err.code === "PICKUP_NOT_OPEN" || err.code === "NOT_FOUND")) {
        void fetchJobs();
      }
    }
  }

  return (
    <div className="w-full">
      {loadState === "loading" && (
        <Card className="border border-[#E2E8F0] shadow-sm mt-4 text-center p-6">
          <p className="text-[12px] font-bold text-neutral-500">{t("loading")}</p>
        </Card>
      )}

      {loadState === "error" && <ErrorBanner className="mt-4">{loadError}</ErrorBanner>}

      {loadState === "unverified" && (
        <Card className="mt-4 flex flex-col items-center gap-3 py-10 text-center shadow-sm border border-[#E2E8F0] rounded-md">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-warning-50 border border-warning-100 text-warning-600">
            <Icon icon={ShieldAlert} size="lg" aria-hidden />
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#0F172A]">{t("verificationPending.title")}</p>
            <p className="mt-1 text-[12px] font-medium text-neutral-500 max-w-sm mx-auto">
              {t("verificationPending.description")}
            </p>
          </div>
          <Button variant="secondary" onClick={() => void fetchJobs()} className="mt-2 px-8">
            {t("verificationPending.checkAgain")}
          </Button>
        </Card>
      )}

      {loadState === "ready" && jobs.length === 0 && (
        <Card className="mt-4 flex flex-col items-center gap-3 py-10 text-center shadow-sm border border-[#E2E8F0] rounded-md">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-role-collector-50 border border-role-collector-500/20 text-role-collector-700">
            <Icon icon={ClipboardX} size="lg" aria-hidden />
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#0F172A]">{t("empty.title")}</p>
            <p className="mt-1 text-[12px] font-medium text-neutral-500 max-w-sm mx-auto">
              {t("empty.description")}
            </p>
          </div>
        </Card>
      )}

      {loadState === "ready" && jobs.length > 0 && (
        <div className="mt-4 flex flex-col gap-4">
          {jobs.map((job) => {
            const alreadySubmitted = job.hasSubmittedOffer || submittedJobIds.has(job.id);
            const isExpanded = expandedJobId === job.id;
            const isSubmitting = submittingJobId === job.id;

            return (
              <div key={job.id} className="flex flex-col gap-3">
                <AvailableJobListItem
                  pickup={{
                    id: job.id,
                    pickupFormattedAddress: job.pickupFormattedAddress,
                    pickupDate: job.pickupDate,
                    items: job.items.map((item) => ({
                      id: item.id,
                      category: item.category,
                      quantityLabel: typeof item.exactWeightKg === "number" ? `${item.exactWeightKg} kg` : (item.quantity && item.quantityUnit ? `${item.quantity} ${item.quantityUnit}` : t("toBeWeighedAtPickup")),
                    })),
                    photoUrls: job.photoUrls,
                    wasteDescription: job.wasteDescription,
                    requester: job.requester,
                  }}
                  isRequestedDirectly={job.isExclusiveToPreferred}
                  estimatedWeightRangeLabel={formatEstimatedWeightRange(job.estimatedMinKg, job.estimatedMaxKg, job.items) ?? t("notSpecified")}
                  onSelect={(id) => setExpandedJobId(isExpanded ? null : id)}
                  onIgnore={handleIgnoreJob}
                />

                {isExpanded && (
                  <Card className="border border-[#E2E8F0] shadow-sm flex flex-col gap-4 rounded-md p-4 bg-white mt-[-4px]">
                    {alreadySubmitted ? (
                      <p className="text-[12px] font-medium text-neutral-600">
                        {t("alreadySubmitted")}
                      </p>
                    ) : (
                      <>
                        {job.aiConditionReports && job.aiConditionReports.length > 0 && (
                          <div className="bg-role-collector-50 border border-role-collector-500/20 rounded-md p-4 mb-3 shadow-sm">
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

                        <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3 mb-1">
                          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
                            <Icon icon={ShieldAlert} size="sm" />
                          </div>
                          <div>
                            <h2 className="text-[13px] font-bold text-[#0F172A] leading-tight">{t("placeBid.title")}</h2>
                            <p className="text-[11px] font-medium text-neutral-500">{t("placeBid.subtitle")}</p>
                          </div>
                        </div>

                        {bidErrors[job.id] && <ErrorBanner className="mb-4">{bidErrors[job.id]}</ErrorBanner>}

                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-md flex flex-col gap-4">
                          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            {job.items.map((item) => (
                              <Input
                                key={item.category}
                                label={t("placeBid.bidLabel", { category: item.category })}
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step="1"
                                placeholder={t("placeBid.bidPlaceholder")}
                                className="bg-white"
                                value={bidAmountsByJob[job.id]?.[item.category] ?? ""}
                                onChange={(event) =>
                                  setBidAmountsByJob((prev) => ({
                                    ...prev,
                                    [job.id]: {
                                      ...(prev[job.id] || {}),
                                      [item.category]: event.target.value,
                                    },
                                  }))
                                }
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-end gap-3">
                          <Button variant="ghost" size="sm" onClick={() => setExpandedJobId(null)}>
                            {t("placeBid.cancel")}
                          </Button>
                          <Button
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => void handleSubmitBid(job.id)}
                          >
                            {isSubmitting ? t("placeBid.submitting") : t("placeBid.submitBid")}
                          </Button>
                        </div>
                      </>
                    )}
                  </Card>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
