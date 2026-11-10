"use client";

import * as React from "react";
import Image from "next/image";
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
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { InlineConfirm } from "@/components/InlineConfirm";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { StatusPill } from "@/components/StatusPill";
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
      className="flex flex-1 min-w-[220px] max-w-md items-center gap-2"
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        icon={<Search className="h-4 w-4 text-neutral-400" />}
        wrapperClassName="flex-1"
        className="min-h-[48px]"
      />
      <Button type="submit" variant="secondary" className="min-h-[48px] bg-white shrink-0">
        {submitLabel}
      </Button>
    </form>
  );
}

function PropertyItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-center gap-2 bg-neutral-50 p-4 rounded-xl border border-neutral-100 h-full min-w-0 min-h-[84px]">
      <span className="text-caption font-semibold uppercase text-neutral-500 truncate block">
        {label}
      </span>
      <span className="text-body-sm font-medium text-neutral-900 break-words [word-break:break-word] leading-snug">
        {value || "-"}
      </span>
    </div>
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
    KNOWN_VEHICLES.has(vehicleType)
      ? t(`vehicleTypes.${vehicleType}` as Parameters<typeof t>[0])
      : vehicleType;

  const getRequestedFieldLabel = (key: string) => {
    if (KNOWN_REQUESTED_FIELDS.has(key)) {
      return t(`requestedFields.${key}` as Parameters<typeof t>[0]);
    }
    return t("card.requestedFieldFallback", {
      field: key.replace(/([A-Z])/g, " $1").trim(),
    });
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

  return (
    <Card
      className={cn(
        "flex flex-col p-0 bg-white shadow-none rounded-xl overflow-hidden border",
        isSelected
          ? "border-role-admin-700 ring-1 ring-role-admin-500"
          : isBanned
            ? "border-error-500"
            : item.verificationStatus === "APPROVED"
              ? "border-neutral-200"
              : item.verificationStatus === "REJECTED"
                ? "border-error-500"
                : "border-warning-500",
      )}
    >
      <div
        className={cn(
          "border-b px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
          isBanned
            ? "bg-error-50 border-error-500"
            : item.verificationStatus === "APPROVED"
              ? "bg-neutral-50 border-neutral-200"
              : item.verificationStatus === "REJECTED"
                ? "bg-error-50 border-error-500"
                : "bg-warning-50 border-warning-500",
        )}
      >
        <div className="flex items-start md:items-center gap-4 flex-1 min-w-0">
          <div className="shrink-0">
            <Avatar
              src={resolveAvatarUrl(item.user.avatarUrl)}
              name={item.user.fullName}
              size="lg"
              accent="admin"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="text-h4 font-bold text-neutral-900 break-words">
                {item.user.fullName}
              </h3>
              <StatusPill
                tone={
                  item.verificationStatus === "APPROVED"
                    ? "success"
                    : item.verificationStatus === "REJECTED"
                      ? "error"
                      : "warning"
                }
              >
                {item.verificationStatus === "APPROVED"
                  ? t("card.approved")
                  : item.verificationStatus === "REJECTED"
                    ? t("card.rejected")
                    : t("card.pendingVerification")}
              </StatusPill>
              {isBanned && <StatusPill tone="error">{t("card.banned")}</StatusPill>}
            </div>
            <div className="text-body-sm text-neutral-600 flex flex-wrap gap-x-4 gap-y-1">
              <span className="break-all">{item.user.email}</span>
              {item.user.phone && <span className="break-words">{item.user.phone}</span>}
            </div>
            {item.verificationRejectionReason && (
              <div className="mt-2 text-body-sm text-error-700 bg-error-50 p-3 rounded-lg border border-error-500 max-w-lg break-words">
                <strong className="font-semibold block mb-1">
                  {t("card.previousRejectionReason")}
                </strong>
                {item.verificationRejectionReason}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 w-full lg:w-auto mt-2 lg:mt-0">
          <Button
            variant={isSelected ? "primary" : "secondary"}
            className={cn(
              "min-h-[48px]",
              isSelected ? "bg-role-admin-700 hover:bg-role-admin-900" : "bg-white",
            )}
            onClick={() => onInspect(item.user.id)}
          >
            {t("card.viewDetails")}
          </Button>

          {item.verificationStatus === "PENDING" ? (
            <>
              <Button
                variant="secondary"
                className="min-h-[48px] bg-white"
                onClick={() => onReject(item.user.id)}
              >
                {t("card.reject")}
              </Button>
              <InlineConfirm
                confirming={confirmApproveOpen}
                isConfirmPending={isSubmitting}
                message={t("confirmApprove", { name: item.user.fullName })}
                confirmLabel={t("confirm")}
                cancelLabel={t("cancel")}
                buttonSize="md"
                buttonClassName="min-h-[48px]"
                onConfirm={runApprove}
                onCancel={() => setConfirmApproveOpen(false)}
                triggerRef={approveTriggerRef}
                trigger={
                  <Button
                    ref={approveTriggerRef}
                    variant="primary"
                    className="min-h-[48px]"
                    onClick={() => setConfirmApproveOpen(true)}
                  >
                    {t("card.approve")}
                  </Button>
                }
              />
            </>
          ) : (
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white"
              disabled={isSubmitting}
              onClick={() =>
                item.verificationStatus === "APPROVED"
                  ? onReject(item.user.id)
                  : void runApprove()
              }
            >
              {item.verificationStatus === "APPROVED"
                ? t("card.revokeApproval")
                : t("card.approveNow")}
            </Button>
          )}

          <Button
            variant={isBanned ? "secondary" : "destructive"}
            className={cn("min-h-[48px]", isBanned && "bg-white")}
            onClick={() =>
              onRequestBanToggle({
                id: item.user.id,
                fullName: item.user.fullName,
                isBanned,
              })
            }
          >
            {isBanned ? t("card.unban") : t("card.ban")}
          </Button>
        </div>
      </div>

      <div className="p-6 bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <PropertyItem
            label={t("card.vehicle")}
            value={
              item.vehicleNumber?.trim()
                ? `${getVehicleLabel(item.vehicleType)} (${item.vehicleNumber})`
                : getVehicleLabel(item.vehicleType)
            }
          />
          <PropertyItem label={t("card.driverLicense")} value={item.licenseNumber} />
          <PropertyItem label={t("card.nidNumber")} value={item.nidNumber} />
          <PropertyItem label={t("card.serviceArea")} value={item.serviceArea} />
          {item.serviceAreaRadiusKm != null && (
            <PropertyItem
              label={t("card.serviceAreaRadius")}
              value={`${formatAdminNumber(item.serviceAreaRadiusKm, locale)} km`}
            />
          )}
          {item.user.cityCorporation && (
            <PropertyItem label={t("card.cityCorporation")} value={item.user.cityCorporation} />
          )}
          <PropertyItem
            label={t("card.completedPickups")}
            value={
              <span className="font-data tabular-nums">
                {formatAdminNumber(item.completedPickups, locale)}
              </span>
            }
          />
          <PropertyItem
            label={t("card.currentStockKg")}
            value={
              <span className="font-data tabular-nums">
                {`${formatAdminNumber(item.currentStockKg, locale, 1)} ${t("card.kgUnit")}`}
              </span>
            }
          />
          <PropertyItem
            label={t("card.verificationDocument")}
            value={
              item.verificationDocumentUrl ? (
                <button
                  type="button"
                  onClick={() => onPreviewPhoto(resolvePhotoUrl(item.verificationDocumentUrl!))}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-neutral-200 bg-white p-1.5 hover:bg-neutral-100 focus-visible:outline-none focus-visible:shadow-focus"
                >
                  <Image
                    src={resolvePhotoUrl(item.verificationDocumentUrl)}
                    alt={t("card.verificationDocument")}
                    width={48}
                    height={36}
                    unoptimized
                    className="h-9 w-12 rounded object-cover"
                  />
                  <span className="text-caption font-semibold text-role-admin-700 pr-1.5">
                    {t("card.viewDocument")}
                  </span>
                </button>
              ) : (
                <span className="text-neutral-500">{t("card.noDocument")}</span>
              )
            }
          />
          <PropertyItem
            label={t("card.rating")}
            value={
              item.totalRatings > 0
                ? t("card.ratingValue", {
                    value: formatAdminNumber(item.averageRating ?? 0, locale, 1),
                    count: item.totalRatings,
                  })
                : t("card.noRatingsYet")
            }
          />
          {item.complaintCount > 0 && (
            <PropertyItem
              label={t("card.complaints")}
              value={
                <span className="text-error-700">
                  {t("card.complaintsCount", { count: item.complaintCount })}
                </span>
              }
            />
          )}
        </div>

        {item.pendingProfileUpdate && (
          <div className="mt-6 border-t border-neutral-200 pt-6">
            <h4 className="text-body font-bold text-neutral-900 mb-4">
              {t("card.pendingProfileUpdate")}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-4">
              {Object.entries(item.pendingProfileUpdate.requestedChanges)
                .filter(
                  ([key]) =>
                    !["serviceAreaPlaceId", "serviceAreaLatitude", "serviceAreaLongitude"].includes(
                      key,
                    ),
                )
                .map(([key, val]) => {
                  const displayVal =
                    key === "vehicleType" && typeof val === "string"
                      ? getVehicleLabel(val)
                      : String(val);
                  return (
                    <PropertyItem
                      key={key}
                      label={getRequestedFieldLabel(key)}
                      value={<span className="text-primary-700 font-semibold">{displayVal}</span>}
                    />
                  );
                })}
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                className="min-h-[48px]"
                onClick={() => void onApproveUpdate(item.user.id, item.pendingProfileUpdate!.id)}
              >
                {t("card.approveUpdate")}
              </Button>
              <Button
                variant="secondary"
                className="min-h-[48px] bg-white"
                onClick={() =>
                  onRejectUpdate({
                    collectorId: item.user.id,
                    requestId: item.pendingProfileUpdate!.id,
                    collectorName: item.user.fullName,
                  })
                }
              >
                {t("card.rejectUpdate")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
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
        <div className="mb-6 p-4 bg-success-50 text-success-700 rounded-xl border border-success-500">
          {successMsg}
        </div>
      )}
      {error && (
        <ErrorBanner title={t("actionFailed")} className="mb-6">
          {error}
        </ErrorBanner>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-8">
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
        <Button
          variant="secondary"
          className="min-h-[48px] bg-white gap-2"
          onClick={() => reload()}
          disabled={isInitialLoading}
        >
          <RefreshCw
            className={cn("h-4 w-4", isInitialLoading && "animate-spin")}
            aria-hidden="true"
          />
          <span>{t("refresh")}</span>
        </Button>
      </div>

      {isInitialLoading ? (
        <div className="p-8 text-center text-neutral-600">{t("loading")}</div>
      ) : collectors.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-xl">
          <Users className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
          <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
          <p className="text-body-sm text-neutral-600 mt-1">{t("empty.description")}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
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
          {hasMore && (
            <div className="flex justify-center mt-2">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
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
            <Button variant="destructive" className="min-h-[48px]" onClick={submitRejection}>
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
