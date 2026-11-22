"use client";

import { formatItemAmount } from "@/lib/estimate";
import { itemKey, useMaterialName } from "@/lib/materials";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Star,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminPickupDetail,
  performAdminPickupAction,
  type AdminPickupAction,
  type AdminPickupDetail,
} from "@/lib/api/admin";
import { resolveAvatarUrl } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";
import {
  complaintStatusTone,
  formatAdminDate,
  formatAdminDateTime,
  formatAdminNumber,
  formatCurrencyBdt,
  paymentStatusTone,
  pickupStatusTone,
  resolvePhotoUrl,
} from "../../_lib/format";

const KNOWN_PICKUP_STATUSES = new Set([
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
  "COMPLETED",
  "CANCELLED",
]);
const KNOWN_CATEGORIES = new Set(["PLASTIC", "PAPER", "ORGANIC", "GLASS", "METAL", "ELECTRONIC", "MIXED", "OTHER"]);
const KNOWN_STOP_REASONS = new Set([
  "UNABLE_TO_COMPLETE",
  "CUSTOMER_UNAVAILABLE",
  "VEHICLE_PROBLEM",
  "EMERGENCY",
  "ROUTE_SCHEDULING_ISSUE",
  "OTHER",
]);
const KNOWN_VEHICLES = new Set(["BICYCLE_VAN", "MOTORCYCLE_VAN", "PICKUP_TRUCK", "TRUCK"]);
const KNOWN_OFFER_STATUSES = new Set(["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"]);
const KNOWN_PAYMENT_METHODS = new Set(["ONLINE", "COD", "NOT_SELECTED"]);
const KNOWN_PAYMENT_STATUSES = new Set(["COMPLETED", "PENDING", "FAILED", "CANCELLED"]);
const KNOWN_COMPLAINT_STATUSES = new Set(["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]);
const KNOWN_AUDIT_ACTIONS = new Set([
  "PICKUP_CANCEL",
  "PICKUP_UNASSIGN",
  "PICKUP_REOPEN",
  "COLLECTOR_APPROVE",
  "COLLECTOR_REJECT",
  "COLLECTOR_BAN",
  "COLLECTOR_UNBAN",
  "COLLECTOR_PROFILE_UPDATE_APPROVE",
  "COLLECTOR_PROFILE_UPDATE_REJECT",
  "HOUSEHOLD_BAN",
  "HOUSEHOLD_UNBAN",
  "COMPLAINT_STATUS_UPDATE",
  "PAYMENT_DISPUTE_MARK_PAID",
  "PAYMENT_DISPUTE_REOPEN",
  "WASTE_REVIEW_APPROVE",
  "WASTE_REVIEW_DISMISS",
  "HANDOVER_ACCEPT",
  "HANDOVER_REJECT",
  "DATA_SHARING_UPDATE",
]);

function offerStatusTone(status: string): "success" | "warning" | "error" | "neutral" {
  switch (status) {
    case "ACCEPTED":
      return "success";
    case "PENDING":
      return "warning";
    case "REJECTED":
      return "error";
    default:
      return "neutral";
  }
}

export interface PickupDetailPanelProps {
  pickupId: string;
  showCloseButton?: boolean;
  onClose: () => void;
  onPickupUpdated: () => void;
}

export function PickupDetailPanel({
  pickupId,
  showCloseButton = true,
  onClose,
  onPickupUpdated,
}: PickupDetailPanelProps) {
  const locale = useLocale();
  const t = useTranslations("adminPickups");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tStatus = useTranslations("pickupStatus");
  const tWaste = useTranslations("wasteCategories");
  const tStop = useTranslations("pickupStopReason");
  const tCollectors = useTranslations("adminCollectors");
  const tComplaints = useTranslations("adminComplaints");
  const tAudit = useTranslations("adminAudit");

  const [fetchState, setFetchState] = React.useState<{
    detail: AdminPickupDetail | null;
    error: string | null;
  }>({ detail: null, error: null });

  const [copiedId, setCopiedId] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<AdminPickupAction | null>(null);
  const [actionReason, setActionReason] = React.useState("");
  const [isSubmittingAction, setIsSubmittingAction] = React.useState(false);
  const [actionSuccess, setActionSuccess] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getAdminPickupDetail(pickupId)
      .then((res) => {
        if (cancelled) return;
        setFetchState({ detail: res.pickup, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFetchState({
          detail: null,
          error: resolveApiError(err, tErrors, tFields, t("errors.detailFailed")),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [pickupId, t, tErrors, tFields]);

  const detail = fetchState.detail;
  const isLoading = !detail && !fetchState.error;

  const getStatusLabel = (status: string) =>
    KNOWN_PICKUP_STATUSES.has(status) ? tStatus(status as Parameters<typeof tStatus>[0]) : status;

  const getCategoryLabel = useMaterialName();

  const getStopReasonLabel = (reason: string) =>
    KNOWN_STOP_REASONS.has(reason) ? tStop(reason as Parameters<typeof tStop>[0]) : reason;

  const getVehicleLabel = (vehicleType: string) =>
    KNOWN_VEHICLES.has(vehicleType)
      ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0])
      : vehicleType;

  const getOfferStatusLabel = (status: string) =>
    KNOWN_OFFER_STATUSES.has(status)
      ? t(`detail.offerStatuses.${status}` as Parameters<typeof t>[0])
      : status;

  const getPaymentMethodLabel = (method: string) =>
    KNOWN_PAYMENT_METHODS.has(method)
      ? t(`detail.paymentMethods.${method}` as Parameters<typeof t>[0])
      : method;

  const getPaymentStatusLabel = (status: string) =>
    KNOWN_PAYMENT_STATUSES.has(status)
      ? t(`detail.paymentStatuses.${status}` as Parameters<typeof t>[0])
      : status;

  const getComplaintStatusLabel = (status: string) =>
    KNOWN_COMPLAINT_STATUSES.has(status)
      ? tComplaints(`statuses.${status}` as Parameters<typeof tComplaints>[0])
      : status;

  const getAuditActionLabel = (action: string) =>
    KNOWN_AUDIT_ACTIONS.has(action)
      ? tAudit(`actions.${action}` as Parameters<typeof tAudit>[0])
      : tAudit("unknownAction", { action });

  const handleCopyId = () => {
    if (!detail || !navigator.clipboard) return;
    void navigator.clipboard.writeText(detail.id).then(() => {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    });
  };

  const handleConfirmAction = async () => {
    if (!detail || !pendingAction) return;
    setIsSubmittingAction(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await performAdminPickupAction(
        detail.id,
        pendingAction,
        actionReason.trim() || undefined,
      );
      if (res.pickup) {
        setFetchState({ detail: res.pickup, error: null });
      }
      const successKey =
        pendingAction === "CANCEL"
          ? "messages.cancelled"
          : pendingAction === "UNASSIGN"
            ? "messages.unassigned"
            : "messages.reopened";
      setActionSuccess(t(successKey));
      setPendingAction(null);
      setActionReason("");
      onPickupUpdated();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.actionError")));
    } finally {
      setIsSubmittingAction(false);
    }
  };

  if (isLoading) {
    return (
      <div className="px-5 py-6 text-body-sm text-neutral-500">{t("detail.loading")}</div>
    );
  }

  if (fetchState.error || !detail) {
    return (
      <div className="p-4 flex flex-col gap-3">
        <ErrorBanner>{fetchState.error ?? t("errors.detailFailed")}</ErrorBanner>
        {showCloseButton && (
          <Button variant="secondary" onClick={onClose} className="min-h-[36px] self-start rounded-full">
            {t("detail.close")}
          </Button>
        )}
      </div>
    );
  }

  const hasCompletedPayment = detail.payment?.status === "COMPLETED";
  const canCancel =
    !hasCompletedPayment && detail.status !== "COMPLETED" && detail.status !== "CANCELLED";
  const canUnassign =
    !hasCompletedPayment &&
    detail.assignedCollector !== null &&
    !["PENDING", "COMPLETED", "CANCELLED"].includes(detail.status);
  const canReopen = !hasCompletedPayment && detail.status === "CANCELLED";

  const confirmText =
    pendingAction === "CANCEL"
      ? t("actions.confirmCancel")
      : pendingAction === "UNASSIGN"
        ? t("actions.confirmUnassign")
        : t("actions.confirmReopen");

  const kg = (v: number) => t("detail.kgValue", { kg: formatAdminNumber(v, locale, 1) });
  const pill = "inline-flex min-h-[36px] items-center gap-1 rounded-full px-4 text-body-sm font-semibold transition-colors disabled:opacity-60";
  const sectionCls = "px-5 py-4";
  const h3 = "text-body-sm font-semibold text-neutral-900";
  const startAction = (a: AdminPickupAction) => {
    setActionError(null);
    setActionSuccess(null);
    setPendingAction(pendingAction === a ? null : a);
  };
  const tone = (v: string) =>
    v === "success"
      ? "bg-[#EAF7F0] text-[#147D64]"
      : v === "error"
        ? "bg-error-50 text-error-700"
        : v === "warning"
          ? "bg-warning-50 text-warning-700"
          : v === "info"
            ? "bg-info-50 text-info-700"
            : "bg-neutral-100 text-neutral-700";
  const smallPill = (v: string) => cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-caption font-semibold", tone(v));
  const dates = [
    `${t("detail.scheduledFor")}: ${formatAdminDate(detail.pickupDate, locale)}`,
    `${t("detail.createdAt")}: ${formatAdminDateTime(detail.createdAt, locale)}`,
  ];

  const personRow = (
    label: string,
    person: { id: string; fullName: string; phone?: string | null; email?: string | null; avatarUrl?: string | null; isBanned?: boolean } | null,
    tab: "households" | "collectors",
    extra?: string | null,
    tag?: string | null,
  ) => (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        {person ? (
          <Avatar src={resolveAvatarUrl(person.avatarUrl ?? null)} name={person.fullName} size="sm" accent={tab === "households" ? "user" : "collector"} className="shrink-0" />
        ) : (
          <span className="h-8 w-8 shrink-0 rounded-full bg-neutral-100" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="text-caption text-neutral-500">{label}</p>
          {person ? (
            <>
              <p className="flex flex-wrap items-center gap-2 text-body-sm font-semibold text-neutral-900">
                <span className="truncate">{person.fullName}</span>
                {person.isBanned && <span className={smallPill("error")}>{t("detail.bannedTag")}</span>}
                {tag && <span className={smallPill("info")}>{tag}</span>}
              </p>
              <p className="truncate text-caption text-neutral-500">
                {[person.phone || person.email, extra].filter(Boolean).join(" · ")}
              </p>
            </>
          ) : (
            <p className="text-body-sm text-neutral-500">{t("detail.unassignedCollector")}</p>
          )}
        </div>
      </div>
      {person && (
        <Link
          href={`/admin/people?tab=${tab}&id=${encodeURIComponent(person.id)}`}
          className="shrink-0 text-body-sm font-semibold text-[#147D64] hover:underline"
        >
          {t("detail.viewPerson")}
        </Link>
      )}
    </div>
  );

  const collectorExtra = detail.assignedCollector?.collectorProfile
    ? detail.assignedCollector.collectorProfile.vehicleNumber?.trim()
      ? `${getVehicleLabel(detail.assignedCollector.collectorProfile.vehicleType)} · ${detail.assignedCollector.collectorProfile.vehicleNumber}`
      : getVehicleLabel(detail.assignedCollector.collectorProfile.vehicleType)
    : null;

  return (
    <div className="flex flex-col divide-y divide-neutral-100">
      {/* Header */}
      <div className={cn(sectionCls, "flex flex-col gap-2")}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading text-[20px] font-bold leading-tight text-neutral-900">{orderNumber(detail.id)}</span>
              <span className={smallPill(pickupStatusTone(detail.status))}>{getStatusLabel(detail.status)}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-caption text-neutral-400">
              <span className="truncate">{detail.id}</span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={copiedId ? t("detail.copied") : t("detail.copyId")}
                title={copiedId ? t("detail.copied") : t("detail.copyId")}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100 hover:text-neutral-700"
              >
                {copiedId ? <Check className="h-3.5 w-3.5 text-[#147D64]" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("detail.close")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="text-caption text-neutral-600">{dates.join(" · ")}</p>
        {(detail.completedAt || detail.stoppedAt) && (
          <p className="text-caption">
            {detail.completedAt && (
              <span className="text-[#147D64]">{t("detail.completedAt")}: {formatAdminDateTime(detail.completedAt, locale)}</span>
            )}
            {detail.completedAt && detail.stoppedAt && <span className="text-neutral-300"> · </span>}
            {detail.stoppedAt && (
              <span className="text-error-700">{t("detail.stoppedAt")}: {formatAdminDateTime(detail.stoppedAt, locale)}</span>
            )}
          </p>
        )}
        <p className="flex items-start gap-1.5 text-body-sm text-neutral-800">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {(detail.pickupFormattedAddress ?? detail.serviceArea ?? "-").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "")}
          </span>
        </p>

        {/* Actions */}
        {actionSuccess && (
          <div role="status" className="rounded-2xl bg-[#EAF7F0] px-4 py-2.5 text-body-sm font-semibold text-[#147D64]">{actionSuccess}</div>
        )}
        {actionError && <ErrorBanner>{actionError}</ErrorBanner>}
        {hasCompletedPayment ? (
          <p className="text-caption text-neutral-500">{t("actions.lockedPaymentCompleted")}</p>
        ) : canCancel || canUnassign || canReopen ? (
          <div className="mt-1 flex flex-wrap gap-2">
            {canReopen && (
              <button type="button" onClick={() => startAction("REOPEN")} className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}>
                {t("actions.reopenPickup")}
              </button>
            )}
            {canUnassign && (
              <button type="button" onClick={() => startAction("UNASSIGN")} className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}>
                {t("actions.unassignCollector")}
              </button>
            )}
            {canCancel && (
              <button type="button" onClick={() => startAction("CANCEL")} className={cn(pill, "border border-error-500/40 bg-white text-error-700 hover:bg-error-50")}>
                {t("actions.cancelPickup")}
              </button>
            )}
          </div>
        ) : null}

        {pendingAction && (
          <div className="mt-1 flex flex-col gap-3 rounded-2xl bg-neutral-50 p-4">
            <p className="text-body-sm font-semibold text-neutral-900">{confirmText}</p>
            <Input
              label={t("actions.reasonLabel")}
              placeholder={t("actions.reasonPlaceholder")}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={() => {
                  setPendingAction(null);
                  setActionReason("");
                }}
                className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
              >
                {t("actions.cancelButton")}
              </button>
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={handleConfirmAction}
                className={cn(pill, pendingAction === "CANCEL" ? "bg-error-700 text-white hover:bg-[#7F2121]" : "bg-[#147D64] text-white hover:bg-[#0F6550]")}
              >
                {isSubmittingAction ? t("actions.working") : t("actions.confirmButton")}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Weight / cash disputes */}
      {((detail.weightRecord && detail.weightRecord.rejectionCount > 0) || detail.payment?.cashDisputedAt) && (
        <div className={cn(sectionCls, "flex flex-col gap-2 bg-warning-50")}>
          {detail.weightRecord && detail.weightRecord.rejectionCount > 0 && (
            <div className="flex items-start gap-2 text-body-sm text-warning-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">{t("detail.weightRejectionAlert", { count: detail.weightRecord.rejectionCount })}</p>
                {detail.weightRecord.lastRejectionReason && (
                  <p className="text-caption">{t("detail.lastRejectionReason", { reason: detail.weightRecord.lastRejectionReason })}</p>
                )}
              </div>
            </div>
          )}
          {detail.payment?.cashDisputedAt && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-error-700">
              <span className="font-semibold">{t("detail.cashDisputeAlert", { count: detail.payment.cashRejectionCount })}</span>
              <Link href="/admin/money?disputed=true" className="inline-flex items-center gap-1 text-body-sm font-semibold hover:underline">
                {t("detail.openMoney")}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* People */}
      <div className="flex flex-col divide-y divide-neutral-100 px-5 py-1.5">
        {personRow(
          t("detail.householdSection"),
          detail.requester,
          "households",
          null,
          // Booked by call-center staff for a household without the app.
          detail.placedByAdminId
            ? detail.placedBy
              ? t("detail.phoneOrderBy", { name: detail.placedBy.fullName })
              : t("detail.phoneOrder")
            : null,
        )}
        {personRow(t("detail.collectorSection"), detail.assignedCollector, "collectors", collectorExtra)}
      </div>

      {/* Scrap */}
      <div className={cn(sectionCls, "flex flex-col gap-2")}>
        <h3 className={h3}>{t("detail.itemsSection")}</h3>
        <ul className="divide-y divide-neutral-100">
          {detail.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 py-1.5 text-body-sm">
              <span className="text-neutral-800">
                {getCategoryLabel(itemKey(item))}
                {item.quantity != null && item.quantityUnit && item.exactWeightKg == null ? ` · ${formatItemAmount(item, locale === "bn")}` : ""}
              </span>
              <span className="tabular-nums font-semibold text-neutral-900">{item.exactWeightKg != null ? kg(item.exactWeightKg) : "-"}</span>
            </li>
          ))}
        </ul>
        {detail.weightRecord && (
          <p className="text-caption text-neutral-500">
            {t("detail.estimatedWeight", {
              min: formatAdminNumber(detail.weightRecord.estimatedMinKg, locale, 1),
              max: formatAdminNumber(detail.weightRecord.estimatedMaxKg, locale, 1),
            })}
            {detail.weightRecord.exactWeightKg != null && (
              <span className="font-semibold text-neutral-900">
                {" · "}
                {t("detail.exactTotalWeight", { kg: formatAdminNumber(detail.weightRecord.exactWeightKg, locale, 1) })}
              </span>
            )}
          </p>
        )}
        {detail.wasteDescription && (
          <p className="text-body-sm text-neutral-700 break-words">
            <span className="text-caption text-neutral-500">{t("detail.description")}: </span>
            {detail.wasteDescription}
          </p>
        )}
        {detail.photoUrls.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {detail.photoUrls.map((url, idx) => {
              const fullUrl = resolvePhotoUrl(url);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPreviewPhotoUrl(fullUrl)}
                  className="overflow-hidden rounded-xl hover:opacity-90 focus-visible:outline-none focus-visible:shadow-focus"
                >
                  <Image src={fullUrl} alt={t("detail.photoAlt", { index: idx + 1 })} width={72} height={72} unoptimized className="h-16 w-16 object-cover" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Offers and payment */}
      <div className={cn(sectionCls, "flex flex-col gap-3")}>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={h3}>{t("detail.offersSection", { count: detail.offers.length })}</h3>
            {detail.offers.length === 0 && <span className="text-caption text-neutral-500">{t("detail.noOffers")}</span>}
          </div>
          {detail.offers.length > 0 && (
            <ul className="mt-1 divide-y divide-neutral-100">
              {detail.offers.map((offer) => (
                <li key={offer.id} className="py-2">
                  <div className="flex items-center justify-between gap-2 text-body-sm">
                    <span className="truncate font-medium text-neutral-900">{offer.collector.fullName}</span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums font-semibold text-neutral-900">{formatCurrencyBdt(offer.bidAmount, locale)}</span>
                      <span className={smallPill(offerStatusTone(offer.status))}>{getOfferStatusLabel(offer.status)}</span>
                    </span>
                  </div>
                  <p className="text-caption text-neutral-500">{formatAdminDateTime(offer.createdAt, locale)}</p>
                  {offer.message && <p className="text-caption text-neutral-700 break-words">{offer.message}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={h3}>{t("detail.paymentSection")}</h3>
            {detail.payment ? (
              <Link href={`/admin/money?search=${encodeURIComponent(orderNumber(detail.id))}`} className="text-caption font-semibold text-[#147D64] hover:underline">
                {t("detail.openMoney")}
              </Link>
            ) : (
              <span className="text-caption text-neutral-500">{t("detail.noPaymentRecord")}</span>
            )}
          </div>
          {detail.payment && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span className="tabular-nums font-semibold text-neutral-900">{formatCurrencyBdt(detail.payment.amount, locale)}</span>
              <span className="flex items-center gap-2 text-caption text-neutral-500">
                {getPaymentMethodLabel(detail.payment.paymentMethod)}
                {detail.payment.transactionId && ` · ${t("detail.transactionId")}: ${detail.payment.transactionId}`}
                <span className={smallPill(paymentStatusTone(detail.payment.status))}>{getPaymentStatusLabel(detail.payment.status)}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Stop logs & complaints */}
      {(detail.stopEvents.length > 0 || detail.complaints.length > 0) && (
        <div className={cn(sectionCls, "flex flex-col gap-3")}>
          {detail.stopEvents.length > 0 && (
            <div>
              <h3 className={h3}>{t("detail.stopEventsSection")}</h3>
              <ul className="mt-1 divide-y divide-neutral-100">
                {detail.stopEvents.map((ev) => (
                  <li key={ev.id} className="py-2 text-caption">
                    <p className="font-semibold text-neutral-900">{getStopReasonLabel(ev.reason)}</p>
                    {ev.customReason && <p className="text-neutral-700 break-words">{ev.customReason}</p>}
                    <p className="text-neutral-500">{ev.collector.fullName} · {formatAdminDateTime(ev.createdAt, locale)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {detail.complaints.length > 0 && (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className={h3}>{t("detail.complaintsSection", { count: detail.complaints.length })}</h3>
                <Link href="/admin/inbox?queue=complaints" className="text-caption font-semibold text-[#147D64] hover:underline">
                  {t("detail.openInbox")}
                </Link>
              </div>
              <ul className="mt-1 divide-y divide-neutral-100">
                {detail.complaints.map((c) => (
                  <li key={c.id} className="py-2 text-caption">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-neutral-900">{c.complainant.fullName}</span>
                      <span className={smallPill(complaintStatusTone(c.status))}>{getComplaintStatusLabel(c.status)}</span>
                    </div>
                    <p className="text-neutral-800 break-words">{c.description}</p>
                    {c.targetReply && (
                      <p className="mt-1 text-info-700 break-words">
                        <span className="font-semibold">{tComplaints("card.targetReply")}: </span>
                        {c.targetReply}
                      </p>
                    )}
                    {c.resolutionNotes && <p className="text-neutral-500 break-words">{c.resolutionNotes}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Rating & AI check */}
      {(detail.rating || detail.wasteAnalysisReport) && (
        <div className={cn(sectionCls, "flex flex-col gap-3")}>
          {detail.rating && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className={h3}>{t("detail.ratingSection")}</h3>
                <span className="inline-flex items-center gap-1 text-body-sm font-semibold text-neutral-900">
                  <Star className="h-4 w-4 text-warning-500" aria-hidden="true" />
                  {t("detail.ratingOutOfFive", { score: formatAdminNumber(detail.rating.score, locale) })}
                </span>
              </div>
              {detail.rating.comment && <p className="text-caption text-neutral-700 break-words">{detail.rating.comment}</p>}
            </div>
          )}
          {detail.wasteAnalysisReport && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className={h3}>{t("detail.aiReportSection")}</h3>
                {detail.wasteAnalysisReport.confidence != null && (
                  <span className="text-caption text-neutral-500">
                    {t("detail.aiConfidence", { pct: formatAdminNumber(Math.round(detail.wasteAnalysisReport.confidence * 100), locale) })}
                  </span>
                )}
              </div>
              {detail.wasteAnalysisReport.aiSummary && (
                <p className="text-caption text-neutral-700 break-words">{detail.wasteAnalysisReport.aiSummary}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Timeline and audit log */}
      <div className={cn(sectionCls, "flex flex-col gap-3")}>
        {detail.trackingEvents.length > 0 && (
          <div>
            <h3 className={h3}>{t("detail.timelineSection")}</h3>
            <ul className="mt-1 space-y-1">
              {detail.trackingEvents.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-2 text-caption">
                  <span className="font-medium text-neutral-800">{getStatusLabel(ev.status)}</span>
                  <span className="text-neutral-500">{formatAdminDateTime(ev.createdAt, locale)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className={h3}>{t("detail.auditSection")}</h3>
            {detail.auditLogs.length === 0 && <span className="text-caption text-neutral-500">{t("detail.noAuditShort")}</span>}
          </div>
          {detail.auditLogs.length > 0 && (
            <ul className="mt-1 divide-y divide-neutral-100">
              {detail.auditLogs.map((log) => (
                <li key={log.id} className="py-2 text-caption">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-neutral-900">{getAuditActionLabel(log.action)}</span>
                    <span className="text-neutral-500">{formatAdminDateTime(log.createdAt, locale)}</span>
                  </div>
                  <p className="text-neutral-500">{tAudit("by", { name: log.admin.fullName })}</p>
                  {log.reason && <p className="text-neutral-800 break-words">{log.reason}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Photo Preview Modal */}
      <Modal
        isOpen={previewPhotoUrl !== null}
        onClose={() => setPreviewPhotoUrl(null)}
        title={t("detail.previewPhotoTitle")}
        maxWidthClassName="max-w-2xl"
      >
        {previewPhotoUrl && (
          <div className="relative w-full overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
            <Image
              src={previewPhotoUrl}
              alt={t("detail.previewPhotoTitle")}
              width={900}
              height={700}
              unoptimized
              className="w-full h-auto max-h-[70vh] object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
