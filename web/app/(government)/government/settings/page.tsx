"use client";

import * as React from "react";
import {
  AlertCircle,
  Building2,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  getGovernmentSharingStatus,
  type DataSharingPermissions,
  type GovernmentSharingStatus,
} from "@/lib/api/government";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";

type PermissionKey = keyof DataSharingPermissions;

const PERMISSION_ROWS: {
  key: PermissionKey;
  labelKey:
    | "overviewSummary"
    | "wasteAnalysisReport"
    | "hotspotsAndTrends"
    | "collectorDetails"
    | "handovers"
    | "reportsExport";
}[] = [
  { key: "showOverviewSummary", labelKey: "overviewSummary" },
  { key: "showWasteAnalysisReport", labelKey: "wasteAnalysisReport" },
  { key: "showHotspotsAndTrends", labelKey: "hotspotsAndTrends" },
  { key: "showCollectorDetails", labelKey: "collectorDetails" },
  { key: "showHandovers", labelKey: "handovers" },
  { key: "showReportsExport", labelKey: "reportsExport" },
];

export default function GovernmentSettings() {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const { user } = useAuth();
  const t = useTranslations("governmentSettings");

  const [status, setStatus] = React.useState<GovernmentSharingStatus | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadSharingStatus = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getGovernmentSharingStatus();
      setStatus(res);
    } catch {
      setError(t("permissionsMatrix.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    void loadSharingStatus();
  }, [loadSharingStatus]);

  const organizationDisplay =
    user?.fullName ||
    (user?.cityCorporation === "DNCC"
      ? t("cityDncc")
      : user?.cityCorporation === "DSCC"
        ? t("cityDscc")
        : t("defaultOrg"));

  const formatTimestamp = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "-";
    return new Intl.DateTimeFormat(intlLocale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(parsed);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h1 className="text-h2 font-bold text-neutral-900">{t("title")}</h1>
        <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
      </div>

      {/* Live Admin Data Sharing Permissions Matrix */}
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-neutral-200 bg-neutral-50 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-h4 font-semibold text-neutral-900">{t("permissionsMatrix.title")}</h2>
              <p className="text-body-sm text-neutral-600 mt-1">{t("permissionsMatrix.subtitle")}</p>
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={() => void loadSharingStatus()}
            disabled={isLoading}
            className="min-h-[48px] bg-white gap-2 shrink-0"
          >
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
            <span>{t("permissionsMatrix.refresh")}</span>
          </Button>
        </div>

        <div className="p-5 space-y-4">
          {error && <ErrorBanner>{error}</ErrorBanner>}

          {isLoading && !status ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse" role="status" aria-busy="true">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-[88px] rounded-xl border border-neutral-200 bg-neutral-50" />
              ))}
            </div>
          ) : status ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PERMISSION_ROWS.map(({ key, labelKey }) => {
                  const enabled = status.permissions[key];
                  return (
                    <div
                      key={key}
                      className={cn(
                        "rounded-xl border p-4 flex items-start justify-between gap-3",
                        enabled ? "border-neutral-200 bg-white" : "border-neutral-200 bg-neutral-50",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-body-sm font-semibold text-neutral-900">
                          {t(`permissionsMatrix.items.${labelKey}.label` as Parameters<typeof t>[0])}
                        </p>
                        <p className="text-caption text-neutral-600 mt-1">
                          {t(`permissionsMatrix.items.${labelKey}.description` as Parameters<typeof t>[0])}
                        </p>
                      </div>
                      <StatusPill tone={enabled ? "success" : "neutral"} className="shrink-0">
                        {enabled
                          ? t("permissionsMatrix.sharedBadge")
                          : t("permissionsMatrix.hiddenBadge")}
                      </StatusPill>
                    </div>
                  );
                })}
              </div>

              <p className="text-caption text-neutral-600 text-right">
                {t("permissionsMatrix.lastUpdated", {
                  date: formatTimestamp(status.updatedAt),
                })}
              </p>
            </>
          ) : null}
        </div>
      </section>

      {/* Organization Profile */}
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-neutral-200 bg-neutral-50 p-5">
          <h2 className="text-h4 font-semibold text-neutral-900">{t("account.title")}</h2>
          <p className="text-body-sm text-neutral-600 mt-1">{t("account.subtitle")}</p>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-neutral-200 text-neutral-700">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-medium text-neutral-600">{t("account.organizationLabel")}</p>
              <p className="text-body font-bold text-neutral-900 mt-1 truncate">{organizationDisplay}</p>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-neutral-200 text-neutral-700">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-medium text-neutral-600">{t("account.emailLabel")}</p>
              <p className="text-body font-bold text-neutral-900 mt-1 truncate">{user?.email || "-"}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Security Boundaries */}
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-neutral-200 bg-neutral-50 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-neutral-200 text-neutral-700">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-h4 font-semibold text-neutral-900">{t("security.title")}</h2>
              <p className="text-body-sm text-neutral-600 mt-1">{t("security.subtitle")}</p>
            </div>
          </div>
          <StatusPill tone="success">{t("security.accessBadge")}</StatusPill>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-caption font-bold uppercase tracking-wider text-neutral-600 mb-2">
              {t("security.permissionsLabel")}
            </p>
            <p className="text-body-sm font-medium text-neutral-900">{t("security.permissionsValue")}</p>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-caption font-bold uppercase tracking-wider text-neutral-600 mb-2">
              {t("security.restrictionsLabel")}
            </p>
            <p className="text-body-sm font-medium text-neutral-900">{t("security.restrictionsValue")}</p>
          </div>
        </div>
      </section>

      {/* Notice */}
      <div className="rounded-2xl border border-info-500 bg-info-50 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-info-700 shrink-0 mt-1" aria-hidden="true" />
          <div>
            <h3 className="text-body-sm font-bold text-info-700">{t("notice.title")}</h3>
            <p className="text-caption text-info-700 mt-1">{t("notice.description")}</p>
          </div>
        </div>
        <StatusPill tone="neutral" className="shrink-0 bg-white">
          {t("rolePill.role")} · {t("rolePill.access")}
        </StatusPill>
      </div>
    </div>
  );
}
