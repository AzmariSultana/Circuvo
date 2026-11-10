"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type {
  AdminInboxCashDisputeItem,
  AdminInboxComplaintItem,
  AdminInboxProfileUpdateItem,
  AdminInboxVerificationItem,
  AdminInboxWasteReviewItem,
  InboxSlaStatus,
} from "@/lib/api/admin";
import type { Complaint } from "@/lib/api/complaints";
import type { PickupStopReason } from "@/lib/api/pickups";
import { resolveAvatarUrl } from "@/lib/api/users";
import { orderNumber, shortOrderCode } from "@/lib/orderNumber";
import { formatPickupStopReason, usePickupStopReasonLabel } from "@/lib/pickupStatus";
import { isWasteCategory } from "@/lib/wasteCategories";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { InlineConfirm } from "@/components/InlineConfirm";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";
import {
  complaintStatusTone,
  formatAdminDateTime,
  formatAdminNumber,
  formatCurrencyBdt,
  resolvePhotoUrl,
} from "../../_lib/format";
import { SlaBadge } from "./SlaBadge";

const KNOWN_VEHICLES = new Set(["BICYCLE_VAN", "MOTORCYCLE_VAN", "PICKUP_TRUCK", "TRUCK"]);
const KNOWN_REQUESTED_FIELDS = new Set([
  "vehicleType",
  "vehicleNumber",
  "licenseNumber",
  "nidNumber",
  "serviceArea",
  "serviceAreaRadiusKm",
  "cityCorporation",
]);
const KNOWN_PICKUP_STATUSES = new Set([
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
  "COMPLETED",
  "CANCELLED",
]);
const KNOWN_COMPLAINT_STATUSES = new Set([
  "OPEN",
  "IN_REVIEW",
  "RESOLVED",
  "DISMISSED",
]);
const KNOWN_PAYMENT_STATUSES = new Set([
  "COMPLETED",
  "PENDING",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
]);
const KNOWN_PAYMENT_METHODS = new Set([
  "SSLCOMMERZ",
  "CARD",
  "MOBILE_BANKING",
  "COD",
  "CASH",
  "NOT_SELECTED",
]);

function personHref(id: string, role?: string | null): string {
  const tab = role === "COLLECTOR" ? "collectors" : "households";
  return `/admin/people?tab=${tab}&id=${encodeURIComponent(id)}`;
}

export type ComplaintCardRecord = Pick<
  Complaint,
  | "id"
  | "pickupRequestId"
  | "description"
  | "status"
  | "resolutionNotes"
  | "targetReply"
  | "targetRepliedAt"
  | "photos"
  | "createdAt"
  | "complainant"
  | "againstUser"
  | "pickupRequest"
> & {
  resolvedAt?: string | null;
  resolvedByAdmin?: { id: string; fullName: string } | null;
};

