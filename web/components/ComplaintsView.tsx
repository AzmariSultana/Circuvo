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
import { cn } from "@/lib/utils";

interface ComplaintsViewProps {
  limitedOptions?: boolean;
  variant?: "default" | "user" | "collector";
}

export function ComplaintsView({ limitedOptions = false, variant = "default" }: ComplaintsViewProps) {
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
    if (variant === "user" || variant === "collector") {
      return (
        <PageContainer>
          <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
            <div className="bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm text-[12px] font-bold text-[#64748B]">{t("loading")}</div>
          </div>
        </PageContainer>
      );
    }
    return <div className="p-8 text-neutral-500">{t("loading")}</div>;
  }

  const filedByMe = complaints.filter((c) => c.complainantId === user?.id);
  const againstMe = complaints.filter((c) => c.againstUserId === user?.id && c.complainantId !== user?.id);

  const isCompact = variant === "user" || variant === "collector";
  const isCollector = variant === "collector";

  const renderCard = (c: Complaint, isAgainstMe: boolean) => (
    <Card
      key={c.id}
      className={
        isCompact
          ? `rounded-md border-[#E2E8F0] shadow-sm p-4 ${isAgainstMe ? "border-amber-200" : ""}`
          : `p-6 ${isAgainstMe ? "border-amber-200" : ""}`
      }
    >
      <div className={cn("flex flex-col md:flex-row justify-between items-start md:items-center gap-4", isCompact ? "mb-3" : "mb-4")}>
        <div>
          <div className={isCompact ? "text-[11px] font-bold text-[#64748B] mb-1" : "text-body-sm font-medium text-neutral-500 mb-1"}>
            {t("complaintIdLabel")} <span className={isCompact ? "text-[#0F172A]" : "text-neutral-900"}>{c.id.slice(-6).toUpperCase()}</span> • {new Date(c.createdAt).toLocaleDateString()}
          </div>
          <div className={isCompact ? "text-[13px] font-bold text-[#0F172A]" : "text-body font-medium text-neutral-900"}>
            {c.pickupRequestId && t("pickupLabel", { id: c.pickupRequestId.slice(-6).toUpperCase() })}
            {!c.pickupRequestId && t("generalComplaint")}
          </div>
          {isAgainstMe && c.complainant && (
            <div className={isCompact ? "mt-1 text-[10px] font-medium text-[#64748B]" : "mt-1 text-xs text-neutral-500"}>{t("filedBy", { name: c.complainant.fullName })}</div>
          )}
        </div>
        <StatusPill tone={getStatusTone(c.status)} className={isCompact ? "rounded text-[10px] px-2 py-0.5" : undefined}>
          {t(`statuses.${c.status}` as any)}
        </StatusPill>
      </div>

      <div className={isCompact ? "bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0] text-[12px] text-[#334155] mb-3" : "bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-body-sm text-neutral-700 mb-4"}>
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
        <div className={
          isCompact
            ? cn("p-3 rounded-md border mt-3", isCollector ? "bg-role-collector-50 border-role-collector-500/20" : "bg-primary-50 border-primary-100")
            : "bg-primary-50 p-4 rounded-xl border border-primary-100 mt-4"
        }>
          <h4 className={cn(
            isCompact ? "text-[11px] font-bold mb-1" : "text-body-sm font-semibold mb-1",
            isCollector ? "text-role-collector-900" : "text-primary-900",
          )}>{t("adminResolution")}</h4>
          <p className={cn(
            isCompact ? "text-[12px]" : "text-body-sm",
            isCollector ? "text-role-collector-700" : "text-primary-800",
          )}>{c.resolutionNotes}</p>
          {c.resolvedByAdmin && (
            <p className={cn("text-xs mt-1", isCollector ? "text-role-collector-700/70" : "text-primary-700/70")}>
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
    <PageContainer className={isCompact ? undefined : "py-8"}>
      {isCompact ? (
        <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
          <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2 gap-4">
            <div>
              <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("title")}</h1>
              <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
            </div>
            <Button
              variant="primary"
              onClick={() => setIsModalOpen(true)}
              className={cn("shrink-0", isCollector && "bg-role-collector-500 hover:bg-role-collector-700 text-white border-0")}
            >
              {t("fileComplaint")}
            </Button>
          </div>

          {successMsg && (
            <div className="p-3 bg-success-50 text-success-700 text-[12px] font-bold rounded-md border border-success-700/20">
              {successMsg}
            </div>
          )}

          {error && <ErrorBanner title={t("failedToLoad")}>{error}</ErrorBanner>}

          {complaints.length === 0 ? (
            <div className="bg-white py-16 text-center flex flex-col items-center justify-center border border-dashed border-[#CBD5E1] shadow-none rounded-md">
              <AlertCircle className="w-10 h-10 text-[#94A3B8] mb-3" />
              <p className="text-[13px] font-bold text-[#0F172A]">{t("empty.title")}</p>
              <p className="text-[11px] text-[#64748B] mt-1">
                {t("empty.description")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <div className="min-w-0 flex flex-col gap-3">
                <div className="bg-white px-4 py-3 rounded-md border border-[#E2E8F0] shadow-sm">
                  <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("filedByYouTitle")}</h2>
                  <p className="text-[10px] text-[#64748B] mt-0.5">{t("filedByYouSubtitle")}</p>
                </div>
                {filedByMe.length === 0 ? (
                  <p className="text-[11px] text-[#64748B] bg-white border border-dashed border-[#E2E8F0] rounded-md p-4">
                    {t("noneFiledByYou")}
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">{filedByMe.map((c) => renderCard(c, false))}</div>
                )}
              </div>

              <div className="min-w-0 flex flex-col gap-3">
                <div className="bg-white px-4 py-3 rounded-md border border-[#E2E8F0] shadow-sm">
                  <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("againstYouTitle")}</h2>
                  <p className="text-[10px] text-[#64748B] mt-0.5">{t("againstYouSubtitle")}</p>
                </div>
                {againstMe.length === 0 ? (
                  <p className="text-[11px] text-[#64748B] bg-white border border-dashed border-[#E2E8F0] rounded-md p-4">
                    {t("noneAgainstYou")}
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">{againstMe.map((c) => renderCard(c, true))}</div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-8">
            <PageHeader
              title={t("title")}
              subtitle={t("subtitle")}
              className="mb-0"
            />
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
            <Card className="py-16 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
              <AlertCircle className="w-12 h-12 text-neutral-400 mb-4" />
              <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
              <p className="text-body-sm text-neutral-500 mt-1">
                {t("empty.description")}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-6 items-start">
              <div className="min-w-0">
                <h2 className="text-h4 text-neutral-900 mb-1">{t("filedByYouTitle")}</h2>
                <p className="text-body-sm text-neutral-500 mb-4">{t("filedByYouSubtitle")}</p>
                {filedByMe.length === 0 ? (
                  <p className="text-body-sm text-neutral-500 bg-neutral-50 border border-dashed border-neutral-200 rounded-xl p-4">
                    {t("noneFiledByYou")}
                  </p>
                ) : (
                  <div className="flex flex-col gap-4">{filedByMe.map((c) => renderCard(c, false))}</div>
                )}
              </div>

              <div className="min-w-0 lg:border-l lg:border-neutral-100 lg:pl-6">
                <h2 className="text-h4 text-neutral-900 mb-1">{t("againstYouTitle")}</h2>
                <p className="text-body-sm text-neutral-500 mb-4">{t("againstYouSubtitle")}</p>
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
        </>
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
