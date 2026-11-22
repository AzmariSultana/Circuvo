"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ImageOff } from "lucide-react";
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
import { InlineConfirm } from "@/components/InlineConfirm";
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
const KNOWN_COMPLAINT_STATUSES = new Set(["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]);
const KNOWN_PAYMENT_STATUSES = new Set(["COMPLETED", "PENDING", "FAILED", "CANCELLED", "REFUNDED"]);
const KNOWN_PAYMENT_METHODS = new Set(["SSLCOMMERZ", "CARD", "MOBILE_BANKING", "COD", "CASH", "NOT_SELECTED"]);

// Shared look for every inbox row.
const PILL = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors disabled:opacity-50";
const PILL_OUTLINE = cn(PILL, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50");
const PILL_PRIMARY = cn(PILL, "bg-[#147D64] text-white hover:bg-[#0F6550]");
const SEP = <span className="text-neutral-300"> · </span>;
const BAR = <span className="text-neutral-300"> | </span>;
const LINK = "font-semibold text-neutral-900 hover:text-[#147D64] hover:underline";

function toneCls(tone: string): string {
  return tone === "success"
    ? "bg-[#EAF7F0] text-[#147D64]"
    : tone === "error"
      ? "bg-error-50 text-error-700"
      : tone === "warning"
        ? "bg-warning-50 text-warning-700"
        : tone === "info"
          ? "bg-info-50 text-info-700"
          : "bg-neutral-100 text-neutral-700";
}

function Tag({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-caption font-semibold", toneCls(tone))}>{children}</span>;
}

function personHref(id: string, role?: string | null): string {
  const tab = role === "COLLECTOR" ? "collectors" : "households";
  return `/admin/people?tab=${tab}&id=${encodeURIComponent(id)}`;
}

function Row({ head, actions, children }: { head: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">{head}</div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-2 space-y-1.5">{children}</div>}
    </div>
  );
}

/** Label: value, used inline in a caption line. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span>
      <span className="text-neutral-500">{label}: </span>
      {children}
    </span>
  );
}

function Thumbs({ urls, onPreview, altFor }: { urls: string[]; onPreview?: (u: string) => void; altFor: (i: number) => string }) {
  const unavailableLabel = useTranslations("adminInbox")("common.photoUnavailable");
  const [broken, setBroken] = React.useState<Set<number>>(new Set());
  if (urls.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      {urls.map((u, idx) => {
        const full = resolvePhotoUrl(u);
        if (broken.has(idx)) {
          return (
            <a
              key={idx}
              href={full}
              target="_blank"
              rel="noopener noreferrer"
              title={full}
              className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-xl bg-neutral-100 px-1 text-center text-[11px] leading-tight text-neutral-500 hover:bg-neutral-200"
            >
              <ImageOff className="h-4 w-4 text-neutral-400" aria-hidden="true" />
              {unavailableLabel}
            </a>
          );
        }
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onPreview?.(full)}
            aria-label={altFor(idx + 1)}
            className="h-16 w-16 overflow-hidden rounded-xl bg-neutral-100 hover:opacity-90 focus-visible:outline-none focus-visible:shadow-focus"
          >
            <Image
              src={full}
              alt={altFor(idx + 1)}
              width={64}
              height={64}
              unoptimized
              onError={() => setBroken((prev) => new Set(prev).add(idx))}
              className="h-16 w-16 object-cover"
            />
          </button>
        );
      })}
    </div>
  );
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
  const c = complaint.complainant;
  const a = complaint.againstUser;
  const isGeneral = !a && !complaint.pickupRequestId;

  return (
    <Row
      head={
        <>
          {slaMeta && <SlaBadge queue="complaints" ageMinutes={slaMeta.ageMinutes} slaStatus={slaMeta.slaStatus} showQueueLabel={showQueueLabel} />}
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-body-sm font-semibold text-neutral-900">{tComplaints("card.idLabel", { id: shortOrderCode(complaint.id) })}</span>
            <span className="text-caption text-neutral-500">{formatAdminDateTime(complaint.createdAt, locale)}</span>
            <Tag tone={complaintStatusTone(complaint.status)}>{statusLabel}</Tag>
            {isGeneral && <span className="text-caption text-neutral-500">{tComplaints("card.generalComplaint")}</span>}
          </p>
          <p className="mt-0.5 text-caption text-neutral-700">
            <Fact label={tComplaints("card.complainant")}>
              {c ? (
                <>
                  <Link href={personHref(c.id, c.role)} className={LINK}>{c.fullName}</Link>
                  {(c.phone || c.email) && <span className="text-neutral-500"> ({c.phone || c.email})</span>}
                </>
              ) : (
                tComplaints("card.unknown")
              )}
            </Fact>
            {a && (
              <>
                {BAR}
                <Fact label={tInbox("complaintsCard.againstLabel")}>
                  <Link href={personHref(a.id, a.role)} className={LINK}>{a.fullName}</Link>
                  {(a.phone || a.email) && <span className="text-neutral-500"> ({a.phone || a.email})</span>}
                </Fact>
              </>
            )}
            {complaint.pickupRequestId && (
              <>
                {BAR}
                <Fact label={tInbox("complaintsCard.pickupLabel")}>
                  <Link href={`/admin/pickups?id=${encodeURIComponent(complaint.pickupRequestId)}`} className={LINK}>
                    {orderNumber(complaint.pickupRequestId)}
                  </Link>
                  {pickupStatusLabel && <span className="text-neutral-500"> ({pickupStatusLabel})</span>}
                </Fact>
              </>
            )}
          </p>
        </>
      }
      actions={
        <button type="button" onClick={() => onUpdateStatus(complaint)} className={PILL_OUTLINE}>
          {tComplaints("card.updateStatus")}
        </button>
      }
    >
      <p className="text-body-sm text-neutral-800 break-words">{complaint.description}</p>
      <Thumbs urls={complaint.photos ?? []} onPreview={onPreviewPhoto} altFor={(i) => tInbox("common.attachmentAlt", { index: i })} />
      {complaint.targetReply ? (
        <p className="text-caption text-info-700 break-words">
          <span className="font-semibold">{tComplaints("card.targetReply")}</span>
          {complaint.targetRepliedAt && <span> ({formatAdminDateTime(complaint.targetRepliedAt, locale)})</span>}: {complaint.targetReply}
        </p>
      ) : a && (complaint.status === "OPEN" || complaint.status === "IN_REVIEW") ? (
        <p className="text-caption text-neutral-500">{tInbox("complaintsCard.awaitingReply")}</p>
      ) : null}
      {complaint.pickupRequest?.stopEvents?.map((ev) => (
        <p key={ev.id} className="flex items-start gap-1.5 text-caption text-warning-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">{tComplaints("card.collectorStopReasons")}: </span>
            {formatPickupStopReason({ reason: ev.reason as PickupStopReason, customReason: ev.customReason }, STOP_REASON_LABEL)}
            <span className="text-warning-700/80">
              {" "}
              ({tComplaints("card.stopReasonBy", { name: ev.collector.fullName, date: formatAdminDateTime(ev.createdAt, locale) })})
            </span>
          </span>
        </p>
      ))}
      {complaint.resolutionNotes && (
        <p className="text-caption text-[#147D64] break-words">
          <span className="font-semibold">{tComplaints("card.resolutionNotes")}: </span>
          {complaint.resolutionNotes}
          {complaint.resolvedAt && (
            <span className="text-neutral-500">
              {" "}
              ({tComplaints("card.resolvedBy", { name: complaint.resolvedByAdmin?.fullName ?? "", date: formatAdminDateTime(complaint.resolvedAt, locale) })})
            </span>
          )}
        </p>
      )}
    </Row>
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

  const formattedAmount = formatCurrencyBdt(d.amount, locale, Number.isInteger(d.amount) ? 0 : 2);
  const paymentStatusLabel = KNOWN_PAYMENT_STATUSES.has(d.status)
    ? tPayments(`paymentStatuses.${d.status}` as Parameters<typeof tPayments>[0])
    : d.status;
  const paymentMethodLabel = KNOWN_PAYMENT_METHODS.has(d.paymentMethod)
    ? tPayments(`paymentMethods.${d.paymentMethod}` as Parameters<typeof tPayments>[0])
    : d.paymentMethod;

  return (
    <Row
      head={
        <>
          <SlaBadge queue="cashDisputes" ageMinutes={item.ageMinutes} slaStatus={item.slaStatus} showQueueLabel={showQueueLabel} />
          <p className="mt-1 flex flex-wrap items-center gap-2">
            {d.pickupId ? (
              <Link href={`/admin/pickups?id=${encodeURIComponent(d.pickupId)}`} className={cn(LINK, "text-body-sm")}>
                {orderNumber(d.pickupId)}
              </Link>
            ) : (
              <span className="text-body-sm font-semibold text-neutral-900">{orderNumber(d.id)}</span>
            )}
            <span className="tabular-nums text-body-sm font-bold text-neutral-900">{formattedAmount}</span>
            <Tag tone="error">{tPayments("table.disputeBadge", { count: d.cashRejectionCount })}</Tag>
          </p>
          <p className="mt-0.5 text-caption text-neutral-700">
            <Fact label={tPayments("table.household")}>
              <Link href={personHref(d.customer.id, "USER")} className={LINK}>{d.customer.fullName}</Link>
              {d.customer.phone && <span className="text-neutral-500"> ({d.customer.phone})</span>}
            </Fact>
            {BAR}
            <Fact label={tPayments("table.collector")}>
              <Link href={personHref(d.payer.id, "COLLECTOR")} className={LINK}>{d.payer.fullName}</Link>
              {d.payer.phone && <span className="text-neutral-500"> ({d.payer.phone})</span>}
            </Fact>
          </p>
          <p className="text-caption text-neutral-500">
            {paymentMethodLabel} / {paymentStatusLabel}
            {d.cashDisputedAt && (
              <>
                {SEP}
                <span className="text-error-700">{tInbox("disputeCard.disputedAt", { date: formatAdminDateTime(d.cashDisputedAt, locale) })}</span>
              </>
            )}
            {d.pickup?.serviceArea && (
              <>
                {SEP}
                {d.pickup.serviceArea}
              </>
            )}
          </p>
        </>
      }
      actions={
        <>
          <Link
            href={d.pickupId ? `/admin/money?disputed=true&search=${encodeURIComponent(orderNumber(d.pickupId))}` : "/admin/money?disputed=true"}
            className={PILL_OUTLINE}
          >
            {tInbox("disputeCard.openInMoney")}
          </Link>
          <button type="button" onClick={() => onResolve(d)} className={PILL_PRIMARY}>
            {tPayments("table.resolveDispute")}
          </button>
        </>
      }
    />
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
    w.suggestedCategory && isWasteCategory(w.suggestedCategory) ? tWaste(`${w.suggestedCategory}.label`) : w.suggestedCategory;
  const pickupStatusLabel =
    w.pickupRequest && KNOWN_PICKUP_STATUSES.has(w.pickupRequest.status)
      ? tStatus(w.pickupRequest.status as Parameters<typeof tStatus>[0])
      : w.pickupRequest?.status;
  const tidy = (v: string) => v.toLowerCase().replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

  return (
    <Row
      head={
        <>
          <SlaBadge queue="wasteReviews" ageMinutes={item.ageMinutes} slaStatus={item.slaStatus} showQueueLabel={showQueueLabel} />
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-body-sm font-semibold text-neutral-900">{tInbox("wasteCard.idLabel", { id: shortOrderCode(w.id) })}</span>
            <span className="text-caption text-neutral-500">{formatAdminDateTime(w.createdAt, locale)}</span>
            {categoryLabel && <Tag tone="info">{tInbox("wasteCard.suggested", { category: categoryLabel })}</Tag>}
            {w.confidence !== null && (
              <span className="text-caption text-neutral-500">
                {tInbox("wasteCard.confidencePercent", { value: formatAdminNumber(Math.round(w.confidence * 100), locale) })}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-caption text-neutral-700">
            <Fact label={tInbox("wasteCard.requester")}>
              <Link href={personHref(w.requester.id, w.requester.role)} className={LINK}>{w.requester.fullName}</Link>
              {(w.requester.phone || w.requester.email) && <span className="text-neutral-500"> ({w.requester.phone || w.requester.email})</span>}
            </Fact>
            {BAR}
            {w.pickupRequest ? (
              <Fact label={tInbox("wasteCard.relatedPickup")}>
                <Link href={`/admin/pickups?id=${encodeURIComponent(w.pickupRequest.id)}`} className={LINK}>{orderNumber(w.pickupRequest.id)}</Link>
                {pickupStatusLabel && <span className="text-neutral-500"> ({pickupStatusLabel})</span>}
              </Fact>
            ) : (
              <span className="text-neutral-500">{tInbox("wasteCard.standaloneScan")}</span>
            )}
            {(w.objectType || w.visualCondition) && BAR}
            {w.objectType && <Fact label={tInbox("wasteCard.objectType")}>{tidy(w.objectType)}</Fact>}
            {w.objectType && w.visualCondition && SEP}
            {w.visualCondition && <Fact label={tInbox("wasteCard.condition")}>{tidy(w.visualCondition)}</Fact>}
          </p>
        </>
      }
      actions={
        <button type="button" onClick={() => onReview(w)} className={PILL_PRIMARY}>
          {tInbox("wasteCard.reviewAction")}
        </button>
      }
    >
      {w.reviewReason && (
        <p className="flex items-start gap-1.5 text-caption text-warning-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">{tInbox("wasteCard.whyNeedsReview")}: </span>
            {w.reviewReason}
          </span>
        </p>
      )}
      {w.aiSummary && (
        <p className="text-caption text-neutral-700 break-words">
          <span className="text-neutral-500">{tInbox("wasteCard.aiSummary")}: </span>
          {w.aiSummary}
        </p>
      )}
      {w.description && (
        <p className="text-caption text-neutral-700 break-words">
          <span className="text-neutral-500">{tInbox("wasteCard.userDescription")}: </span>
          {w.description}
        </p>
      )}
      <Thumbs urls={w.photoUrls} onPreview={onPreviewPhoto} altFor={(i) => tInbox("common.attachmentAlt", { index: i })} />
    </Row>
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
    KNOWN_VEHICLES.has(vehicleType) ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0]) : vehicleType;

  const runApprove = async () => {
    setIsSubmitting(true);
    try {
      await onApprove(v.userId);
    } finally {
      setIsSubmitting(false);
      setConfirmApproveOpen(false);
    }
  };

  const facts: { label: string; value: string | null }[] = [
    { label: tCollectors("card.vehicle"), value: v.vehicleNumber?.trim() ? `${getVehicleLabel(v.vehicleType)} · ${v.vehicleNumber}` : getVehicleLabel(v.vehicleType) },
    { label: tCollectors("card.driverLicense"), value: v.licenseNumber?.trim() || null },
    { label: tCollectors("card.nidNumber"), value: v.nidNumber?.trim() || null },
    {
      label: tCollectors("card.serviceArea"),
      value: v.serviceArea?.trim()
        ? `${v.serviceArea}${v.serviceAreaRadiusKm != null ? ` (${formatAdminNumber(v.serviceAreaRadiusKm, locale)} ${tInbox("common.kmUnit")})` : ""}`
        : null,
    },
  ];
  const given = facts.filter((f) => f.value);
  const missing = facts.filter((f) => !f.value).map((f) => f.label);

  return (
    <Row
      head={
        <div className="flex items-start gap-3">
          <Avatar src={resolveAvatarUrl(v.user.avatarUrl)} name={v.user.fullName} size="md" accent="collector" className="shrink-0" />
          <div className="min-w-0">
            <SlaBadge queue="verifications" ageMinutes={item.ageMinutes} slaStatus={item.slaStatus} showQueueLabel={showQueueLabel} />
            <p className="mt-1 flex flex-wrap items-center gap-2">
              <Link href={personHref(v.userId, "COLLECTOR")} className={cn(LINK, "text-body-sm")}>{v.user.fullName}</Link>
              <Tag tone="warning">{tCollectors("card.pendingVerification")}</Tag>
              {v.user.isBanned && <Tag tone="error">{tCollectors("card.banned")}</Tag>}
            </p>
            <p className="text-caption text-neutral-500">
              {[v.user.email, v.user.phone, formatAdminDateTime(v.createdAt, locale)].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-caption text-neutral-700">
              {given.map((f, i) => (
                <React.Fragment key={f.label}>
                  {i > 0 && SEP}
                  <Fact label={f.label}>{f.value}</Fact>
                </React.Fragment>
              ))}
              {BAR}
              {v.verificationDocumentUrl ? (
                <button
                  type="button"
                  onClick={() => onPreviewPhoto?.(resolvePhotoUrl(v.verificationDocumentUrl!))}
                  className="font-semibold text-[#147D64] hover:underline"
                >
                  {tInbox("verificationCard.viewDocument")}
                </button>
              ) : (
                <span className="text-warning-700">
                  {tInbox("verificationCard.documentLabel")}: {tInbox("verificationCard.noDocument")}
                </span>
              )}
            </p>
            {missing.length > 0 && (
              <p className="text-caption text-warning-700">{tInbox("verificationCard.missing", { fields: missing.join(", ") })}</p>
            )}
            {v.verificationRejectionReason && (
              <p className="text-caption text-error-700 break-words">
                {tCollectors("card.previousRejectionReason")}: {v.verificationRejectionReason}
              </p>
            )}
          </div>
        </div>
      }
      actions={
        <>
          <button type="button" onClick={() => onReject(v.userId, v.user.fullName)} className={PILL_OUTLINE}>
            {tCollectors("card.reject")}
          </button>
          <InlineConfirm
            confirming={confirmApproveOpen}
            isConfirmPending={isSubmitting}
            message={tCollectors("confirmApprove", { name: v.user.fullName })}
            confirmLabel={tCollectors("confirm")}
            cancelLabel={tCollectors("cancel")}
            buttonSize="sm"
            buttonClassName="min-h-[36px] rounded-full"
            onConfirm={runApprove}
            onCancel={() => setConfirmApproveOpen(false)}
            triggerRef={approveTriggerRef}
            trigger={
              <Button
                ref={approveTriggerRef}
                variant="primary"
                size="sm"
                className="min-h-[36px] rounded-full bg-[#147D64] px-4 hover:bg-[#0F6550]"
                onClick={() => setConfirmApproveOpen(true)}
              >
                {tCollectors("card.approve")}
              </Button>
            }
          />
        </>
      }
    />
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
  onRejectUpdate: (target: { collectorId: string; requestId: string; collectorName: string }) => void;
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
    KNOWN_VEHICLES.has(vehicleType) ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0]) : vehicleType;
  const getRequestedFieldLabel = (key: string) =>
    KNOWN_REQUESTED_FIELDS.has(key)
      ? tCollectors(`requestedFields.${key}` as Parameters<typeof tCollectors>[0])
      : tCollectors("card.requestedFieldFallback", { field: key.replace(/([A-Z])/g, " $1").trim() });

  const formatFieldValue = (key: string, val: unknown): string => {
    if (val === null || val === undefined || val === "") return "";
    if (key === "vehicleType" && typeof val === "string") return getVehicleLabel(val);
    if (key === "serviceAreaRadiusKm" && typeof val === "number") return `${formatAdminNumber(val, locale)} ${tInbox("common.kmUnit")}`;
    return String(val).replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");
  };
  const readCurrentValue = (key: string): string => {
    if (key === "cityCorporation") return formatFieldValue(key, u.collector.cityCorporation);
    if (!currentProfile || !(key in currentProfile)) return "";
    return formatFieldValue(key, currentProfile[key as keyof typeof currentProfile]);
  };

  // Only the fields that really change, as old -> new.
  const changes = Object.entries(u.requestedChanges)
    .filter(([key]) => !["serviceAreaPlaceId", "serviceAreaLatitude", "serviceAreaLongitude"].includes(key))
    .map(([key, val]) => ({ key, label: getRequestedFieldLabel(key), from: readCurrentValue(key), to: formatFieldValue(key, val) }))
    .filter((c) => c.from !== c.to);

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
    <Row
      head={
        <div className="flex items-start gap-3">
          <Avatar src={resolveAvatarUrl(u.collector.avatarUrl)} name={u.collector.fullName} size="md" accent="collector" className="shrink-0" />
          <div className="min-w-0">
            <SlaBadge queue="profileUpdates" ageMinutes={item.ageMinutes} slaStatus={item.slaStatus} showQueueLabel={showQueueLabel} />
            <p className="mt-1 flex flex-wrap items-center gap-2">
              <Link href={personHref(u.collectorId, "COLLECTOR")} className={cn(LINK, "text-body-sm")}>{u.collector.fullName}</Link>
              <span className="text-caption text-neutral-500">{tCollectors("card.pendingProfileUpdate")}</span>
            </p>
            <p className="text-caption text-neutral-500">
              {[u.collector.email, u.collector.phone, formatAdminDateTime(u.createdAt, locale)].filter(Boolean).join(" · ")}
            </p>
            {changes.length === 0 ? (
              <p className="mt-1 text-caption text-neutral-600">{tCollectors("card.noVisibleChanges")}</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-caption text-neutral-700">
                {changes.map((c) => (
                  <li key={c.key} className="break-words">
                    <span className="text-neutral-500">{c.label}:</span>{" "}
                    {c.from && <span className="text-neutral-400 line-through">{c.from}</span>}
                    {c.from && <span className="text-neutral-400"> → </span>}
                    <span className="font-semibold text-neutral-900">{c.to || "-"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      }
      actions={
        <>
          <button
            type="button"
            disabled={isSubmitting}
            className={PILL_OUTLINE}
            onClick={() => {
              setConfirmApproveOpen(false);
              onRejectUpdate({ collectorId: u.collectorId, requestId: u.id, collectorName: u.collector.fullName });
            }}
          >
            {tCollectors("card.rejectUpdate")}
          </button>
          <InlineConfirm
            confirming={confirmApproveOpen}
            isConfirmPending={isSubmitting}
            message={tInbox("profileUpdateCard.confirmApprove", { name: u.collector.fullName })}
            confirmLabel={tCollectors("card.approveUpdate")}
            cancelLabel={tCollectors("cancel")}
            buttonSize="sm"
            buttonClassName="min-h-[36px] rounded-full"
            onConfirm={() => void runApprove()}
            onCancel={() => setConfirmApproveOpen(false)}
            triggerRef={approveRef}
            trigger={
              <Button
                ref={approveRef}
                variant="primary"
                size="sm"
                disabled={isSubmitting}
                className="min-h-[36px] rounded-full bg-[#147D64] px-4 hover:bg-[#0F6550]"
                onClick={() => setConfirmApproveOpen(true)}
              >
                {tCollectors("card.approveUpdate")}
              </Button>
            }
          />
        </>
      }
    />
  );
}
