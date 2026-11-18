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
import { StatusPill } from "@/components/StatusPill";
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
      <div className="p-6 text-center text-body-sm text-neutral-600">{t("detail.loading")}</div>
    );
  }

  if (fetchState.error || !detail) {
    return (
      <div className="p-4 flex flex-col gap-3">
        <ErrorBanner>{fetchState.error ?? t("errors.detailFailed")}</ErrorBanner>
        {showCloseButton && (
          <Button variant="secondary" onClick={onClose} className="min-h-[48px] self-start">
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

  return (
    <div className="flex flex-col divide-y divide-neutral-200">
      {/* Header */}
      <div className="p-4 bg-neutral-50 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-data text-h3 font-bold text-neutral-900">
                {orderNumber(detail.id)}
              </span>
              <StatusPill tone={pickupStatusTone(detail.status)}>
                {getStatusLabel(detail.status)}
              </StatusPill>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-neutral-600">
              <span className="font-data break-all">{detail.id}</span>
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex min-h-[48px] items-center gap-1 rounded-md border border-neutral-200 bg-white px-3 text-caption font-medium text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:shadow-focus"
              >
                {copiedId ? (
                  <>
                    <Check className="h-4 w-4 text-success-700" aria-hidden="true" />
                    <span>{t("detail.copied")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                    <span>{t("detail.copyId")}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("detail.close")}
              className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:shadow-focus"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-body-sm">
          <div>
            <dt className="text-caption text-neutral-600">{t("detail.scheduledFor")}</dt>
            <dd className="font-medium text-neutral-900">{formatAdminDate(detail.pickupDate, locale)}</dd>
          </div>
          <div>
            <dt className="text-caption text-neutral-600">{t("detail.createdAt")}</dt>
            <dd className="font-medium text-neutral-900">{formatAdminDateTime(detail.createdAt, locale)}</dd>
          </div>
          {detail.completedAt && (
            <div>
              <dt className="text-caption text-neutral-600">{t("detail.completedAt")}</dt>
              <dd className="font-medium text-success-700">{formatAdminDateTime(detail.completedAt, locale)}</dd>
            </div>
          )}
          {detail.stoppedAt && (
            <div>
              <dt className="text-caption text-neutral-600">{t("detail.stoppedAt")}</dt>
              <dd className="font-medium text-error-700">{formatAdminDateTime(detail.stoppedAt, locale)}</dd>
            </div>
          )}
        </dl>

        <div className="flex items-start gap-2 text-body-sm text-neutral-800">
          <MapPin className="h-4 w-4 shrink-0 text-neutral-500 mt-1" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium text-neutral-900 break-words">
              {detail.pickupFormattedAddress ?? detail.serviceArea ?? "-"}
            </p>
            {(detail.serviceArea || detail.requester.cityCorporation) && (
              <p className="text-caption text-neutral-600 mt-1">
                {[detail.serviceArea, detail.requester.cityCorporation].filter(Boolean).join(" / ")}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Admin Intervention Controls */}
      <div className="p-4 flex flex-col gap-3">
        <h3 className="text-body-sm font-semibold text-neutral-900">{t("actions.title")}</h3>

        {actionSuccess && (
          <div className="rounded-lg border border-success-500 bg-success-50 p-3 text-body-sm text-success-700">
            {actionSuccess}
          </div>
        )}
        {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

        {hasCompletedPayment ? (
          <p className="text-caption text-neutral-600">{t("actions.lockedPaymentCompleted")}</p>
        ) : !canCancel && !canUnassign && !canReopen ? (
          <p className="text-caption text-neutral-600">{t("actions.noActionsAvailable")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {canUnassign && (
              <Button
                variant="secondary"
                className="min-h-[48px] bg-white"
                onClick={() => {
                  setActionError(null);
                  setActionSuccess(null);
                  setPendingAction(pendingAction === "UNASSIGN" ? null : "UNASSIGN");
                }}
              >
                {t("actions.unassignCollector")}
              </Button>
            )}
            {canCancel && (
              <Button
                variant="destructive"
                className="min-h-[48px]"
                onClick={() => {
                  setActionError(null);
                  setActionSuccess(null);
                  setPendingAction(pendingAction === "CANCEL" ? null : "CANCEL");
                }}
              >
                {t("actions.cancelPickup")}
              </Button>
            )}
            {canReopen && (
              <Button
                variant="primary"
                className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
                onClick={() => {
                  setActionError(null);
                  setActionSuccess(null);
                  setPendingAction(pendingAction === "REOPEN" ? null : "REOPEN");
                }}
              >
                {t("actions.reopenPickup")}
              </Button>
            )}
          </div>
        )}

        {pendingAction && (
          <div className="rounded-lg border border-neutral-300 bg-neutral-50 p-3 flex flex-col gap-3">
            <p className="text-body-sm font-medium text-neutral-900">{confirmText}</p>
            <Input
              label={t("actions.reasonLabel")}
              placeholder={t("actions.reasonPlaceholder")}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              className="min-h-[48px]"
            />
            <div className="flex flex-wrap gap-2 justify-end">
              <Button
                variant="secondary"
                className="min-h-[48px] bg-white"
                disabled={isSubmittingAction}
                onClick={() => {
                  setPendingAction(null);
                  setActionReason("");
                }}
              >
                {t("actions.cancelButton")}
              </Button>
              <Button
                variant={pendingAction === "CANCEL" ? "destructive" : "primary"}
                className={cn(
                  "min-h-[48px]",
                  pendingAction !== "CANCEL" && "bg-role-admin-700 hover:bg-role-admin-900",
                )}
                disabled={isSubmittingAction}
                onClick={handleConfirmAction}
              >
                {isSubmittingAction ? t("actions.working") : t("actions.confirmButton")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Weight / Cash Dispute Alerts */}
      {((detail.weightRecord && detail.weightRecord.rejectionCount > 0) ||
        detail.payment?.cashDisputedAt) && (
        <div className="p-4 flex flex-col gap-2 bg-warning-50">
          {detail.weightRecord && detail.weightRecord.rejectionCount > 0 && (
            <div className="flex items-start gap-2 text-body-sm text-warning-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-1" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {t("detail.weightRejectionAlert", {
                    count: detail.weightRecord.rejectionCount,
                  })}
                </p>
                {detail.weightRecord.lastRejectionReason && (
                  <p className="text-caption mt-1">
                    {t("detail.lastRejectionReason", {
                      reason: detail.weightRecord.lastRejectionReason,
                    })}
                  </p>
                )}
              </div>
            </div>
          )}
          {detail.payment?.cashDisputedAt && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-error-700">
              <span className="font-semibold">
                {t("detail.cashDisputeAlert", { count: detail.payment.cashRejectionCount })}
              </span>
              <Link
                href="/admin/money?disputed=true"
                className="inline-flex min-h-[48px] items-center gap-1 rounded-lg border border-error-500 bg-white px-3 text-label font-semibold text-error-700 hover:bg-error-50"
              >
                <span>{t("detail.openMoney")}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* People */}
      <div className="p-4 flex flex-col gap-4">
        <div className="rounded-lg border border-neutral-200 p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              src={resolveAvatarUrl(detail.requester.avatarUrl)}
              name={detail.requester.fullName}
              size="md"
              accent="user"
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption font-semibold uppercase text-neutral-500">
                  {t("detail.householdSection")}
                </span>
                {detail.requester.isBanned && (
                  <StatusPill tone="error">{t("detail.bannedTag")}</StatusPill>
                )}
                {detail.placedByAdminId && (
                  <StatusPill tone="info">
                    {detail.placedBy ? t("detail.phoneOrderBy", { name: detail.placedBy.fullName }) : t("detail.phoneOrder")}
                  </StatusPill>
                )}
              </div>
              <p className="text-body-sm font-semibold text-neutral-900 truncate">
                {detail.requester.fullName}
              </p>
              <p className="text-caption text-neutral-600 truncate">
                {detail.requester.phone || detail.requester.email || "-"}
              </p>
            </div>
          </div>
          <Link
            href={`/admin/people?tab=households&id=${encodeURIComponent(detail.requester.id)}`}
            className="inline-flex min-h-[48px] shrink-0 items-center rounded-lg border border-neutral-300 bg-white px-3 text-label font-semibold text-neutral-800 hover:bg-neutral-50"
          >
            {t("detail.viewPerson")}
          </Link>
        </div>

        <div className="rounded-lg border border-neutral-200 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-caption font-semibold uppercase text-neutral-500">
              {t("detail.collectorSection")}
            </span>
          </div>
          {detail.assignedCollector ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  src={resolveAvatarUrl(detail.assignedCollector.avatarUrl)}
                  name={detail.assignedCollector.fullName}
                  size="md"
                  accent="collector"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body-sm font-semibold text-neutral-900 truncate">
                      {detail.assignedCollector.fullName}
                    </p>
                    {detail.assignedCollector.isBanned && (
                      <StatusPill tone="error">{t("detail.bannedTag")}</StatusPill>
                    )}
                  </div>
                  <p className="text-caption text-neutral-600 truncate">
                    {detail.assignedCollector.phone || detail.assignedCollector.email || "-"}
                  </p>
                  {detail.assignedCollector.collectorProfile && (
                    <p className="text-caption text-neutral-600 mt-1">
                      {detail.assignedCollector.collectorProfile.vehicleNumber?.trim()
                        ? `${getVehicleLabel(detail.assignedCollector.collectorProfile.vehicleType)} (${detail.assignedCollector.collectorProfile.vehicleNumber})`
                        : getVehicleLabel(detail.assignedCollector.collectorProfile.vehicleType)}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href={`/admin/people?tab=collectors&id=${encodeURIComponent(detail.assignedCollector.id)}`}
                className="inline-flex min-h-[48px] shrink-0 items-center rounded-lg border border-neutral-300 bg-white px-3 text-label font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                {t("detail.viewPerson")}
              </Link>
            </div>
          ) : (
            <p className="text-body-sm text-neutral-600">{t("detail.unassignedCollector")}</p>
          )}
        </div>
      </div>

      {/* Scrap items, description & photos */}
      <div className="p-4 flex flex-col gap-3">
        <h3 className="text-body-sm font-semibold text-neutral-900">{t("detail.itemsSection")}</h3>

        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {detail.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-body-sm">
              <span className="font-medium text-neutral-900">
                {getCategoryLabel(itemKey(item))}
                {item.quantity != null && item.quantityUnit && item.exactWeightKg == null
                  ? ` · ${formatItemAmount(item, locale === "bn")}`
                  : ""}
              </span>
              <span className="font-data tabular-nums text-neutral-700">
                {item.exactWeightKg != null
                  ? `${formatAdminNumber(item.exactWeightKg, locale, 1)} kg`
                  : "-"}
              </span>
            </li>
          ))}
        </ul>

        {detail.weightRecord && (
          <div className="text-caption text-neutral-700 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              {t("detail.estimatedWeight", {
                min: formatAdminNumber(detail.weightRecord.estimatedMinKg, locale, 1),
                max: formatAdminNumber(detail.weightRecord.estimatedMaxKg, locale, 1),
              })}
            </span>
            {detail.weightRecord.exactWeightKg != null && (
              <span className="font-semibold text-neutral-900">
                {t("detail.exactTotalWeight", {
                  kg: formatAdminNumber(detail.weightRecord.exactWeightKg, locale, 1),
                })}
              </span>
            )}
          </div>
        )}

        {detail.wasteDescription && (
          <div>
            <p className="text-caption font-semibold text-neutral-600 mb-1">
              {t("detail.description")}
            </p>
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-body-sm text-neutral-800 break-words">
              {detail.wasteDescription}
            </p>
          </div>
        )}

        {detail.photoUrls.length > 0 && (
          <div>
            <p className="text-caption font-semibold text-neutral-600 mb-2">{t("detail.photos")}</p>
            <div className="flex flex-wrap gap-2">
              {detail.photoUrls.map((url, idx) => {
                const fullUrl = resolvePhotoUrl(url);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPreviewPhotoUrl(fullUrl)}
                    className="rounded-lg border border-neutral-200 overflow-hidden hover:opacity-90 focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <Image
                      src={fullUrl}
                      alt={t("detail.photoAlt", { index: idx + 1 })}
                      width={72}
                      height={72}
                      unoptimized
                      className="h-16 w-16 object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Offers */}
      <div className="p-4 flex flex-col gap-2">
        <h3 className="text-body-sm font-semibold text-neutral-900">
          {t("detail.offersSection", { count: detail.offers.length })}
        </h3>
        {detail.offers.length === 0 ? (
          <p className="text-caption text-neutral-600">{t("detail.noOffers")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {detail.offers.map((offer) => (
              <li
                key={offer.id}
                className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body-sm font-semibold text-neutral-900 truncate">
                    {offer.collector.fullName}
                  </span>
                  <StatusPill tone={offerStatusTone(offer.status)}>
                    {getOfferStatusLabel(offer.status)}
                  </StatusPill>
                </div>
                <div className="flex items-center justify-between gap-2 text-caption text-neutral-600">
                  <span className="font-data tabular-nums font-semibold text-neutral-900">
                    {formatCurrencyBdt(offer.bidAmount, locale)}
                  </span>
                  <span>{formatAdminDateTime(offer.createdAt, locale)}</span>
                </div>
                {offer.message && (
                  <p className="text-caption text-neutral-700 mt-1 break-words">{offer.message}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Payment */}
      <div className="p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-body-sm font-semibold text-neutral-900">{t("detail.paymentSection")}</h3>
          {detail.payment && (
            <Link
              href={`/admin/money?search=${encodeURIComponent(orderNumber(detail.id))}`}
              className="text-caption font-semibold text-role-admin-700 hover:underline"
            >
              {t("detail.openMoney")}
            </Link>
          )}
        </div>
        {detail.payment ? (
          <div className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-2 text-body-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-data tabular-nums font-bold text-neutral-900">
                {formatCurrencyBdt(detail.payment.amount, locale)}
              </span>
              <StatusPill tone={paymentStatusTone(detail.payment.status)}>
                {getPaymentStatusLabel(detail.payment.status)}
              </StatusPill>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600">
              <span>{getPaymentMethodLabel(detail.payment.paymentMethod)}</span>
              {detail.payment.transactionId && (
                <span className="font-data">
                  {t("detail.transactionId")}: {detail.payment.transactionId}
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="text-caption text-neutral-600">{t("detail.noPaymentRecord")}</p>
        )}
      </div>

      {/* Stop Events & Complaints */}
      {(detail.stopEvents.length > 0 || detail.complaints.length > 0) && (
        <div className="p-4 flex flex-col gap-4">
          {detail.stopEvents.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-body-sm font-semibold text-neutral-900">
                {t("detail.stopEventsSection")}
              </h3>
              <ul className="flex flex-col gap-2">
                {detail.stopEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-caption"
                  >
                    <div className="font-semibold text-neutral-900">
                      {getStopReasonLabel(ev.reason)}
                    </div>
                    {ev.customReason && (
                      <p className="text-neutral-700 mt-1 break-words">{ev.customReason}</p>
                    )}
                    <p className="text-neutral-600 mt-1">
                      {ev.collector.fullName} ({formatAdminDateTime(ev.createdAt, locale)})
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {detail.complaints.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-body-sm font-semibold text-neutral-900">
                  {t("detail.complaintsSection", { count: detail.complaints.length })}
                </h3>
                <Link
                  href="/admin/inbox?queue=complaints"
                  className="text-caption font-semibold text-role-admin-700 hover:underline"
                >
                  {t("detail.openInbox")}
                </Link>
              </div>
              <ul className="flex flex-col gap-2">
                {detail.complaints.map((c) => (
                  <li key={c.id} className="rounded-lg border border-neutral-200 p-3 text-caption">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-neutral-900">{c.complainant.fullName}</span>
                      <StatusPill tone={complaintStatusTone(c.status)}>
                        {getComplaintStatusLabel(c.status)}
                      </StatusPill>
                    </div>
                    <p className="text-neutral-800 break-words">{c.description}</p>
                    {c.targetReply && (
                      <div className="mt-2 rounded border border-info-500 bg-info-50 p-2 text-info-700 break-words">
                        <span className="font-semibold block">{tComplaints("card.targetReply")}:</span>
                        <span>{c.targetReply}</span>
                      </div>
                    )}
                    {c.resolutionNotes && (
                      <p className="text-neutral-600 mt-1 break-words">{c.resolutionNotes}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Rating & AI check */}
      {(detail.rating || detail.wasteAnalysisReport) && (
        <div className="p-4 flex flex-col gap-3">
          {detail.rating && (
            <div className="rounded-lg border border-neutral-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-semibold text-neutral-700">
                  {t("detail.ratingSection")}
                </span>
                <span className="inline-flex items-center gap-1 font-data text-body-sm font-semibold text-neutral-900">
                  <Star className="h-4 w-4 text-warning-500" aria-hidden="true" />
                  {t("detail.ratingOutOfFive", {
                    score: formatAdminNumber(detail.rating.score, locale),
                  })}
                </span>
              </div>
              {detail.rating.comment && (
                <p className="text-caption text-neutral-700 mt-1 break-words">{detail.rating.comment}</p>
              )}
            </div>
          )}

          {detail.wasteAnalysisReport && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-caption">
              <div className="flex items-center justify-between gap-2 font-semibold text-neutral-900">
                <span>{t("detail.aiReportSection")}</span>
                {detail.wasteAnalysisReport.confidence != null && (
                  <span className="font-data">
                    {t("detail.aiConfidence", {
                      pct: formatAdminNumber(
                        Math.round(detail.wasteAnalysisReport.confidence * 100),
                        locale,
                      ),
                    })}
                  </span>
                )}
              </div>
              {detail.wasteAnalysisReport.aiSummary && (
                <p className="text-neutral-700 mt-1 break-words">
                  {detail.wasteAnalysisReport.aiSummary}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tracking timeline */}
      {detail.trackingEvents.length > 0 && (
        <div className="p-4 flex flex-col gap-2">
          <h3 className="text-body-sm font-semibold text-neutral-900">
            {t("detail.timelineSection")}
          </h3>
          <ul className="flex flex-col gap-2">
            {detail.trackingEvents.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-2 text-caption">
                <span className="font-medium text-neutral-900">{getStatusLabel(ev.status)}</span>
                <span className="text-neutral-600">{formatAdminDateTime(ev.createdAt, locale)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Admin Audit Log */}
      <div className="p-4 flex flex-col gap-2">
        <h3 className="text-body-sm font-semibold text-neutral-900">{t("detail.auditSection")}</h3>
        {detail.auditLogs.length === 0 ? (
          <p className="text-caption text-neutral-600">{tAudit("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {detail.auditLogs.map((log) => (
              <li
                key={log.id}
                className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-caption"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-900">
                    {getAuditActionLabel(log.action)}
                  </span>
                  <span className="text-neutral-600">{formatAdminDateTime(log.createdAt, locale)}</span>
                </div>
                <p className="text-neutral-700 mt-1">
                  {tAudit("by", { name: log.admin.fullName })}
                </p>
                {log.reason && <p className="text-neutral-800 mt-1 break-words">{log.reason}</p>}
              </li>
            ))}
          </ul>
        )}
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
