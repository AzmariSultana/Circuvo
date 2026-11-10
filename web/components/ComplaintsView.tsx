"use client";

import * as React from "react";
import Image from "next/image";
import { AlertCircle, Headset, Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getMyComplaints, replyToComplaint, type Complaint } from "@/lib/api/complaints";
import { publicEnv } from "@/lib/env";
import { resolveApiError } from "@/lib/apiError";
import { getSupportHotline, getSupportHotlineHref, openSupportChat } from "@/lib/support";
import { orderNumber, shortOrderCode } from "@/lib/orderNumber";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn } from "@/lib/utils";
import { breakdownAgeMinutes } from "@/app/(admin)/admin/_lib/format";
import { Button } from "./Button";
import { Card } from "./Card";
import { CollectorMain } from "./collector/CollectorMain";
import { ErrorBanner } from "./ErrorBanner";
import { NewComplaintModal } from "./NewComplaintModal";
import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";
import { StatusPill } from "./StatusPill";

interface ComplaintsViewProps {
  limitedOptions?: boolean;
  variant?: "default" | "user" | "collector";
}

function ComplaintsSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="h-8 w-[220px] rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-[300px] max-w-full rounded bg-neutral-100" />
        </div>
        <div className="h-24 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-56 rounded-2xl border border-neutral-200 bg-white shadow-sm" />
          <div className="h-56 rounded-2xl border border-neutral-200 bg-white shadow-sm" />
        </div>
      </div>
    </CollectorMain>
  );
}

