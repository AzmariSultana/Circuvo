"use client";

import * as React from "react";
import { RefreshCw, Search, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  banCollector,
  getCollectors,
  reviewProfileUpdate,
  verifyCollector,
  type CollectorWithUser,
} from "@/lib/api/admin";
import { resolveAvatarUrl, type VerificationStatus } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { InlineConfirm } from "@/components/InlineConfirm";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import { formatAdminNumber, resolvePhotoUrl } from "../../_lib/format";
import {
  PhotoPreviewModal,
  ProfileUpdateRejectModal,
  type ProfileUpdateRejectTarget,
} from "../../inbox/_components/InboxActionModals";
import { BanReasonModal, type BanReasonTarget } from "./BanReasonModal";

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

function CollectorSearchBar({
  initialValue,
  placeholder,
  submitLabel,
  onSubmitSearch,
}: {
  initialValue: string;
  placeholder: string;
  submitLabel: string;
  onSubmitSearch: (value: string) => void;
}) {
  const [draft, setDraft] = React.useState(initialValue);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSearch(draft.trim());
      }}
      className="relative w-full sm:w-72"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
      />
      <button type="submit" className="sr-only">{submitLabel}</button>
    </form>
  );
}

function CollectorCard({
  item,
  locale,
  isSelected,
  onInspect,
  onApprove,
  onReject,
  onRequestBanToggle,
  onApproveUpdate,
  onRejectUpdate,
  onPreviewPhoto,
}: {
  item: CollectorWithUser;
  locale: string;
  isSelected: boolean;
  onInspect: (id: string) => void;
  onApprove: (id: string) => Promise<void>;
  onReject: (id: string) => void;
  onRequestBanToggle: (target: BanReasonTarget) => void;
  onApproveUpdate: (id: string, reqId: string) => Promise<void>;
  onRejectUpdate: (target: ProfileUpdateRejectTarget) => void;
  onPreviewPhoto: (url: string) => void;
}) {
  const t = useTranslations("adminCollectors");
  const [confirmApproveOpen, setConfirmApproveOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const approveTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const isBanned = !!item.user.isBanned;

  const getVehicleLabel = (vehicleType: string) =>
    KNOWN_VEHICLES.has(vehicleType) ? t(`vehicleTypes.${vehicleType}` as Parameters<typeof t>[0]) : vehicleType;

  const getRequestedFieldLabel = (key: string) => {
    if (KNOWN_REQUESTED_FIELDS.has(key)) {
      return t(`requestedFields.${key}` as Parameters<typeof t>[0]);
    }
    return t("card.requestedFieldFallback", { field: key.replace(/([A-Z])/g, " $1").trim() });
  };

  const runApprove = async () => {
    setIsSubmitting(true);
    try {
      await onApprove(item.user.id);
    } finally {
      setIsSubmitting(false);
      setConfirmApproveOpen(false);
    }
  };

  const status =
    item.verificationStatus === "APPROVED"
      ? { text: t("card.approved"), cls: "bg-[#EAF7F0] text-[#147D64]" }
      : item.verificationStatus === "REJECTED"
        ? { text: t("card.rejected"), cls: "bg-error-50 text-error-700" }
        : { text: t("card.pendingVerification"), cls: "bg-warning-50 text-warning-700" };

  const shortArea = (a: string | null | undefined) => (a ?? "").replace(/\\/g, "/").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");
  const meta = [
    item.vehicleNumber?.trim() ? `${getVehicleLabel(item.vehicleType)} · ${item.vehicleNumber}` : getVehicleLabel(item.vehicleType),
    item.serviceArea ? shortArea(item.serviceArea) : null,
    item.user.cityCorporation ?? null,
    item.serviceAreaRadiusKm != null ? `${formatAdminNumber(item.serviceAreaRadiusKm, locale)} ${t("card.kmUnit")}` : null,
  ].filter(Boolean);
  const facts = [
    t("card.pickupsShort", { count: item.completedPickups }),
    `${formatAdminNumber(item.currentStockKg, locale, 1)} ${t("card.kgUnit")}`,
    item.totalRatings > 0
      ? t("card.ratingValue", { value: formatAdminNumber(item.averageRating ?? 0, locale, 1), count: item.totalRatings })
      : t("card.noRatingsYet"),
  ];

  // Profile update: only the fields that really change, as old -> new.
  const currentValue = (key: string): string => {
    const map: Record<string, unknown> = {
      vehicleType: item.vehicleType,
      vehicleNumber: item.vehicleNumber,
      licenseNumber: item.licenseNumber,
      nidNumber: item.nidNumber,
      serviceArea: item.serviceArea,
      serviceAreaRadiusKm: item.serviceAreaRadiusKm,
      cityCorporation: item.user.cityCorporation,
    };
    const v = map[key];
    return v === null || v === undefined || v === "" ? "" : String(v);
  };
  const changes = item.pendingProfileUpdate
    ? Object.entries(item.pendingProfileUpdate.requestedChanges)
        .filter(([key]) => !["serviceAreaPlaceId", "serviceAreaLatitude", "serviceAreaLongitude"].includes(key))
        .map(([key, val]) => {
          const from = currentValue(key);
          const to = String(val ?? "");
          const show = (v: string) => (key === "vehicleType" ? getVehicleLabel(v) : key === "serviceArea" ? shortArea(v) : v);
          return { key, label: getRequestedFieldLabel(key), from: from ? show(from) : "", to: show(to), changed: from !== to };
        })
        .filter((c) => c.changed)
    : [];

  const pill = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors";

  return (
    <li className={cn("px-5 py-4 sm:px-6", isSelected && "bg-[#F4FBF7]")}>
      {/* The buttons wrap below the details when they don't fit (e.g. the approve confirmation), instead of squeezing them. */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3 lg:min-w-[18rem] lg:flex-1">
          <Avatar src={resolveAvatarUrl(item.user.avatarUrl)} name={item.user.fullName} size="md" accent="admin" className="shrink-0" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-body-sm font-semibold text-neutral-900">{item.user.fullName}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", status.cls)}>{status.text}</span>
              {isBanned && <span className="rounded-full bg-error-50 px-2 py-0.5 text-caption font-semibold text-error-700">{t("card.banned")}</span>}
              {item.complaintCount > 0 && (
                <span className="rounded-full bg-error-50 px-2 py-0.5 text-caption font-semibold text-error-700">
                  {t("card.complaintsCount", { count: item.complaintCount })}
                </span>
              )}
            </p>
            <p className="truncate text-caption text-neutral-500">{[item.user.email, item.user.phone].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-caption text-neutral-600">
              {meta.join(" · ")}
              <span className="text-neutral-300"> | </span>
              {facts.join(" · ")}
              <span className="text-neutral-300"> | </span>
              {item.verificationDocumentUrl ? (
                <button
                  type="button"
                  onClick={() => onPreviewPhoto(resolvePhotoUrl(item.verificationDocumentUrl!))}
                  className="font-semibold text-[#147D64] hover:underline"
                >
                  {t("card.viewDocument")}
                </button>
              ) : (
                <span className="text-neutral-400">{t("card.noDocument")}</span>
              )}
            </p>
            {item.verificationRejectionReason && (
              <p className="mt-1 text-caption text-error-700">
                {t("card.previousRejectionReason")}: {item.verificationRejectionReason}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-[52px] lg:ml-auto lg:pl-0">
          <button
            type="button"
            onClick={() => onInspect(item.user.id)}
            className={cn(pill, isSelected ? "bg-[#147D64] text-white" : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]")}
          >
            {t("card.viewDetails")}
          </button>
          {item.verificationStatus === "PENDING" && item.pendingProfileUpdate ? null : item.verificationStatus === "PENDING" ? (
            <>
              <button type="button" onClick={() => onReject(item.user.id)} className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}>
                {t("card.reject")}
              </button>
              <InlineConfirm
                confirming={confirmApproveOpen}
                isConfirmPending={isSubmitting}
                message={t("confirmApprove", { name: item.user.fullName })}
                confirmLabel={t("confirm")}
                cancelLabel={t("cancel")}
                buttonSize="sm"
                buttonClassName="min-h-[36px] rounded-full"
                onConfirm={runApprove}
                onCancel={() => setConfirmApproveOpen(false)}
                triggerRef={approveTriggerRef}
                trigger={
                  <Button ref={approveTriggerRef} variant="primary" size="sm" className="min-h-[36px] rounded-full bg-[#147D64] px-4 hover:bg-[#0F6550]" onClick={() => setConfirmApproveOpen(true)}>
                    {t("card.approve")}
                  </Button>
                }
              />
            </>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => (item.verificationStatus === "APPROVED" ? onReject(item.user.id) : void runApprove())}
              className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-50")}
            >
              {item.verificationStatus === "APPROVED" ? t("card.revokeApproval") : t("card.approveNow")}
            </button>
          )}
          <button
            type="button"
            onClick={() => onRequestBanToggle({ id: item.user.id, fullName: item.user.fullName, isBanned })}
            className={cn(pill, "px-3 text-error-700 hover:bg-error-50", isBanned && "text-neutral-700 hover:bg-neutral-50")}
          >
            {isBanned ? t("card.unban") : t("card.ban")}
          </button>
        </div>
      </div>

      {item.pendingProfileUpdate && (
        <div className="ml-[52px] mt-3 rounded-2xl bg-warning-50 px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-[12rem] flex-1">
              <p className="text-body-sm font-semibold text-warning-700">{t("card.pendingProfileUpdate")}</p>
              {changes.length === 0 ? (
                <p className="text-caption text-neutral-600">{t("card.noVisibleChanges")}</p>
              ) : (
                <ul className="mt-1 space-y-0.5 text-caption text-neutral-700">
                  {changes.map((c) => (
                    <li key={c.key}>
                      <span className="text-neutral-500">{c.label}:</span>{" "}
                      {c.from && <span className="text-neutral-400 line-through">{c.from}</span>}
                      {c.from && <span className="text-neutral-400"> → </span>}
                      <span className="font-semibold text-neutral-900">{c.to}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onRejectUpdate({ collectorId: item.user.id, requestId: item.pendingProfileUpdate!.id, collectorName: item.user.fullName })}
                className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
              >
                {t("card.rejectUpdate")}
              </button>
              <button
                type="button"
                onClick={() => void onApproveUpdate(item.user.id, item.pendingProfileUpdate!.id)}
                className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}
              >
                {t("card.approveUpdate")}
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

export function CollectorsTab({
  statusFilter,
  committedSearch,
  selectedId,
  onStatusChange,
  onSearchChange,
  onSelectPerson,
  onPersonMutated,
}: {
  statusFilter: "ALL" | VerificationStatus;
  committedSearch: string;
  selectedId: string | null;
  onStatusChange: (status: "ALL" | VerificationStatus) => void;
  onSearchChange: (search: string) => void;
  onSelectPerson: (id: string) => void;
  onPersonMutated: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("adminCollectors");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [bannedFilter, setBannedFilter] = React.useState<"ALL" | "BANNED" | "ACTIVE">("ALL");

  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [rejectCollectorId, setRejectCollectorId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [banTarget, setBanTarget] = React.useState<BanReasonTarget | null>(null);
  const [profileUpdateRejectTarget, setProfileUpdateRejectTarget] =
    React.useState<ProfileUpdateRejectTarget | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = React.useState<string | null>(null);

  const fetchPage = React.useCallback(
    (cursor: string | undefined) =>
      getCollectors({
        cursor,
        search: committedSearch || undefined,
        verificationStatus: statusFilter === "ALL" ? undefined : statusFilter,
        isBanned: bannedFilter === "ALL" ? undefined : bannedFilter === "BANNED",
      }),
    [committedSearch, statusFilter, bannedFilter],
  );

  const {
    items: collectors,
    setItems: setCollectors,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const error =
    actionError ??
    (loadError ? resolveApiError(loadError, tErrors, tFields, t("errors.loadFailed")) : null);

  const handleApprove = async (id: string) => {
    setActionError(null);
    setSuccessMsg(null);
    try {
      await verifyCollector(id, "APPROVE");
      setSuccessMsg(t("messages.collectorApproved"));
      onPersonMutated();
      void reload();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.updateCollectorFailed")));
    }
  };

  const handleBanToggle = async (id: string, action: "BAN" | "UNBAN", reason?: string) => {
    setActionError(null);
    setSuccessMsg(null);
    try {
      const { user: updated } = await banCollector(id, action, reason);
      setCollectors((prev) =>
        prev.map((c) =>
          c.user.id === id
            ? { ...c, user: { ...c.user, isBanned: updated.isBanned, bannedAt: updated.bannedAt } }
            : c,
        ),
      );
      setSuccessMsg(
        action === "BAN" ? t("messages.collectorBanned") : t("messages.collectorUnbanned"),
      );
      onPersonMutated();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.banFailed")));
      throw err;
    }
  };

  const handleApproveUpdate = async (id: string, reqId: string) => {
    setActionError(null);
    setSuccessMsg(null);
    try {
      await reviewProfileUpdate(id, reqId, "APPROVE");
      setSuccessMsg(t("messages.profileUpdateApproved"));
      onPersonMutated();
      void reload();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.approveProfileUpdateFailed")));
    }
  };

  const submitRejection = async () => {
    if (!rejectCollectorId) return;
    setActionError(null);
    setSuccessMsg(null);
    try {
      await verifyCollector(rejectCollectorId, "REJECT", rejectReason.trim() || undefined);
      setSuccessMsg(t("messages.collectorRejected"));
      onPersonMutated();
      void reload();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.rejectCollectorFailed")));
    } finally {
      setRejectCollectorId(null);
      setRejectReason("");
    }
  };

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    { value: "PENDING", label: t("filters.statusPending") },
    { value: "APPROVED", label: t("filters.statusApproved") },
    { value: "REJECTED", label: t("filters.statusRejected") },
  ];
  const bannedOptions = [
    { value: "ALL", label: t("filters.bannedAll") },
    { value: "ACTIVE", label: t("filters.activeOnly") },
    { value: "BANNED", label: t("filters.bannedOnly") },
  ];

  return (
    <>
      {successMsg && (
        <div role="status" className="mb-4 rounded-2xl bg-[#EAF7F0] px-4 py-2.5 text-body-sm font-semibold text-[#147D64]">
          {successMsg}
        </div>
      )}
      {error && (
        <ErrorBanner title={t("actionFailed")} className="mb-6">
          {error}
        </ErrorBanner>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <CollectorSearchBar
          key={committedSearch}
          initialValue={committedSearch}
          placeholder={t("filters.searchPlaceholder")}
          submitLabel={t("filters.apply")}
          onSubmitSearch={onSearchChange}
        />
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(v) => onStatusChange(v as typeof statusFilter)}
          active={statusFilter !== "ALL"}
        />
        <FilterPillSelect
          label={t("filters.bannedLabel")}
          value={bannedFilter}
          options={bannedOptions}
          onChange={(v) => setBannedFilter(v as typeof bannedFilter)}
          active={bannedFilter !== "ALL"}
        />
        <button
          type="button"
          onClick={() => reload()}
          disabled={isInitialLoading}
          aria-label={t("refresh")}
          title={t("refresh")}
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isInitialLoading && "animate-spin")} aria-hidden="true" />
        </button>
      </div>

      {isInitialLoading ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">{t("loading")}</div>
      ) : collectors.length === 0 ? (
        <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <div>
            <p className="text-body-sm font-semibold text-neutral-800">{t("empty.title")}</p>
            <p className="text-caption text-neutral-500">{t("empty.description")}</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <ul className="divide-y divide-neutral-100">
            {collectors.map((item) => (
              <CollectorCard
                key={item.user.id}
                item={item}
                locale={locale}
                isSelected={selectedId === item.user.id}
                onInspect={onSelectPerson}
                onApprove={handleApprove}
                onReject={setRejectCollectorId}
                onRequestBanToggle={setBanTarget}
                onApproveUpdate={handleApproveUpdate}
                onRejectUpdate={setProfileUpdateRejectTarget}
                onPreviewPhoto={setPreviewPhotoUrl}
              />
            ))}
          </ul>
          {hasMore && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
              >
                {isLoadingMore ? tCommon("loadingMore") : tCommon("showMore")}
              </button>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={rejectCollectorId !== null}
        onClose={() => {
          setRejectCollectorId(null);
          setRejectReason("");
        }}
        title={t("rejectModal.title")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-body-sm text-neutral-600">{t("rejectModal.description")}</p>
          <Input
            label={t("rejectModal.reasonLabel")}
            placeholder={t("rejectModal.reasonPlaceholder")}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="min-h-[48px]"
          />
          <div className="flex gap-3 justify-end mt-4">
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white"
              onClick={() => {
                setRejectCollectorId(null);
                setRejectReason("");
              }}
            >
              {t("rejectModal.cancel")}
            </Button>
            <Button variant="destructive" className="min-h-[48px]" onClick={submitRejection} disabled={rejectReason.trim().length < 3}>
              {t("rejectModal.confirm")}
            </Button>
          </div>
        </div>
      </Modal>

      <BanReasonModal
        target={banTarget}
        onClose={() => setBanTarget(null)}
        onConfirm={handleBanToggle}
      />

      <ProfileUpdateRejectModal
        target={profileUpdateRejectTarget}
        onClose={() => setProfileUpdateRejectTarget(null)}
        onSuccess={(msg) => {
          setSuccessMsg(msg);
          onPersonMutated();
          void reload();
        }}
      />

      <PhotoPreviewModal
        previewUrl={previewPhotoUrl}
        onClose={() => setPreviewPhotoUrl(null)}
      />
    </>
  );
}
