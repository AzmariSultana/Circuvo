"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  resolveCashDispute,
  reviewProfileUpdate,
  updateComplaintStatus,
  updateWasteAnalysisReview,
  verifyCollector,
  type AdminCashDisputeAction,
  type AdminInboxCashDisputeItem,
  type AdminInboxWasteReviewItem,
} from "@/lib/api/admin";
import type { ComplaintStatus } from "@/lib/api/complaints";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber, shortOrderCode } from "@/lib/orderNumber";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import {
  formatAdminDateTime,
  formatAdminNumber,
  formatCurrencyBdt,
  resolvePhotoUrl,
} from "../../_lib/format";
import type { ComplaintCardRecord } from "./InboxQueueCards";

function ComplaintStatusForm({
  complaint,
  onClose,
  onSuccess,
}: {
  complaint: ComplaintCardRecord;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tComplaints = useTranslations("adminComplaints");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [status, setStatus] = React.useState<ComplaintStatus>(
    complaint.status === "OPEN" ? "IN_REVIEW" : complaint.status,
  );
  const [notes, setNotes] = React.useState(complaint.resolutionNotes ?? "");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateComplaintStatus(complaint.id, status, notes.trim() || undefined);
      onSuccess(tComplaints("messages.updated"));
      onClose();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, tComplaints("errors.updateFailed")));
    } finally {
      setIsSaving(false);
    }
  };

  const STATUSES: ComplaintStatus[] = ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"];
  const needsNotes = status === "RESOLVED" || status === "DISMISSED";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-caption text-neutral-500">
        <span className="font-semibold text-neutral-800">{tComplaints("card.idLabel", { id: shortOrderCode(complaint.id) })}</span>
        {complaint.complainant && <> · {complaint.complainant.fullName}</>}
      </p>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <fieldset>
        <legend className="mb-1.5 text-body-sm font-semibold text-neutral-800">{tComplaints("modal.statusLabel")}</legend>
        <div className="inline-flex flex-wrap rounded-3xl border border-[#DFECE5] bg-white p-1">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={status === st}
              disabled={isSaving}
              onClick={() => setStatus(st)}
              className={cn(
                "inline-flex min-h-[34px] items-center rounded-full px-3.5 text-body-sm font-semibold transition-colors",
                status === st ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
              )}
            >
              {tComplaints(`statuses.${st}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="inbox-complaint-notes" className="mb-1.5 block text-body-sm font-semibold text-neutral-800">
          {tComplaints("modal.notesLabel")}
        </label>
        <textarea
          id="inbox-complaint-notes"
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={tComplaints("modal.notesPlaceholder")}
          disabled={isSaving}
          className="w-full resize-none rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
        />
        <p className={cn("mt-1 text-caption", needsNotes ? "text-neutral-600" : "text-neutral-500")}>{tComplaints("modal.notesHelper")}</p>
      </div>

      <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
        <button
          type="button"
          disabled={isSaving}
          onClick={onClose}
          className="inline-flex min-h-[40px] items-center rounded-full border border-neutral-200 bg-white px-5 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
        >
          {tComplaints("modal.cancel")}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex min-h-[40px] items-center rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white hover:bg-[#0F6550] disabled:opacity-50"
        >
          {isSaving ? tComplaints("modal.saving") : tComplaints("modal.save")}
        </button>
      </div>
    </form>
  );
}

export function ComplaintStatusModal({
  complaint,
  onClose,
  onSuccess,
}: {
  complaint: ComplaintCardRecord | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tComplaints = useTranslations("adminComplaints");

  return (
    <Modal
      isOpen={complaint !== null}
      onClose={onClose}
      title={tComplaints("modal.title")}
      maxWidthClassName="max-w-lg"
    >
      {complaint && (
        <ComplaintStatusForm
          key={complaint.id}
          complaint={complaint}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function CashDisputeForm({
  dispute,
  onClose,
  onSuccess,
}: {
  dispute: AdminInboxCashDisputeItem["data"];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const locale = useLocale();
  const tPayments = useTranslations("adminPayments");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [action, setAction] = React.useState<AdminCashDisputeAction>("MARK_PAID");
  const [reason, setReason] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const formattedAmount = formatCurrencyBdt(
    dispute.amount,
    locale,
    Number.isInteger(dispute.amount) ? 0 : 2,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await resolveCashDispute(dispute.id, action, reason.trim() || undefined);
      onSuccess(
        action === "MARK_PAID"
          ? tPayments("messages.disputeMarkedPaid")
          : tPayments("messages.disputeReopened"),
      );
      onClose();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, tPayments("errors.resolveFailed")));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 flex flex-col gap-1 text-body-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-neutral-900">
            {dispute.pickupId
              ? orderNumber(dispute.pickupId)
              : orderNumber(dispute.id)}
          </span>
          <span className="tabular-nums font-bold text-neutral-900">
            {formattedAmount}
          </span>
        </div>
        <p className="text-caption text-neutral-700">
          {tPayments("disputeModal.partiesSummary", {
            household: dispute.customer.fullName,
            collector: dispute.payer.fullName,
          })}
        </p>
        <p className="text-caption font-semibold text-error-700">
          {tPayments("disputeModal.rejectionSummary", {
            count: dispute.cashRejectionCount,
            date: dispute.cashDisputedAt
              ? formatAdminDateTime(dispute.cashDisputedAt, locale)
              : "-",
          })}
        </p>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-body-sm font-semibold text-neutral-900 mb-1">
          {tPayments("disputeModal.decisionLabel")}
        </legend>
        {(["MARK_PAID", "REOPEN"] as const).map((option) => (
          <label
            key={option}
            className={cn(
              "flex min-h-[48px] items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors",
              action === option
                ? "border-[#147D64] bg-[#F4FBF7]"
                : "border-neutral-200 bg-white hover:bg-neutral-50",
            )}
          >
            <input
              type="radio"
              name="inboxDisputeAction"
              value={option}
              checked={action === option}
              onChange={() => setAction(option)}
              disabled={isSaving}
              className="mt-1 h-4 w-4 text-[#147D64] focus:ring-[#147D64]"
            />
            <div className="min-w-0">
              <div className="text-body-sm font-semibold text-neutral-900">
                {option === "MARK_PAID"
                  ? tPayments("disputeModal.markPaidLabel")
                  : tPayments("disputeModal.reopenLabel")}
              </div>
              <p className="text-caption text-neutral-600 mt-1">
                {option === "MARK_PAID"
                  ? tPayments("disputeModal.markPaidHint")
                  : tPayments("disputeModal.reopenHint")}
              </p>
            </div>
          </label>
        ))}
      </fieldset>

      <div>
        <label htmlFor="inbox-dispute-reason" className="block text-body-sm font-medium text-neutral-800 mb-1">
          {tPayments("disputeModal.reasonLabel")}
        </label>
        <textarea
          id="inbox-dispute-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={tPayments("disputeModal.reasonPlaceholder")}
          disabled={isSaving}
          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSaving}
          onClick={onClose}
          className="min-h-[40px] rounded-full bg-white"
        >
          {tPayments("disputeModal.cancel")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isSaving}
          className="min-h-[40px] rounded-full bg-[#147D64] hover:bg-[#0F6550]"
        >
          {isSaving ? tPayments("disputeModal.submitting") : tPayments("disputeModal.submit")}
        </Button>
      </div>
    </form>
  );
}

export function CashDisputeModal({
  dispute,
  onClose,
  onSuccess,
}: {
  dispute: AdminInboxCashDisputeItem["data"] | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tPayments = useTranslations("adminPayments");

  return (
    <Modal
      isOpen={dispute !== null}
      onClose={onClose}
      title={tPayments("disputeModal.title")}
      maxWidthClassName="max-w-lg"
    >
      {dispute && (
        <CashDisputeForm
          key={dispute.id}
          dispute={dispute}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function WasteReviewForm({
  report,
  onClose,
  onSuccess,
}: {
  report: AdminInboxWasteReviewItem["data"];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const locale = useLocale();
  const tInbox = useTranslations("adminInbox");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [decision, setDecision] = React.useState<"REVIEWED" | "DISMISSED">("REVIEWED");
  const [notes, setNotes] = React.useState(report.reviewNotes ?? "");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const suggestedCategoryLabel =
    report.suggestedCategory && isWasteCategory(report.suggestedCategory)
      ? tWaste(`${report.suggestedCategory}.label`)
      : report.suggestedCategory;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const { deleted } = await updateWasteAnalysisReview(
        report.id,
        decision,
        notes.trim() || undefined,
      );
      onSuccess(deleted ? tInbox("messages.wasteDismissed") : tInbox("messages.wasteReviewed"));
      onClose();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, tInbox("errors.wasteReviewFailed")));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 flex flex-col gap-2 text-body-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-neutral-900">
            {tInbox("wasteCard.idLabel", { id: shortOrderCode(report.id) })}
          </span>
          {report.pickupRequest && (
            <Link
              href={`/admin/pickups?id=${encodeURIComponent(report.pickupRequest.id)}`}
              className="text-caption font-semibold text-[#147D64] hover:underline inline-flex items-center gap-1"
            >
              <span>{orderNumber(report.pickupRequest.id)}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-caption text-neutral-700">
          <span>{report.requester.fullName}</span>
          {suggestedCategoryLabel && (
            <span>
              {tInbox("wasteCard.suggested", { category: suggestedCategoryLabel })}
            </span>
          )}
          {report.confidence !== null && (
            <span className="tabular-nums">
              {tInbox("wasteCard.confidencePercent", {
                value: formatAdminNumber(Math.round(report.confidence * 100), locale),
              })}
            </span>
          )}
        </div>

        {report.reviewReason && (
          <p className="text-caption font-medium text-warning-700">{report.reviewReason}</p>
        )}
        {report.aiSummary && <p className="text-caption text-neutral-800">{report.aiSummary}</p>}
      </div>

      {report.photoUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {report.photoUrls.map((photoUrl, idx) => {
            const fullUrl = resolvePhotoUrl(photoUrl);
            return (
              <a
                key={idx}
                href={fullUrl}
                target="_blank"
                rel="noreferrer"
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
              </a>
            );
          })}
        </div>
      )}

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <div>
        <label htmlFor="waste-decision" className="block text-body-sm font-medium text-neutral-800 mb-1">
          {tInbox("wasteModal.decisionLabel")}
        </label>
        <select
          id="waste-decision"
          value={decision}
          onChange={(e) => setDecision(e.target.value as "REVIEWED" | "DISMISSED")}
          disabled={isSaving}
          className="min-h-[48px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-body text-neutral-900 focus:border-primary-500 focus:outline-none"
        >
          <option value="REVIEWED">{tInbox("wasteModal.decisionReviewed")}</option>
          <option value="DISMISSED">{tInbox("wasteModal.decisionDismissed")}</option>
        </select>
        {decision === "DISMISSED" && (
          <p className="text-caption font-medium text-error-700 mt-1">
            {tInbox("wasteModal.dismissWarning")}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="waste-notes" className="block text-body-sm font-medium text-neutral-800 mb-1">
          {tInbox("wasteModal.notesLabel")}
        </label>
        <textarea
          id="waste-notes"
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={tInbox("wasteModal.notesPlaceholder")}
          disabled={isSaving}
          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSaving}
          onClick={onClose}
          className="min-h-[40px] rounded-full bg-white"
        >
          {tInbox("wasteModal.cancel")}
        </Button>
        <Button
          type="submit"
          variant={decision === "DISMISSED" ? "destructive" : "primary"}
          disabled={isSaving}
          className={cn(
            "min-h-[48px]",
            decision !== "DISMISSED" && "bg-[#147D64] hover:bg-[#0F6550]",
          )}
        >
          {isSaving ? tInbox("wasteModal.saving") : tInbox("wasteModal.save")}
        </Button>
      </div>
    </form>
  );
}

export function WasteReviewModal({
  report,
  onClose,
  onSuccess,
}: {
  report: AdminInboxWasteReviewItem["data"] | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tInbox = useTranslations("adminInbox");

  return (
    <Modal
      isOpen={report !== null}
      onClose={onClose}
      title={tInbox("wasteModal.title")}
      maxWidthClassName="max-w-xl"
    >
      {report && (
        <WasteReviewForm
          key={report.id}
          report={report}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function VerificationRejectForm({
  target,
  onClose,
  onSuccess,
}: {
  target: { userId: string; fullName: string };
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tCollectors = useTranslations("adminCollectors");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [reason, setReason] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await verifyCollector(target.userId, "REJECT", reason.trim() || undefined);
      onSuccess(tCollectors("messages.collectorRejected"));
      onClose();
    } catch (err: unknown) {
      setError(
        resolveApiError(err, tErrors, tFields, tCollectors("errors.rejectCollectorFailed")),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-body-sm text-neutral-700">
        {tCollectors("rejectModal.description")} ({target.fullName})
      </p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Input
        label={tCollectors("rejectModal.reasonLabel")}
        placeholder={tCollectors("rejectModal.reasonPlaceholder")}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={isSaving}
        className="min-h-[48px]"
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSaving}
          onClick={onClose}
          className="min-h-[40px] rounded-full bg-white"
        >
          {tCollectors("rejectModal.cancel")}
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={isSaving || reason.trim().length < 3}
          className="min-h-[48px]"
        >
          {tCollectors("rejectModal.confirm")}
        </Button>
      </div>
    </form>
  );
}

export function VerificationRejectModal({
  target,
  onClose,
  onSuccess,
}: {
  target: { userId: string; fullName: string } | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tCollectors = useTranslations("adminCollectors");

  return (
    <Modal
      isOpen={target !== null}
      onClose={onClose}
      title={tCollectors("rejectModal.title")}
      maxWidthClassName="max-w-md"
    >
      {target && (
        <VerificationRejectForm
          key={target.userId}
          target={target}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

export type ProfileUpdateRejectTarget = {
  collectorId: string;
  requestId: string;
  collectorName: string;
};

function ProfileUpdateRejectForm({
  target,
  onClose,
  onSuccess,
}: {
  target: ProfileUpdateRejectTarget;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tInbox = useTranslations("adminInbox");
  const tCollectors = useTranslations("adminCollectors");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [reason, setReason] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await reviewProfileUpdate(
        target.collectorId,
        target.requestId,
        "REJECT",
        reason.trim() || undefined,
      );
      onSuccess(tCollectors("messages.profileUpdateRejected"));
      onClose();
    } catch (err: unknown) {
      setError(
        resolveApiError(err, tErrors, tFields, tCollectors("errors.rejectProfileUpdateFailed")),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-body-sm text-neutral-700">
        {tInbox("profileUpdateRejectModal.description", { name: target.collectorName })}
      </p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <Input
        label={tInbox("profileUpdateRejectModal.reasonLabel")}
        placeholder={tInbox("profileUpdateRejectModal.reasonPlaceholder")}
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
        disabled={isSaving}
        className="min-h-[48px]"
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSaving}
          onClick={onClose}
          className="min-h-[40px] rounded-full bg-white"
        >
          {tInbox("profileUpdateRejectModal.cancel")}
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={isSaving || reason.trim().length < 3}
          className="min-h-[48px]"
        >
          {isSaving
            ? tInbox("profileUpdateRejectModal.submitting")
            : tInbox("profileUpdateRejectModal.confirm")}
        </Button>
      </div>
    </form>
  );
}

export function ProfileUpdateRejectModal({
  target,
  onClose,
  onSuccess,
}: {
  target: ProfileUpdateRejectTarget | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const tInbox = useTranslations("adminInbox");

  return (
    <Modal
      isOpen={target !== null}
      onClose={onClose}
      title={tInbox("profileUpdateRejectModal.title")}
      maxWidthClassName="max-w-md"
    >
      {target && (
        <ProfileUpdateRejectForm
          key={`${target.collectorId}:${target.requestId}`}
          target={target}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

export function PhotoPreviewModal({
  previewUrl,
  onClose,
}: {
  previewUrl: string | null;
  onClose: () => void;
}) {
  const tInbox = useTranslations("adminInbox");

  return (
    <Modal
      isOpen={previewUrl !== null}
      onClose={onClose}
      title={tInbox("common.previewTitle")}
      maxWidthClassName="max-w-2xl"
    >
      {previewUrl && (
        <div className="relative w-full overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
          <Image
            src={previewUrl}
            alt={tInbox("common.previewAlt")}
            width={1000}
            height={750}
            unoptimized
            className="w-full h-auto max-h-[70vh] object-contain"
          />
        </div>
      )}
    </Modal>
  );
}