export function ComplaintsView({ limitedOptions = false, variant = "default" }: ComplaintsViewProps) {
  const t = useTranslations("complaints.view");
  const tSupport = useTranslations("support");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const { user } = useAuth();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const [complaints, setComplaints] = React.useState<Complaint[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null);
  const [replyDraft, setReplyDraft] = React.useState("");
  const [replyError, setReplyError] = React.useState<string | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = React.useState(false);

  const successTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSuccess = React.useCallback((message: string) => {
    setSuccessMsg(message);
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => setSuccessMsg(null), 5000);
  }, []);

  React.useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const fetchComplaints = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const { complaints: data } = await getMyComplaints();
      setComplaints(data);
      setNowMs(Date.now());
      setError(null);
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("loadError")));
    } finally {
      setIsLoading(false);
    }
  }, [t, tErrors, tFields]);

  React.useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const { complaints: data } = await getMyComplaints();
        if (cancelled) return;
        setComplaints(data);
        setNowMs(Date.now());
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        setError(resolveApiError(err, tErrors, tFields, t("loadError")));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [t, tErrors, tFields]);

  const handleSuccess = () => {
    showSuccess(t("submitSuccess"));
    void fetchComplaints();
  };

  const formatNum = (n: number) =>
    new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 0 }).format(n);

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(numberLocale, {
      dateStyle: "medium",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const formatDateTime = (iso: string) =>
    new Intl.DateTimeFormat(numberLocale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const formatOpenDuration = (createdAt: string) => {
    const mins = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60_000));
    const { days, hours } = breakdownAgeMinutes(mins);
    if (days >= 1) {
      return t("openDurationDays", { days: formatNum(days) });
    }
    if (hours >= 1) {
      return t("openDurationHours", { hours: formatNum(hours) });
    }
    return t("openDurationRecent");
  };

  const handleReplySubmit = async (e: React.FormEvent, complaintId: string) => {
    e.preventDefault();
    const trimmed = replyDraft.trim();
    if (trimmed.length < 5) {
      setReplyError(t("respondMinLength"));
      return;
    }

    setIsSubmittingReply(true);
    setReplyError(null);
    try {
      const { complaint: updated } = await replyToComplaint(complaintId, trimmed);
      setComplaints((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setReplyOpenId(null);
      setReplyDraft("");
      showSuccess(t("respondSuccess"));
    } catch (err: unknown) {
      setReplyError(resolveApiError(err, tErrors, tFields, t("respondError")));
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const getStatusTone = (status: string): "warning" | "info" | "success" | "neutral" => {
    switch (status) {
      case "OPEN":
        return "warning";
      case "IN_REVIEW":
        return "info";
      case "RESOLVED":
        return "success";
      case "DISMISSED":
        return "neutral";
      default:
        return "info";
    }
  };

  const isCompact = variant === "user" || variant === "collector";
  const isCollector = variant === "collector";

  if (isLoading) {
    if (isCompact) {
      return <ComplaintsSkeleton label={t("loading")} />;
    }
    return <div className="p-8 text-neutral-600">{t("loading")}</div>;
  }

  const filedByMe = complaints.filter((c) => c.complainantId === user?.id);
  const againstMe = complaints.filter((c) => c.againstUserId === user?.id && c.complainantId !== user?.id);
  const uploadBaseUrl = publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "");

  const renderCard = (c: Complaint, isAgainstMe: boolean) => {
    const isUnresolved = c.status === "OPEN" || c.status === "IN_REVIEW";
    const canReply = isAgainstMe && isUnresolved && !c.targetRepliedAt;
    const isReplyingHere = replyOpenId === c.id;

    return (
      <Card
        key={c.id}
        className={cn(
          "rounded-2xl border p-5 sm:p-6 shadow-sm",
          isAgainstMe ? "border-warning-500/50" : "border-neutral-200",
        )}
      >
        <div className="mb-4 flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
          <div className="min-w-0">
            <div className="mb-1 text-caption font-medium text-neutral-600">
              {t("complaintIdLabel")}{" "}
              <span className="font-data text-neutral-900">{orderNumber(c.id)}</span>{" "}
              <span aria-hidden="true">·</span> {formatDate(c.createdAt)}
            </div>
            <div className="text-body font-semibold text-neutral-900">
              {c.pickupRequestId && t("pickupLabel", { id: shortOrderCode(c.pickupRequestId) })}
              {!c.pickupRequestId && t("generalComplaint")}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isUnresolved && (
              <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-data tabular-nums text-caption text-neutral-700">
                {formatOpenDuration(c.createdAt)}
              </span>
            )}
            <StatusPill tone={getStatusTone(c.status)} className="rounded-full px-3 py-1">
              {t(`statuses.${c.status}` as Parameters<typeof t>[0])}
            </StatusPill>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-body-sm text-neutral-800">
          <p className="break-words">{c.description}</p>
          {c.photos && c.photos.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {c.photos.map((photoUrl, idx) => {
                const fullUrl = photoUrl.startsWith("http") ? photoUrl : `${uploadBaseUrl}${photoUrl}`;
                return (
                  <a
                    key={idx}
                    href={fullUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-xl border border-neutral-200 focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <Image
                      src={fullUrl}
                      alt={`Attachment ${idx + 1}`}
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
        </div>

        {c.targetReply && (
          <div className="mb-4 rounded-xl border border-info-500/30 bg-info-50 p-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-body-sm font-semibold text-info-700">
                {isAgainstMe ? t("yourResponse") : t("otherPartyResponse")}
              </h4>
              {c.targetRepliedAt && (
                <span className="text-caption text-info-700">{formatDateTime(c.targetRepliedAt)}</span>
              )}
            </div>
            <p className="text-body-sm text-neutral-900 break-words">{c.targetReply}</p>
          </div>
        )}

        {canReply && !isReplyingHere && (
          <div className="mb-4">
            <button
              type="button"
              onClick={() => {
                setReplyOpenId(c.id);
                setReplyDraft("");
                setReplyError(null);
              }}
              className="flex min-h-[48px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              {t("respondButton")}
            </button>
          </div>
        )}

        {canReply && isReplyingHere && (
          <form
            onSubmit={(e) => void handleReplySubmit(e, c.id)}
            className="mb-4 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4"
          >
            <div>
              <label htmlFor={`reply-${c.id}`} className="mb-1 block text-body-sm font-semibold text-neutral-900">
                {t("respondTitle")}
              </label>
              <textarea
                id={`reply-${c.id}`}
                rows={3}
                minLength={5}
                maxLength={1000}
                value={replyDraft}
                onChange={(e) => {
                  setReplyDraft(e.target.value);
                  if (replyError) setReplyError(null);
                }}
                placeholder={t("respondPlaceholder")}
                disabled={isSubmittingReply}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none"
              />
              <div className="mt-1 flex items-center justify-between gap-2 text-caption text-neutral-600">
                <span>{t("respondHelper")}</span>
                <span className="font-data tabular-nums shrink-0">
                  {formatNum(replyDraft.length)} / {formatNum(1000)}
                </span>
              </div>
            </div>
            {replyError && (
              <p role="alert" className="text-body-sm font-medium text-error-700">
                {replyError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isSubmittingReply}
                onClick={() => {
                  setReplyOpenId(null);
                  setReplyDraft("");
                  setReplyError(null);
                }}
                className="flex min-h-[48px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
              >
                {t("cancelRespond")}
              </button>
              <button
                type="submit"
                disabled={isSubmittingReply || replyDraft.trim().length < 5}
                className={cn(
                  "flex min-h-[48px] items-center justify-center rounded-xl px-5 text-body-sm font-semibold text-white transition-colors disabled:bg-neutral-200 disabled:text-neutral-600",
                  isCollector
                    ? "bg-role-collector-700 hover:bg-role-collector-900"
                    : "bg-primary-700 hover:bg-primary-900",
                )}
              >
                {isSubmittingReply ? t("responding") : t("respondSubmit")}
              </button>
            </div>
          </form>
        )}

        {c.resolutionNotes && (
          <div
            className={cn(
              "mt-3 rounded-xl border p-4",
              isCollector ? "border-role-collector-500/30 bg-role-collector-50" : "border-primary-200 bg-primary-50",
            )}
          >
            <h4
              className={cn(
                "mb-1 text-body-sm font-bold",
                isCollector ? "text-role-collector-900" : "text-primary-900",
              )}
            >
              {t("adminResolution")}
            </h4>
            <p className={cn("text-body-sm break-words", isCollector ? "text-role-collector-700" : "text-primary-800")}>
              {c.resolutionNotes}
            </p>
            {c.resolvedByAdmin && (
              <p className={cn("mt-1 text-caption", isCollector ? "text-role-collector-700" : "text-primary-700")}>
                {t("resolvedBy", {
                  name: c.resolvedByAdmin.fullName,
                  date: c.resolvedAt ? formatDate(c.resolvedAt) : "",
                })}
              </p>
            )}
          </div>
        )}
      </Card>
    );
  };

  if (isCompact) {
    return (
      <CollectorMain>
        {/* Header Card */}
        <section className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h1 className="font-heading text-h2 sm:text-h1 font-bold text-neutral-900 tracking-tight">
              {t("title")}
            </h1>
            <p className="mt-1 text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className={cn(
              "flex min-h-[48px] shrink-0 items-center justify-center rounded-xl px-5 text-body-sm font-semibold text-white shadow-sm transition-colors",
              isCollector
                ? "bg-role-collector-700 hover:bg-role-collector-900"
                : "bg-primary-700 hover:bg-primary-900",
            )}
          >
            {t("fileComplaint")}
          </button>
        </section>

        {/* Direct Hotline & Live Chat Support Strip */}
        <section className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h2 className="font-heading text-h4 font-bold text-neutral-900">{tSupport("needImmediateHelp")}</h2>
            <p className="mt-1 text-body-sm text-neutral-600">
              {tSupport("hotlineInline", { phone: getSupportHotline() })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={getSupportHotlineHref()}
              className={cn(
                "inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-body-sm font-semibold transition-colors",
                isCollector
                  ? "border-role-collector-500/30 bg-role-collector-50 text-role-collector-700 hover:bg-role-collector-50/80"
                  : "border-primary-200 bg-primary-50 text-primary-800 hover:bg-primary-100",
              )}
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>{tSupport("callHotlineNumber", { phone: getSupportHotline() })}</span>
            </a>
            <button
              type="button"
              onClick={() => openSupportChat()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              <Headset className="h-4 w-4" aria-hidden="true" />
              <span>{tSupport("openLiveChat")}</span>
            </button>
          </div>
        </section>

        {successMsg && (
          <div
            role="status"
            className="rounded-2xl border border-success-500/30 bg-success-50 p-4 text-body-sm font-semibold text-success-700 shadow-sm"
          >
            {successMsg}
          </div>
        )}

        {error && <ErrorBanner title={t("failedToLoad")}>{error}</ErrorBanner>}

        {complaints.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center shadow-sm">
            <AlertCircle className="mb-3 h-10 w-10 text-neutral-400" aria-hidden="true" />
            <p className="text-body font-bold text-neutral-900">{t("empty.title")}</p>
            <p className="mt-1 text-body-sm text-neutral-600">{t("empty.description")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
                <h2 className="font-heading text-h4 font-bold text-neutral-900">{t("filedByYouTitle")}</h2>
                <p className="mt-1 text-body-sm text-neutral-600">{t("filedByYouSubtitle")}</p>
              </div>
              {filedByMe.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-neutral-200 bg-white p-5 text-body-sm text-neutral-600 shadow-sm">
                  {t("noneFiledByYou")}
                </p>
              ) : (
                <div className="flex flex-col gap-4">{filedByMe.map((c) => renderCard(c, false))}</div>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
                <h2 className="font-heading text-h4 font-bold text-neutral-900">{t("againstYouTitle")}</h2>
                <p className="mt-1 text-body-sm text-neutral-600">{t("againstYouSubtitle")}</p>
              </div>
              {againstMe.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-neutral-200 bg-white p-5 text-body-sm text-neutral-600 shadow-sm">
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
      </CollectorMain>
    );
  }

  return (
    <PageContainer className="py-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />
        <Button variant="primary" onClick={() => setIsModalOpen(true)} className="min-h-[48px] shrink-0">
          {t("fileComplaint")}
        </Button>
      </div>

      {successMsg && (
        <div role="status" className="mb-6 rounded-xl border border-success-500 bg-success-50 p-4 text-success-700">
          {successMsg}
        </div>
      )}

      {error && (
        <ErrorBanner title={t("failedToLoad")} className="mb-6">
          {error}
        </ErrorBanner>
      )}

      {complaints.length === 0 ? (
        <Card className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 py-16 text-center shadow-none">
          <AlertCircle className="mb-4 h-12 w-12 text-neutral-400" aria-hidden="true" />
          <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
          <p className="mt-1 text-body-sm text-neutral-600">{t("empty.description")}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0">
            <h2 className="mb-1 text-h4 text-neutral-900">{t("filedByYouTitle")}</h2>
            <p className="mb-4 text-body-sm text-neutral-600">{t("filedByYouSubtitle")}</p>
            {filedByMe.length === 0 ? (
              <p className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-body-sm text-neutral-600">
                {t("noneFiledByYou")}
              </p>
            ) : (
              <div className="flex flex-col gap-4">{filedByMe.map((c) => renderCard(c, false))}</div>
            )}
          </div>

          <div className="min-w-0 lg:border-l lg:border-neutral-200 lg:pl-6">
            <h2 className="mb-1 text-h4 text-neutral-900">{t("againstYouTitle")}</h2>
            <p className="mb-4 text-body-sm text-neutral-600">{t("againstYouSubtitle")}</p>
            {againstMe.length === 0 ? (
              <p className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-body-sm text-neutral-600">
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
