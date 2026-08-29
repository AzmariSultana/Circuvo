"use client";

import * as React from "react";
import { getMyComplaints, type Complaint } from "@/lib/api/complaints";
import { publicEnv } from "@/lib/env";
import { Card } from "./Card";
import { Button } from "./Button";
import { ErrorBanner } from "./ErrorBanner";
import { StatusPill } from "./StatusPill";
import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";
import { NewComplaintModal } from "./NewComplaintModal";
import { Megaphone, AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";

interface ComplaintsViewProps {
  limitedOptions?: boolean;
}

export function ComplaintsView({ limitedOptions = false }: ComplaintsViewProps) {
  const t = useTranslations("complaints.view");
  const { user } = useAuth();
  const [complaints, setComplaints] = React.useState<Complaint[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const fetchComplaints = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const { complaints: data } = await getMyComplaints();
      setComplaints(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || t("loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleSuccess = () => {
    setSuccessMsg(t("submitSuccess"));
    fetchComplaints();
    setTimeout(() => setSuccessMsg(null), 5000);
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

  if (isLoading) {
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }

  const filedByMe = complaints.filter((c) => c.complainantId === user?.id);
  const againstMe = complaints.filter((c) => c.againstUserId === user?.id && c.complainantId !== user?.id);

  const renderCard = (c: Complaint, isAgainstMe: boolean) => (
    <Card key={c.id} className={`p-6 ${isAgainstMe ? "border-amber-200" : ""}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <div className="text-body-sm font-medium text-neutral-500 mb-1">
            {t("complaintIdLabel")} <span className="text-neutral-900">{c.id.slice(-6).toUpperCase()}</span> • {new Date(c.createdAt).toLocaleDateString()}
          </div>
          <div className="text-body font-medium text-neutral-900">
            {c.pickupRequestId && t("pickupLabel", { id: c.pickupRequestId.slice(-6).toUpperCase() })}
            {!c.pickupRequestId && t("generalComplaint")}
          </div>
          {isAgainstMe && c.complainant && (
            <div className="mt-1 text-xs text-neutral-500">{t("filedBy", { name: c.complainant.fullName })}</div>
          )}
        </div>
        <StatusPill tone={getStatusTone(c.status)}>
          {t(`statuses.${c.status}` as any)}
        </StatusPill>
      </div>

      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-body-sm text-neutral-700 mb-4">
        {c.description}
        {c.photos && c.photos.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {c.photos.map((photoUrl, idx) => (
              <a
                key={idx}
                href={`${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${photoUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={`${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${photoUrl}`}
                  alt={`Attachment ${idx + 1}`}
                  className="h-24 w-24 object-cover rounded-md border border-neutral-200"
                />
              </a>
            ))}
          </div>
        )}
      </div>

      {c.resolutionNotes && (
        <div className="bg-primary-50 p-4 rounded-xl border border-primary-100 mt-4">
          <h4 className="text-body-sm font-semibold text-primary-900 mb-1">{t("adminResolution")}</h4>
          <p className="text-body-sm text-primary-800">{c.resolutionNotes}</p>
          {c.resolvedByAdmin && (
            <p className="text-xs text-primary-700/70 mt-1">
              {t("resolvedBy", {
                name: c.resolvedByAdmin.fullName,
                date: c.resolvedAt ? new Date(c.resolvedAt).toLocaleDateString() : "",
              })}
            </p>
          )}
        </div>
      )}
    </Card>
  );

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)} className="shrink-0">
          {t("fileComplaint")}
        </Button>
      </div>

      {successMsg && (
        <div className="mb-6 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}

      {error && <ErrorBanner title={t("failedToLoad")} className="mb-6">{error}</ErrorBanner>}

      {complaints.length === 0 ? (
        <Card className="max-w-3xl mx-auto w-full bg-white border border-neutral-200 shadow-lg rounded-2xl p-8 lg:p-10">
          <div className="flex flex-col items-center text-center py-4">
            <div className="h-16 w-16 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <AlertCircle className="h-10 w-10 text-neutral-400" />
            </div>
            <h2 className="text-h2 text-neutral-900 mb-2">{t("empty.title")}</h2>
            <p className="text-body text-neutral-600 mb-8 max-w-md mx-auto">
              {t("empty.description")}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-6 items-start">
          <div className="min-w-0">
            <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide mb-1">{t("filedByYouTitle")}</h2>
            <p className="text-[10px] text-[#64748B] mb-4">{t("filedByYouSubtitle")}</p>
            {filedByMe.length === 0 ? (
              <p className="text-body-sm text-neutral-500 bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-4">
                {t("noneFiledByYou")}
              </p>
            ) : (
              <div className="flex flex-col gap-4">{filedByMe.map((c) => renderCard(c, false))}</div>
            )}
          </div>

          <div className="min-w-0 lg:border-l lg:border-[#E2E8F0] lg:pl-6">
            <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide mb-1">{t("againstYouTitle")}</h2>
            <p className="text-[10px] text-[#64748B] mb-4">{t("againstYouSubtitle")}</p>
            {againstMe.length === 0 ? (
              <p className="text-body-sm text-neutral-500 bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-4">
                {t("noneAgainstYou")}
              </p>
            ) : (
              <div className="flex flex-col gap-4">{againstMe.map((c) => renderCard(c, true))}</div>
            )}
          </div>
        </div>
      )}

      <NewComplaintModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleSuccess}
        limitedOptions={limitedOptions}
      />
    </PageContainer>
  );
}
