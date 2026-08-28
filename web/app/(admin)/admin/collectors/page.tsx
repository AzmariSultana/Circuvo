"use client";

import * as React from "react";
import {
  getCollectors,
  verifyCollector,
  banCollector,
  reviewProfileUpdate,
  type CollectorWithUser,
} from "@/lib/api/admin";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { Input } from "@/components/Input";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { InlineConfirm } from "@/components/InlineConfirm";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Avatar } from "@/components/Avatar";
import { resolveAvatarUrl, type VerificationStatus } from "@/lib/api/users";
import { VEHICLE_TYPE_LABELS } from "@/lib/vehicleType";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { cn } from "@/lib/utils";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { Search, Users } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useTranslations } from "next-intl";

function PropertyItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-center gap-1.5 bg-neutral-50 p-4 rounded-xl border border-neutral-100 h-full min-w-0 min-h-[84px]">
      <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-500 truncate block">{label}</span>
      <span className="text-body-sm font-medium text-neutral-900 break-words [word-break:break-word] leading-snug">{value || "—"}</span>
    </div>
  );
}

type ConfirmKind = "APPROVE" | "BAN" | "UNBAN";

function CollectorCard({
  item,
  onApprove,
  onReject,
  onBanToggle,
  onApproveUpdate,
  onRejectUpdate,
}: {
  item: CollectorWithUser;
  onApprove: (id: string) => Promise<void>;
  onReject: (id: string) => void;
  onBanToggle: (id: string, action: "BAN" | "UNBAN") => Promise<void>;
  onApproveUpdate?: (id: string, reqId: string) => Promise<void>;
  onRejectUpdate?: (id: string, reqId: string) => Promise<void>;
}) {
  const t = useTranslations("adminCollectors");
  const [pendingKind, setPendingKind] = React.useState<ConfirmKind | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const approveTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const banTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const isBanned = !!item.user.isBanned;

  const runApprove = async () => {
    setIsSubmitting(true);
    try {
      await onApprove(item.user.id);
    } finally {
      setIsSubmitting(false);
      setPendingKind(null);
    }
  };

  const runBanToggle = async () => {
    setIsSubmitting(true);
    try {
      await onBanToggle(item.user.id, isBanned ? "UNBAN" : "BAN");
    } finally {
      setIsSubmitting(false);
      setPendingKind(null);
    }
  };

  return (
    <Card
      className={cn(
        "flex flex-col p-0 bg-white shadow-sm rounded-2xl overflow-hidden border-2",
        isBanned
          ? "border-error-200"
          : item.verificationStatus === "APPROVED"
            ? "border-emerald-100"
            : item.verificationStatus === "REJECTED"
              ? "border-red-100"
              : "border-amber-100",
      )}
    >
      <div
        className={cn(
          "border-b px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4",
          isBanned
            ? "bg-error-50/60 border-error-100"
            : item.verificationStatus === "APPROVED"
              ? "bg-emerald-50/50 border-emerald-100"
              : item.verificationStatus === "REJECTED"
                ? "bg-red-50/50 border-red-100"
                : "bg-amber-50/50 border-amber-100",
        )}
      >
        <div className="flex items-start md:items-center gap-4 flex-1 min-w-0">
          <div className="shrink-0">
            <Avatar src={resolveAvatarUrl(item.user.avatarUrl)} name={item.user.fullName} size="lg" accent="admin" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="text-h4 font-bold text-neutral-900 break-words break-all sm:break-words">{item.user.fullName}</h3>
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
              {item.user.phone && (
                <>
                  <span className="text-neutral-300 shrink-0">•</span>
                  <span className="break-words">{item.user.phone}</span>
                </>
              )}
            </div>
            {item.verificationRejectionReason && (
              <div className="mt-2 text-body-sm text-error-700 bg-error-50 p-2.5 rounded-lg border border-error-100 max-w-lg break-words">
                <strong className="font-semibold block mb-0.5">{t("card.previousRejectionReason")}</strong>
                {item.verificationRejectionReason}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 w-full md:w-auto mt-2 md:mt-0">
          {item.verificationStatus === "PENDING" ? (
            <>
              <Button variant="secondary" className="bg-white" onClick={() => onReject(item.user.id)}>
                {t("card.reject")}
              </Button>
              <InlineConfirm
                confirming={pendingKind === "APPROVE"}
                isConfirmPending={isSubmitting}
                message={t("confirmApprove", { name: item.user.fullName })}
                confirmLabel={t("confirm")}
                cancelLabel={t("cancel")}
                onConfirm={runApprove}
                onCancel={() => setPendingKind(null)}
                triggerRef={approveTriggerRef}
                trigger={
                  <Button ref={approveTriggerRef} variant="primary" onClick={() => setPendingKind("APPROVE")}>
                    {t("card.approve")}
                  </Button>
                }
              />
            </>
          ) : (
            <Button
              variant="secondary"
              className="bg-white"
              onClick={() => (item.verificationStatus === "APPROVED" ? onReject(item.user.id) : runApprove())}
            >
              {item.verificationStatus === "APPROVED" ? t("card.revokeApproval") : t("card.approveNow")}
            </Button>
          )}
          <InlineConfirm
            confirming={pendingKind === "BAN" || pendingKind === "UNBAN"}
            isConfirmPending={isSubmitting}
            message={isBanned ? t("confirmUnban", { name: item.user.fullName }) : t("confirmBan", { name: item.user.fullName })}
            confirmLabel={t("confirm")}
            cancelLabel={t("cancel")}
            onConfirm={runBanToggle}
            onCancel={() => setPendingKind(null)}
            triggerRef={banTriggerRef}
            trigger={
              <Button ref={banTriggerRef} variant="destructive" onClick={() => setPendingKind(isBanned ? "UNBAN" : "BAN")}>
                {isBanned ? t("card.unban") : t("card.ban")}
              </Button>
            }
          />
        </div>
      </div>

      <div className="p-6 bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <PropertyItem
            label={t("card.vehicle")}
            value={`${VEHICLE_TYPE_LABELS[item.vehicleType as keyof typeof VEHICLE_TYPE_LABELS] || item.vehicleType} (${item.vehicleNumber})`}
          />
          <PropertyItem label={t("card.driverLicense")} value={item.licenseNumber} />
          <PropertyItem label={t("card.nidNumber")} value={item.nidNumber} />
          <PropertyItem label={t("card.serviceArea")} value={item.serviceArea} />
          {item.serviceAreaRadiusKm != null && (
            <PropertyItem label={t("card.serviceAreaRadius")} value={`${item.serviceAreaRadiusKm} km`} />
          )}
          {item.user.cityCorporation && <PropertyItem label="City Corporation" value={item.user.cityCorporation} />}
          <PropertyItem
            label={t("card.rating")}
            value={
              item.totalRatings > 0
                ? t("card.ratingValue", { value: item.averageRating?.toFixed(1) ?? "—", count: item.totalRatings })
                : t("card.noRatingsYet")
            }
          />
          {item.complaintCount > 0 && (
            <PropertyItem
              label={t("card.complaints")}
              value={<span className="text-error-700">{t("card.complaintsCount", { count: item.complaintCount })}</span>}
            />
          )}
        </div>

        {item.pendingProfileUpdate && (
          <div className="mt-6 border-t pt-6">
            <h4 className="text-body font-bold text-neutral-900 mb-4">Pending Profile Update</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-4">
              {Object.entries(item.pendingProfileUpdate.requestedChanges)
                .filter(([key]) => !["serviceAreaPlaceId", "serviceAreaLatitude", "serviceAreaLongitude"].includes(key))
                .map(([key, val]) => {
                let displayVal = String(val);
                if (key === "vehicleType" && typeof val === "string") {
                  displayVal = VEHICLE_TYPE_LABELS[val as keyof typeof VEHICLE_TYPE_LABELS] || val;
                }
                return (
                  <PropertyItem key={key} label={`Requested ${key.replace(/([A-Z])/g, ' $1').trim()}`} value={<span className="text-primary-700 font-semibold">{displayVal}</span>} />
                );
              })}
            </div>
            <div className="flex gap-3">
              <Button variant="primary" onClick={() => void onApproveUpdate?.(item.user.id, item.pendingProfileUpdate!.id)}>
                Approve Update
              </Button>
              <Button variant="secondary" onClick={() => void onRejectUpdate?.(item.user.id, item.pendingProfileUpdate!.id)}>
                Reject Update
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function AdminCollectorsPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminCollectors");

  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | VerificationStatus>("ALL");
  const [bannedFilter, setBannedFilter] = React.useState<"ALL" | "BANNED" | "ACTIVE">("ALL");

  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [rejectCollectorId, setRejectCollectorId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");

  const fetchPage = React.useCallback(
    (cursor: string | undefined) =>
      getCollectors({
        cursor,
        search: search || undefined,
        verificationStatus: statusFilter === "ALL" ? undefined : statusFilter,
        isBanned: bannedFilter === "ALL" ? undefined : bannedFilter === "BANNED",
      }),
    [search, statusFilter, bannedFilter],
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
  } = useCursorPagination(fetchPage, { pollIntervalMs: 30000 });

  const isLoading = isAuthLoading || isInitialLoading;
  const error = actionError ?? (loadError ? t("errors.loadFailed") : null);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
  };

  const handleApprove = async (id: string) => {
    setActionError(null);
    try {
      await verifyCollector(id, "APPROVE");
      setSuccessMsg(t("messages.collectorApproved"));
      void reload();
    } catch (err: any) {
      setActionError(err.message || t("errors.updateCollectorFailed"));
    }
  };

  const handleBanToggle = async (id: string, action: "BAN" | "UNBAN") => {
    setActionError(null);
    try {
      const { user: updated } = await banCollector(id, action);
      setCollectors((prev) =>
        prev.map((c) =>
          c.user.id === id ? { ...c, user: { ...c.user, isBanned: updated.isBanned, bannedAt: updated.bannedAt } } : c,
        ),
      );
      setSuccessMsg(action === "BAN" ? t("messages.collectorBanned") : t("messages.collectorUnbanned"));
    } catch (err: any) {
      setActionError(err.message || t("errors.banFailed"));
      throw err;
    }
  };

  const handleApproveUpdate = async (id: string, reqId: string) => {
    setActionError(null);
    try {
      await reviewProfileUpdate(id, reqId, "APPROVE");
      setSuccessMsg("Profile update approved successfully.");
      void reload();
    } catch (err: any) {
      setActionError(err.message || "Failed to approve profile update.");
    }
  };

  const handleRejectUpdate = async (id: string, reqId: string) => {
    setActionError(null);
    try {
      await reviewProfileUpdate(id, reqId, "REJECT");
      setSuccessMsg("Profile update rejected successfully.");
      void reload();
    } catch (err: any) {
      setActionError(err.message || "Failed to reject profile update.");
    }
  };

  const submitRejection = async () => {
    if (!rejectCollectorId) return;
    try {
      await verifyCollector(rejectCollectorId, "REJECT", rejectReason.trim() || undefined);
      setSuccessMsg(t("messages.collectorRejected"));
      void reload();
    } catch (err: any) {
      setActionError(err.message || t("errors.rejectCollectorFailed"));
    } finally {
      setRejectCollectorId(null);
      setRejectReason("");
    }
  };

  if (isAuthLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }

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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />

      {successMsg && (
        <div className="mb-6 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title={t("actionFailed")} className="mb-6">{error}</ErrorBanner>}

      <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-3 mb-8">
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("filters.searchPlaceholder")}
          icon={<Search className="w-4 h-4 text-neutral-400" />}
          wrapperClassName="min-w-[220px] flex-1 max-w-sm"
          aria-label={t("filters.searchPlaceholder")}
        />
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(v) => setStatusFilter(v as typeof statusFilter)}
          active={statusFilter !== "ALL"}
        />
        <FilterPillSelect
          label={t("filters.bannedLabel")}
          value={bannedFilter}
          options={bannedOptions}
          onChange={(v) => setBannedFilter(v as typeof bannedFilter)}
          active={bannedFilter !== "ALL"}
        />
        <Button type="submit" variant="secondary" size="sm">
          {t("filters.apply")}
        </Button>
      </form>

      {isLoading ? (
        <div className="p-8 text-center text-neutral-500">{t("loading")}</div>
      ) : collectors.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
          <Users className="w-12 h-12 text-neutral-400 mb-4" />
          <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
          <p className="text-body-sm text-neutral-500 mt-1">{t("empty.description")}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {collectors.map((item) => (
            <CollectorCard
              key={item.user.id}
              item={item}
              onApprove={handleApprove}
              onReject={setRejectCollectorId}
              onBanToggle={handleBanToggle}
              onApproveUpdate={handleApproveUpdate}
              onRejectUpdate={handleRejectUpdate}
            />
          ))}
          {hasMore && (
            <div className="flex justify-center mt-2">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </div>
      )}

      <Modal isOpen={rejectCollectorId !== null} onClose={() => setRejectCollectorId(null)} title={t("rejectModal.title")}>
        <div className="flex flex-col gap-4">
          <p className="text-body-sm text-neutral-600">{t("rejectModal.description")}</p>
          <Input
            label={t("rejectModal.reasonLabel")}
            placeholder={t("rejectModal.reasonPlaceholder")}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex gap-3 justify-end mt-4">
            <Button variant="secondary" onClick={() => setRejectCollectorId(null)}>
              {t("rejectModal.cancel")}
            </Button>
            <Button variant="destructive" onClick={submitRejection}>
              {t("rejectModal.confirm")}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