export function ComplaintQueueCard({
  complaint,
  slaMeta,
  showQueueLabel = true,
  onUpdateStatus,
  onPreviewPhoto,
}: {
  complaint: ComplaintCardRecord | AdminInboxComplaintItem["data"];
  slaMeta?: { ageMinutes: number; slaStatus: InboxSlaStatus };
  showQueueLabel?: boolean;
  onUpdateStatus: (complaint: ComplaintCardRecord) => void;
  onPreviewPhoto: (fullUrl: string) => void;
}) {
  const locale = useLocale();
  const tInbox = useTranslations("adminInbox");
  const tComplaints = useTranslations("adminComplaints");
  const tStatus = useTranslations("pickupStatus");
  const STOP_REASON_LABEL = usePickupStopReasonLabel();

  const statusLabel = KNOWN_COMPLAINT_STATUSES.has(complaint.status)
    ? tComplaints(`statuses.${complaint.status}` as Parameters<typeof tComplaints>[0])
    : complaint.status;

  const pickupStatusLabel =
    complaint.pickupRequest?.status && KNOWN_PICKUP_STATUSES.has(complaint.pickupRequest.status)
      ? tStatus(complaint.pickupRequest.status as Parameters<typeof tStatus>[0])
      : complaint.pickupRequest?.status;

  return (
    <Card className="p-5 bg-white border border-neutral-200 shadow-none rounded-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex flex-col gap-2 min-w-0">
          {slaMeta && (
            <SlaBadge
              queue="complaints"
              ageMinutes={slaMeta.ageMinutes}
              slaStatus={slaMeta.slaStatus}
              showQueueLabel={showQueueLabel}
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-data text-body-sm font-bold text-neutral-900">
              {tComplaints("card.idLabel", { id: shortOrderCode(complaint.id) })}
            </span>
            <span className="text-caption text-neutral-400" aria-hidden="true">·</span>
            <span className="text-caption text-neutral-600">
              {formatAdminDateTime(complaint.createdAt, locale)}
            </span>
            <StatusPill tone={complaintStatusTone(complaint.status)}>{statusLabel}</StatusPill>
          </div>
        </div>

        <Button
          variant="secondary"
          onClick={() => onUpdateStatus(complaint)}
          className="min-h-[48px] bg-white shrink-0 self-start lg:self-auto"
        >
          {tComplaints("card.updateStatus")}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tComplaints("card.complainant")}
          </div>
          {complaint.complainant ? (
            <>
              <Link
                href={personHref(complaint.complainant.id, complaint.complainant.role)}
                className="text-body-sm font-semibold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
              >
                <span>{complaint.complainant.fullName}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
              {complaint.complainant.phone && (
                <div className="font-data text-caption text-neutral-700 mt-1">
                  {complaint.complainant.phone}
                </div>
              )}
              {complaint.complainant.email && (
                <div className="text-caption text-neutral-600 break-all">
                  {complaint.complainant.email}
                </div>
              )}
            </>
          ) : (
            <div className="text-body-sm text-neutral-700">{tComplaints("card.unknown")}</div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("complaintsCard.againstLabel")}
          </div>
          {complaint.againstUser ? (
            <>
              <Link
                href={personHref(complaint.againstUser.id, complaint.againstUser.role)}
                className="text-body-sm font-semibold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
              >
                <span>{complaint.againstUser.fullName}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
              {complaint.againstUser.phone && (
                <div className="font-data text-caption text-neutral-700 mt-1">
                  {complaint.againstUser.phone}
                </div>
              )}
              {complaint.againstUser.email && (
                <div className="text-caption text-neutral-600 break-all">
                  {complaint.againstUser.email}
                </div>
              )}
            </>
          ) : (
            <div className="text-body-sm text-neutral-700">
              {tComplaints("card.generalComplaint")}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("complaintsCard.pickupLabel")}
          </div>
          {complaint.pickupRequestId ? (
            <Link
              href={`/admin/pickups?id=${encodeURIComponent(complaint.pickupRequestId)}`}
              className="font-data text-body-sm font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1"
            >
              <span>{orderNumber(complaint.pickupRequestId)}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <div className="text-body-sm text-neutral-700">
              {tComplaints("card.generalComplaint")}
            </div>
          )}
          {pickupStatusLabel && (
            <div className="text-caption text-neutral-600 mt-1">
              {pickupStatusLabel}
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
          {tComplaints("card.description")}
        </div>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-body-sm text-neutral-800 break-words">
          <p>{complaint.description}</p>
          {complaint.photos && complaint.photos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {complaint.photos.map((photoUrl, idx) => {
                const fullUrl = resolvePhotoUrl(photoUrl);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onPreviewPhoto(fullUrl)}
                    className="rounded-md border border-neutral-200 overflow-hidden hover:opacity-90 focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <Image
                      src={fullUrl}
                      alt={tInbox("common.attachmentAlt", { index: idx + 1 })}
                      width={96}
                      height={96}
                      unoptimized
                      className="h-24 w-24 object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {complaint.targetReply ? (
        <div className="rounded-xl border border-info-500 bg-info-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <span className="text-caption font-semibold uppercase text-info-700">
              {tComplaints("card.targetReply")}
            </span>
            {complaint.targetRepliedAt && (
              <span className="text-caption text-info-700">
                {formatAdminDateTime(complaint.targetRepliedAt, locale)}
              </span>
            )}
          </div>
          <p className="text-body-sm text-neutral-900 break-words">{complaint.targetReply}</p>
        </div>
      ) : complaint.againstUser && (complaint.status === "OPEN" || complaint.status === "IN_REVIEW") ? (
        <p className="text-caption text-neutral-600">{tInbox("complaintsCard.awaitingReply")}</p>
      ) : null}

      {complaint.pickupRequest?.stopEvents && complaint.pickupRequest.stopEvents.length > 0 && (
        <div>
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tComplaints("card.collectorStopReasons")}
          </div>
          <div className="flex flex-col gap-2">
            {complaint.pickupRequest.stopEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-warning-500 bg-warning-50 p-3 text-body-sm text-warning-700"
              >
                <p>
                  {formatPickupStopReason(
                    { reason: ev.reason as PickupStopReason, customReason: ev.customReason },
                    STOP_REASON_LABEL,
                  )}
                </p>
                <div className="text-caption text-warning-700 mt-1">
                  {tComplaints("card.stopReasonBy", {
                    name: ev.collector.fullName,
                    date: formatAdminDateTime(ev.createdAt, locale),
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {complaint.resolutionNotes && (
        <div className="rounded-xl border border-primary-200 bg-primary-50 p-4">
          <div className="text-caption font-semibold uppercase text-primary-800 mb-1">
            {tComplaints("card.resolutionNotes")}
          </div>
          <p className="text-body-sm text-primary-900 break-words">{complaint.resolutionNotes}</p>
          {complaint.resolvedAt && (
            <div className="text-caption text-primary-700 mt-1">
              {tComplaints("card.resolvedBy", {
                name: complaint.resolvedByAdmin?.fullName ?? "",
                date: formatAdminDateTime(complaint.resolvedAt, locale),
              })}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export function CashDisputeQueueCard({
  item,
  showQueueLabel = true,
  onResolve,
}: {
  item: AdminInboxCashDisputeItem;
  showQueueLabel?: boolean;
  onResolve: (dispute: AdminInboxCashDisputeItem["data"]) => void;
}) {
  const locale = useLocale();
  const tInbox = useTranslations("adminInbox");
  const tPayments = useTranslations("adminPayments");
  const d = item.data;

  const formattedAmount = formatCurrencyBdt(
    d.amount,
    locale,
    Number.isInteger(d.amount) ? 0 : 2,
  );
  const paymentStatusLabel = KNOWN_PAYMENT_STATUSES.has(d.status)
    ? tPayments(`paymentStatuses.${d.status}` as Parameters<typeof tPayments>[0])
    : d.status;
  const paymentMethodLabel = KNOWN_PAYMENT_METHODS.has(d.paymentMethod)
    ? tPayments(`paymentMethods.${d.paymentMethod}` as Parameters<typeof tPayments>[0])
    : d.paymentMethod;

  return (
    <Card className="p-5 bg-white border border-error-500 shadow-none rounded-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex flex-col gap-2 min-w-0">
          <SlaBadge
            queue="cashDisputes"
            ageMinutes={item.ageMinutes}
            slaStatus={item.slaStatus}
            showQueueLabel={showQueueLabel}
          />
          <div className="flex flex-wrap items-center gap-3">
            {d.pickupId ? (
              <Link
                href={`/admin/pickups?id=${encodeURIComponent(d.pickupId)}`}
                className="font-data text-h4 font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1"
              >
                <span>{orderNumber(d.pickupId)}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span className="font-data text-h4 font-bold text-neutral-900">
                {orderNumber(d.id)}
              </span>
            )}
            <span className="font-data tabular-nums text-h4 font-bold text-neutral-900">
              {formattedAmount}
            </span>
            <StatusPill tone="error">
              {tPayments("table.disputeBadge", { count: d.cashRejectionCount })}
            </StatusPill>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={
              d.pickupId
                ? `/admin/money?disputed=true&search=${encodeURIComponent(orderNumber(d.pickupId))}`
                : "/admin/money?disputed=true"
            }
            className="inline-flex min-h-[48px] items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50"
          >
            <span>{tInbox("disputeCard.openInMoney")}</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Button
            variant="primary"
            onClick={() => onResolve(d)}
            className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
          >
            {tPayments("table.resolveDispute")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tPayments("table.household")}
          </div>
          <Link
            href={personHref(d.customer.id, "USER")}
            className="text-body-sm font-semibold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
          >
            <span>{d.customer.fullName}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Link>
          {d.customer.phone && (
            <div className="font-data text-caption text-neutral-700 mt-1">{d.customer.phone}</div>
          )}
          {d.customer.email && (
            <div className="text-caption text-neutral-600 break-all">{d.customer.email}</div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tPayments("table.collector")}
          </div>
          <Link
            href={personHref(d.payer.id, "COLLECTOR")}
            className="text-body-sm font-semibold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
          >
            <span>{d.payer.fullName}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Link>
          {d.payer.phone && (
            <div className="font-data text-caption text-neutral-700 mt-1">{d.payer.phone}</div>
          )}
          {d.payer.email && (
            <div className="text-caption text-neutral-600 break-all">{d.payer.email}</div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("disputeCard.detailsLabel")}
          </div>
          <div className="text-body-sm font-medium text-neutral-900">
            {paymentMethodLabel} / {paymentStatusLabel}
          </div>
          {d.cashDisputedAt && (
            <div className="text-caption text-error-700 mt-1 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {tInbox("disputeCard.disputedAt", {
                  date: formatAdminDateTime(d.cashDisputedAt, locale),
                })}
              </span>
            </div>
          )}
          {d.pickup?.serviceArea && (
            <div className="text-caption text-neutral-600 mt-1">{d.pickup.serviceArea}</div>
          )}
        </div>
      </div>
    </Card>
  );
}

export function WasteReviewQueueCard({
  item,
  showQueueLabel = true,
  onReview,
  onPreviewPhoto,
}: {
  item: AdminInboxWasteReviewItem;
  showQueueLabel?: boolean;
  onReview: (report: AdminInboxWasteReviewItem["data"]) => void;
  onPreviewPhoto: (fullUrl: string) => void;
}) {
  const locale = useLocale();
  const tInbox = useTranslations("adminInbox");
  const tWaste = useTranslations("wasteCategories");
  const tStatus = useTranslations("pickupStatus");
  const w = item.data;

  const categoryLabel =
    w.suggestedCategory && isWasteCategory(w.suggestedCategory)
      ? tWaste(`${w.suggestedCategory}.label`)
      : w.suggestedCategory;

  const pickupStatusLabel =
    w.pickupRequest && KNOWN_PICKUP_STATUSES.has(w.pickupRequest.status)
      ? tStatus(w.pickupRequest.status as Parameters<typeof tStatus>[0])
      : w.pickupRequest?.status;

  return (
    <Card className="p-5 bg-white border border-neutral-200 shadow-none rounded-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="flex flex-col gap-2 min-w-0">
          <SlaBadge
            queue="wasteReviews"
            ageMinutes={item.ageMinutes}
            slaStatus={item.slaStatus}
            showQueueLabel={showQueueLabel}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-data text-body-sm font-bold text-neutral-900">
              {tInbox("wasteCard.idLabel", { id: shortOrderCode(w.id) })}
            </span>
            <span className="text-caption text-neutral-400" aria-hidden="true">·</span>
            <span className="text-caption text-neutral-600">
              {formatAdminDateTime(w.createdAt, locale)}
            </span>
            {categoryLabel && (
              <span className="rounded border border-info-500 bg-info-50 px-2 py-0 text-caption font-semibold text-info-700">
                {tInbox("wasteCard.suggested", { category: categoryLabel })}
              </span>
            )}
            {w.confidence !== null && (
              <span className="font-data tabular-nums text-caption text-neutral-700">
                {tInbox("wasteCard.confidencePercent", {
                  value: formatAdminNumber(Math.round(w.confidence * 100), locale),
                })}
              </span>
            )}
          </div>
        </div>

        <Button
          variant="primary"
          onClick={() => onReview(w)}
          className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900 shrink-0 self-start lg:self-auto"
        >
          {tInbox("wasteCard.reviewAction")}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("wasteCard.requester")}
          </div>
          <Link
            href={personHref(w.requester.id, w.requester.role)}
            className="text-body-sm font-semibold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
          >
            <span>{w.requester.fullName}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Link>
          {w.requester.phone && (
            <div className="font-data text-caption text-neutral-700 mt-1">{w.requester.phone}</div>
          )}
          {w.requester.email && (
            <div className="text-caption text-neutral-600 break-all">{w.requester.email}</div>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("wasteCard.relatedPickup")}
          </div>
          {w.pickupRequest ? (
            <>
              <Link
                href={`/admin/pickups?id=${encodeURIComponent(w.pickupRequest.id)}`}
                className="font-data text-body-sm font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1"
              >
                <span>{orderNumber(w.pickupRequest.id)}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
              <div className="text-caption text-neutral-600 mt-1">{pickupStatusLabel}</div>
            </>
          ) : (
            <span className="text-body-sm text-neutral-700">{tInbox("wasteCard.standaloneScan")}</span>
          )}
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
          <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
            {tInbox("wasteCard.classificationMeta")}
          </div>
          <div className="text-caption text-neutral-800 space-y-1">
            {w.objectType && (
              <div>
                <span className="font-semibold">{tInbox("wasteCard.objectType")}: </span>
                <span className="capitalize">{w.objectType.toLowerCase().replace(/_/g, " ")}</span>
              </div>
            )}
            {w.visualCondition && (
              <div>
                <span className="font-semibold">{tInbox("wasteCard.condition")}: </span>
                <span className="capitalize">
                  {w.visualCondition.toLowerCase().replace(/_/g, " ")}
                </span>
              </div>
            )}
            {!w.objectType && !w.visualCondition && (
              <span className="text-neutral-600">-</span>
            )}
          </div>
        </div>
      </div>

      {w.reviewReason && (
        <div className="rounded-xl border border-warning-500 bg-warning-50 p-3 text-body-sm text-warning-700">
          <span className="text-caption font-semibold uppercase block mb-1">
            {tInbox("wasteCard.whyNeedsReview")}
          </span>
          <p className="break-words">{w.reviewReason}</p>
        </div>
      )}

      {(w.aiSummary || w.description) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {w.aiSummary && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-body-sm text-neutral-800">
              <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
                {tInbox("wasteCard.aiSummary")}
              </div>
              <p className="break-words">{w.aiSummary}</p>
            </div>
          )}
          {w.description && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-body-sm text-neutral-800">
              <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
                {tInbox("wasteCard.userDescription")}
              </div>
              <p className="break-words">{w.description}</p>
            </div>
          )}
        </div>
      )}

      {w.photoUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {w.photoUrls.map((photoUrl, idx) => {
            const fullUrl = resolvePhotoUrl(photoUrl);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onPreviewPhoto(fullUrl)}
                className="rounded-md border border-neutral-200 overflow-hidden hover:opacity-90 focus-visible:outline-none focus-visible:shadow-focus"
              >
                <Image
                  src={fullUrl}
                  alt={tInbox("common.attachmentAlt", { index: idx + 1 })}
                  width={96}
                  height={96}
                  unoptimized
                  className="h-24 w-24 object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function VerificationQueueCard({
  item,
  showQueueLabel = true,
  onApprove,
  onReject,
  onPreviewPhoto,
}: {
  item: AdminInboxVerificationItem;
  showQueueLabel?: boolean;
  onApprove: (userId: string) => Promise<void>;
  onReject: (userId: string, fullName: string) => void;
  onPreviewPhoto?: (fullUrl: string) => void;
}) {
  const locale = useLocale();
  const tCollectors = useTranslations("adminCollectors");
  const tInbox = useTranslations("adminInbox");
  const [confirmApproveOpen, setConfirmApproveOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const approveTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  const v = item.data;
  const getVehicleLabel = (vehicleType: string) =>
    KNOWN_VEHICLES.has(vehicleType)
      ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0])
      : vehicleType;

  const runApprove = async () => {
    setIsSubmitting(true);
    try {
      await onApprove(v.userId);
    } finally {
      setIsSubmitting(false);
      setConfirmApproveOpen(false);
    }
  };

  return (
    <Card className="p-5 bg-white border border-warning-500 shadow-none rounded-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Avatar
            src={resolveAvatarUrl(v.user.avatarUrl)}
            name={v.user.fullName}
            size="md"
            accent="collector"
            className="shrink-0"
          />
          <div className="flex flex-col gap-2 min-w-0">
            <SlaBadge
              queue="verifications"
              ageMinutes={item.ageMinutes}
              slaStatus={item.slaStatus}
              showQueueLabel={showQueueLabel}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={personHref(v.userId, "COLLECTOR")}
                className="text-h4 font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
              >
                <span>{v.user.fullName}</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <StatusPill tone="warning">{tCollectors("card.pendingVerification")}</StatusPill>
              {v.user.isBanned && <StatusPill tone="error">{tCollectors("card.banned")}</StatusPill>}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-neutral-700">
              {v.user.email && <span className="break-all">{v.user.email}</span>}
              {v.user.phone && <span className="font-data">{v.user.phone}</span>}
              <span>{formatAdminDateTime(v.createdAt, locale)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          <Button
            variant="secondary"
            onClick={() => onReject(v.userId, v.user.fullName)}
            className="min-h-[48px] bg-white"
          >
            {tCollectors("card.reject")}
          </Button>
          <InlineConfirm
            confirming={confirmApproveOpen}
            isConfirmPending={isSubmitting}
            message={tCollectors("confirmApprove", { name: v.user.fullName })}
            confirmLabel={tCollectors("confirm")}
            cancelLabel={tCollectors("cancel")}
            buttonSize="md"
            buttonClassName="min-h-[48px]"
            onConfirm={runApprove}
            onCancel={() => setConfirmApproveOpen(false)}
            triggerRef={approveTriggerRef}
            trigger={
              <Button
                ref={approveTriggerRef}
                variant="primary"
                className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
                onClick={() => setConfirmApproveOpen(true)}
              >
                {tCollectors("card.approve")}
              </Button>
            }
          />
        </div>
      </div>

      {v.verificationRejectionReason && (
        <div className="rounded-lg border border-error-500 bg-error-50 p-3 text-caption text-error-700">
          <span className="font-semibold block mb-1">
            {tCollectors("card.previousRejectionReason")}
          </span>
          <p className="break-words">{v.verificationRejectionReason}</p>
        </div>
      )}

      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-body-sm">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <dt className="text-caption font-semibold uppercase text-neutral-600">
            {tCollectors("card.vehicle")}
          </dt>
          <dd className="font-medium text-neutral-900 mt-1">
            {v.vehicleNumber?.trim()
              ? `${getVehicleLabel(v.vehicleType)} (${v.vehicleNumber})`
              : getVehicleLabel(v.vehicleType)}
          </dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <dt className="text-caption font-semibold uppercase text-neutral-600">
            {tCollectors("card.driverLicense")}
          </dt>
          <dd className="font-data font-medium text-neutral-900 mt-1">{v.licenseNumber}</dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <dt className="text-caption font-semibold uppercase text-neutral-600">
            {tCollectors("card.nidNumber")}
          </dt>
          <dd className="font-data font-medium text-neutral-900 mt-1">{v.nidNumber}</dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <dt className="text-caption font-semibold uppercase text-neutral-600">
            {tCollectors("card.serviceArea")}
          </dt>
          <dd className="font-medium text-neutral-900 mt-1">
            {v.serviceArea}
            {v.serviceAreaRadiusKm != null
              ? ` (${formatAdminNumber(v.serviceAreaRadiusKm, locale)} ${tInbox("common.kmUnit")})`
              : ""}
          </dd>
        </div>
      </dl>

      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
        <div className="text-caption font-semibold uppercase text-neutral-600 mb-2">
          {tInbox("verificationCard.documentLabel")}
        </div>
        {v.verificationDocumentUrl ? (
          <button
            type="button"
            onClick={() => onPreviewPhoto?.(resolvePhotoUrl(v.verificationDocumentUrl!))}
            className="inline-flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-2 hover:bg-neutral-100 focus-visible:outline-none focus-visible:shadow-focus"
          >
            <Image
              src={resolvePhotoUrl(v.verificationDocumentUrl)}
              alt={tInbox("verificationCard.documentLabel")}
              width={72}
              height={48}
              unoptimized
              className="h-12 w-18 rounded object-cover"
            />
            <span className="text-caption font-semibold text-role-admin-700 pr-2">
              {tInbox("verificationCard.viewDocument")}
            </span>
          </button>
        ) : (
          <p className="text-caption text-neutral-600">{tInbox("verificationCard.noDocument")}</p>
        )}
      </div>
    </Card>
  );
}

export function ProfileUpdateQueueCard({
  item,
  showQueueLabel = true,
  onApproveUpdate,
  onRejectUpdate,
}: {
  item: AdminInboxProfileUpdateItem;
  showQueueLabel?: boolean;
  onApproveUpdate: (collectorId: string, requestId: string) => Promise<void>;
  onRejectUpdate: (target: {
    collectorId: string;
    requestId: string;
    collectorName: string;
  }) => void;
}) {
  const locale = useLocale();
  const tCollectors = useTranslations("adminCollectors");
  const tInbox = useTranslations("adminInbox");
  const [confirmApproveOpen, setConfirmApproveOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const approveRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  const u = item.data;
  const currentProfile = u.collector.collectorProfile;

  const getVehicleLabel = (vehicleType: string) =>
    KNOWN_VEHICLES.has(vehicleType)
      ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0])
      : vehicleType;

  const getRequestedFieldLabel = (key: string) => {
    if (KNOWN_REQUESTED_FIELDS.has(key)) {
      return tCollectors(`requestedFields.${key}` as Parameters<typeof tCollectors>[0]);
    }
    return tCollectors("card.requestedFieldFallback", {
      field: key.replace(/([A-Z])/g, " $1").trim(),
    });
  };

  const formatFieldValue = (key: string, val: unknown): string => {
    if (val === null || val === undefined || val === "") return "-";
    if (key === "vehicleType" && typeof val === "string") {
      return getVehicleLabel(val);
    }
    if (key === "serviceAreaRadiusKm" && typeof val === "number") {
      return `${formatAdminNumber(val, locale)} ${tInbox("common.kmUnit")}`;
    }
    return String(val);
  };

  const readCurrentValue = (key: string): string | null => {
    if (key === "cityCorporation") {
      return u.collector.cityCorporation;
    }
    if (!currentProfile) return null;
    if (key in currentProfile) {
      return formatFieldValue(
        key,
        currentProfile[key as keyof typeof currentProfile],
      );
    }
    return null;
  };

  const entries = Object.entries(u.requestedChanges).filter(
    ([key]) =>
      !["serviceAreaPlaceId", "serviceAreaLatitude", "serviceAreaLongitude"].includes(key),
  );

  const runApprove = async () => {
    setIsSubmitting(true);
    try {
      await onApproveUpdate(u.collectorId, u.id);
    } finally {
      setIsSubmitting(false);
      setConfirmApproveOpen(false);
    }
  };

  return (
    <Card className="p-5 bg-white border border-neutral-200 shadow-none rounded-xl flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Avatar
            src={resolveAvatarUrl(u.collector.avatarUrl)}
            name={u.collector.fullName}
            size="md"
            accent="collector"
            className="shrink-0"
          />
          <div className="flex flex-col gap-2 min-w-0">
            <SlaBadge
              queue="profileUpdates"
              ageMinutes={item.ageMinutes}
              slaStatus={item.slaStatus}
              showQueueLabel={showQueueLabel}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={personHref(u.collectorId, "COLLECTOR")}
                className="text-h4 font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1 break-words"
              >
                <span>{u.collector.fullName}</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <span className="text-caption font-medium text-neutral-600">
                {tCollectors("card.pendingProfileUpdate")}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-neutral-700">
              {u.collector.email && <span className="break-all">{u.collector.email}</span>}
              {u.collector.phone && <span className="font-data">{u.collector.phone}</span>}
              <span>{formatAdminDateTime(u.createdAt, locale)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          <Button
            variant="secondary"
            disabled={isSubmitting}
            className="min-h-[48px] bg-white"
            onClick={() => {
              setConfirmApproveOpen(false);
              onRejectUpdate({
                collectorId: u.collectorId,
                requestId: u.id,
                collectorName: u.collector.fullName,
              });
            }}
          >
            {tCollectors("card.rejectUpdate")}
          </Button>
          <InlineConfirm
            confirming={confirmApproveOpen}
            isConfirmPending={isSubmitting}
            message={tInbox("profileUpdateCard.confirmApprove", { name: u.collector.fullName })}
            confirmLabel={tCollectors("card.approveUpdate")}
            cancelLabel={tCollectors("cancel")}
            buttonSize="md"
            buttonClassName="min-h-[48px]"
            onConfirm={() => void runApprove()}
            onCancel={() => setConfirmApproveOpen(false)}
            triggerRef={approveRef}
            trigger={
              <Button
                ref={approveRef}
                variant="primary"
                disabled={isSubmitting}
                className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
                onClick={() => setConfirmApproveOpen(true)}
              >
                {tCollectors("card.approveUpdate")}
              </Button>
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {entries.map(([key, val]) => {
          const prev = readCurrentValue(key);
          const next = formatFieldValue(key, val);
          return (
            <div key={key} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 min-w-0">
              <div className="text-caption font-semibold uppercase text-neutral-600 mb-1">
                {getRequestedFieldLabel(key)}
              </div>
              {prev && (
                <div className="text-caption text-neutral-600 break-words">
                  {tInbox("profileUpdateCard.currentValue", { value: prev })}
                </div>
              )}
              <div className="text-body-sm font-semibold text-primary-700 break-words mt-1">
                {tInbox("profileUpdateCard.requestedValue", { value: next })}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
