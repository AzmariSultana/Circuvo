"use client";

import * as React from "react";
import { getAllComplaints, updateComplaintStatus } from "@/lib/api/admin";
import type { Complaint } from "@/lib/api/complaints";
import { publicEnv } from "@/lib/env";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { PageContainer } from "@/components/PageContainer";
import { Megaphone, MessageSquare, Search } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";
import { usePickupStopReasonLabel, formatPickupStopReason } from "@/lib/pickupStatus";
import type { PickupStopReason } from "@/lib/api/pickups";

export default function AdminComplaintsPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminComplaints");
  const STOP_REASON_LABEL = usePickupStopReasonLabel();
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const [selectedComplaint, setSelectedComplaint] = React.useState<Complaint | null>(null);
  const [resolutionStatus, setResolutionStatus] = React.useState("RESOLVED");
  const [resolutionNotes, setResolutionNotes] = React.useState("");
  const [isUpdating, setIsUpdating] = React.useState(false);

  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const fetchPage = React.useCallback(
    (cursor: string | undefined) =>
      getAllComplaints({ cursor, status: statusFilter === "ALL" ? undefined : statusFilter, search: search || undefined }),
    [search, statusFilter],
  );
  const {
    items: complaints,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { pollIntervalMs: 30000 });
  const isLoading = isInitialLoading;
  const error = actionError ?? (loadError ? t("errors.loadFailed") : null);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
  };

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    { value: "OPEN", label: t("statuses.OPEN") },
    { value: "IN_REVIEW", label: t("statuses.IN_REVIEW") },
    { value: "RESOLVED", label: t("statuses.RESOLVED") },
    { value: "DISMISSED", label: t("statuses.DISMISSED") },
  ];

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    setIsUpdating(true);
    setActionError(null);
    try {
      await updateComplaintStatus(selectedComplaint.id, resolutionStatus, resolutionNotes.trim() || undefined);
      setSuccessMsg(t("messages.updated"));
      setSelectedComplaint(null);
      void reload();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setActionError(err.message || t("errors.updateFailed"));
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusTone = (status: string) => {
    switch (status) {
      case "OPEN": return "warning";
      case "IN_REVIEW": return "info";
      case "RESOLVED": return "success";
      case "DISMISSED": return "info";
      default: return "info";
    }
  };

  if (isAuthLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }
  if (isLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader
        title={t("pageTitle")}
        subtitle={t("pageSubtitle")}
      />

      {successMsg && (
        <div className="mb-8 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title={t("actionFailed")} className="mb-8">{error}</ErrorBanner>}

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
          onChange={setStatusFilter}
          active={statusFilter !== "ALL"}
        />
        <Button type="submit" variant="secondary" size="sm">
          {t("filters.apply")}
        </Button>
      </form>

      {complaints.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
          <MessageSquare className="w-12 h-12 text-neutral-400 mb-4" />
          <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
          <p className="text-body-sm text-neutral-500 mt-1">
            {t("empty.description")}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {complaints.map((c) => (
            <Card key={c.id} className="p-6 bg-white border border-neutral-100 shadow-sm rounded-2xl">
              <div className="flex flex-col lg:flex-row justify-between items-start gap-4 mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-body-sm font-medium text-neutral-500">
                      {t("card.idLabel", { id: c.id.slice(-6).toUpperCase() })}
                    </span>
                    <span className="text-body-sm text-neutral-400">•</span>
                    <span className="text-body-sm text-neutral-500">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                    <StatusPill tone={getStatusTone(c.status)}>
                      {t(`statuses.${c.status}` as any)}
                    </StatusPill>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("card.complainant")}</span>
                      <div className="text-body-sm font-medium text-neutral-900">{c.complainant?.fullName || t("card.unknown")}</div>
                      <div className="text-xs text-neutral-600">{c.complainant?.email}</div>
                    </div>

                    <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("card.pickupRequestAgainst")}</span>
                      <div className="text-body-sm font-medium text-neutral-900">
                        {c.pickupRequest && c.pickupRequestId && t("card.pickupLabel", { id: c.pickupRequestId.slice(-6).toUpperCase() })}
                        {!c.pickupRequest && t("card.generalComplaint")}
                      </div>
                      {c.againstUser && (
                        <div className="text-xs text-neutral-600 mt-1">
                          {t("card.against", { name: c.againstUser.fullName, email: c.againstUser.email })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mb-4">
                    <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("card.description")}</span>
                    <div className="text-body-sm text-neutral-700 bg-neutral-50 p-4 rounded-xl border border-neutral-100">
                      {c.description}
                      {c.photos && c.photos.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {c.photos.map((photoUrl, idx) => (
                            <a 
                              key={idx} 
                              href={photoUrl.startsWith('http') ? photoUrl : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${photoUrl}`} 
                              target="_blank" 
                              rel="noreferrer"
                            >
                              <img 
                                src={photoUrl.startsWith('http') ? photoUrl : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${photoUrl}`} 
                                alt={`Attachment ${idx + 1}`} 
                                className="h-24 w-24 object-cover rounded-md border border-neutral-200" 
                              />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {c.pickupRequest?.stopEvents && c.pickupRequest.stopEvents.length > 0 && (
                    <div className="mb-4">
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("card.collectorStopReasons")}</span>
                      <div className="flex flex-col gap-2">
                        {c.pickupRequest.stopEvents.map((event) => (
                          <div key={event.id} className="text-body-sm text-amber-900 bg-amber-50 p-4 rounded-xl border border-amber-100">
                            <p>
                              {formatPickupStopReason(
                                { reason: event.reason as PickupStopReason, customReason: event.customReason },
                                STOP_REASON_LABEL,
                              )}
                            </p>
                            <div className="text-xs text-amber-700 mt-1">
                              {t("card.stopReasonBy", {
                                name: event.collector.fullName,
                                date: new Date(event.createdAt).toLocaleString(),
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {c.resolutionNotes && (
                    <div className="mb-4">
                      <span className="text-xs font-semibold text-neutral-500 uppercase block mb-1">{t("card.resolutionNotes")}</span>
                      <p className="text-body-sm text-primary-800 bg-primary-50 p-4 rounded-xl border border-primary-100">
                        {c.resolutionNotes}
                      </p>
                      <div className="text-xs text-neutral-500 mt-1">
                        {t("card.resolvedBy", { name: c.resolvedByAdmin?.fullName ?? "", date: c.resolvedAt ? new Date(c.resolvedAt).toLocaleDateString() : "" })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="w-full lg:w-auto flex flex-col gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSelectedComplaint(c);
                      setResolutionStatus(c.status === "OPEN" ? "IN_REVIEW" : c.status);
                      setResolutionNotes(c.resolutionNotes || "");
                    }}
                  >
                    {t("card.updateStatus")}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
          {hasMore && (
            <div className="flex justify-center mt-2">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </div>
      )}

      <Modal isOpen={!!selectedComplaint} onClose={() => setSelectedComplaint(null)} title={t("modal.title")}>
        <form onSubmit={handleUpdateStatus} className="flex flex-col gap-4 mt-4">
          <div>
            <label htmlFor="status" className="block text-body-sm font-medium text-neutral-700 mb-1">
              {t("modal.statusLabel")}
            </label>
            <select
              id="status"
              className="w-full rounded-xl border-neutral-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
              value={resolutionStatus}
              onChange={(e) => setResolutionStatus(e.target.value)}
              disabled={isUpdating}
            >
              <option value="OPEN">{t("statuses.OPEN")}</option>
              <option value="IN_REVIEW">{t("statuses.IN_REVIEW")}</option>
              <option value="RESOLVED">{t("statuses.RESOLVED")}</option>
              <option value="DISMISSED">{t("statuses.DISMISSED")}</option>
            </select>
          </div>

          <div>
            <label htmlFor="notes" className="block text-body-sm font-medium text-neutral-700 mb-1">
              {t("modal.notesLabel")}
            </label>
            <textarea
              id="notes"
              rows={3}
              className="w-full rounded-xl border-neutral-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder={t("modal.notesPlaceholder")}
              disabled={isUpdating}
            />
            <p className="text-xs text-neutral-500 mt-1">
              {t("modal.notesHelper")}
            </p>
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <Button variant="secondary" type="button" onClick={() => setSelectedComplaint(null)} disabled={isUpdating}>
              {t("modal.cancel")}
            </Button>
            <Button variant="primary" type="submit" disabled={isUpdating}>
              {isUpdating ? t("modal.saving") : t("modal.save")}
            </Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
