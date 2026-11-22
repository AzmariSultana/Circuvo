"use client";

import { useL } from "@/lib/useL";
import { useMaterialName } from "@/lib/materials";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminCollectorDetail,
  getAdminHouseholdDetail,
  setAdminPersonCity,
  type AdminPersonDetail,
} from "@/lib/api/admin";
import { resolveAvatarUrl } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import { isWasteCategory } from "@/lib/wasteCategories";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";
import {
  complaintStatusTone,
  formatAdminDate,
  formatAdminDateTime,
  formatAdminNumber,
  formatCurrencyBdt,
  paymentStatusTone,
  pickupStatusTone,
  resolvePhotoUrl,
  type StatusTone,
} from "../../_lib/format";
import { PhotoPreviewModal } from "../../inbox/_components/InboxActionModals";

type DetailSubTab = "pickups" | "payments" | "points" | "stock" | "complaints" | "audit";

function handoverStatusTone(status: "PENDING" | "ACCEPTED" | "REJECTED"): StatusTone {
  switch (status) {
    case "ACCEPTED":
      return "success";
    case "REJECTED":
      return "error";
    default:
      return "warning";
  }
}

const KNOWN_PICKUP_STATUSES = new Set([
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
  "COMPLETED",
  "CANCELLED",
]);
const KNOWN_VEHICLES = new Set(["BICYCLE_VAN", "MOTORCYCLE_VAN", "PICKUP_TRUCK", "TRUCK"]);
const KNOWN_PAYMENT_METHODS = new Set(["ONLINE", "COD", "NOT_SELECTED"]);
const KNOWN_PAYMENT_STATUSES = new Set(["COMPLETED", "PENDING", "FAILED", "CANCELLED"]);
const KNOWN_COMPLAINT_STATUSES = new Set(["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]);
const KNOWN_LEVELS = new Set(["BRONZE", "SILVER", "GOLD", "PLATINUM"]);
const KNOWN_AUDIT_ACTIONS = new Set([
  "PICKUP_CANCEL",
  "PICKUP_UNASSIGN",
  "PICKUP_REOPEN",
  "COLLECTOR_APPROVE",
  "COLLECTOR_REJECT",
  "COLLECTOR_REVOKE",
  "COLLECTOR_BAN",
  "COLLECTOR_UNBAN",
  "COLLECTOR_PROFILE_UPDATE_APPROVE",
  "COLLECTOR_PROFILE_UPDATE_REJECT",
  "HOUSEHOLD_BAN",
  "HOUSEHOLD_UNBAN",
  "COMPLAINT_STATUS_UPDATE",
  "PAYMENT_DISPUTE_MARK_PAID",
  "PAYMENT_DISPUTE_REOPEN",
  "WASTE_REVIEW_APPROVE",
  "WASTE_REVIEW_DISMISS",
  "HANDOVER_ACCEPT",
  "HANDOVER_REJECT",
  "DATA_SHARING_UPDATE",
]);

export interface PersonDetailPanelProps {
  kind: "household" | "collector";
  personId: string;
  showCloseButton?: boolean;
  onClose: () => void;
}

export function PersonDetailPanel({
  kind,
  personId,
  showCloseButton = true,
  onClose,
}: PersonDetailPanelProps) {
  const locale = useLocale();
  const t = useTranslations("adminPeople.detail");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tCollectors = useTranslations("adminCollectors");
  const tStatus = useTranslations("pickupStatus");
  const tWaste = useTranslations("wasteCategories");
  const tComplaints = useTranslations("adminComplaints");
  const tPickupsDetail = useTranslations("adminPickups.detail");
  const tRewardsLevels = useTranslations("rewardsPage.levels");
  const tAudit = useTranslations("adminAudit");
  const tStock = useTranslations("collectorStock");

  const [fetchState, setFetchState] = React.useState<{
    data: AdminPersonDetail | null;
    error: string | null;
  }>({ data: null, error: null });

  const [activeTab, setActiveTab] = React.useState<DetailSubTab>("pickups");
  const L = useL();
  const [savingCity, setSavingCity] = React.useState(false);
  const changeCity = async (city: "DNCC" | "DSCC" | null) => {
    setSavingCity(true);
    try {
      const { user } = await setAdminPersonCity(kind === "household" ? "households" : "collectors", personId, city);
      setFetchState((s) => (s.data ? { ...s, data: { ...s.data, person: { ...s.data.person, cityCorporation: user.cityCorporation } } } : s));
    } catch (err) {
      setFetchState((s) => ({ ...s, error: resolveApiError(err, tErrors, tFields, t("loadFailed")) }));
    } finally {
      setSavingCity(false);
    }
  };
  const [previewPhotoUrl, setPreviewPhotoUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const loader =
      kind === "household"
        ? getAdminHouseholdDetail(personId)
        : getAdminCollectorDetail(personId);

    loader
      .then((res) => {
        if (cancelled) return;
        setFetchState({ data: res, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFetchState({
          data: null,
          error: resolveApiError(err, tErrors, tFields, t("loadFailed")),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [kind, personId, t, tErrors, tFields]);

  const data = fetchState.data;
  const isLoading = !data && !fetchState.error;

  const getStatusLabel = (status: string) =>
    KNOWN_PICKUP_STATUSES.has(status) ? tStatus(status as Parameters<typeof tStatus>[0]) : status;

  const getCategoryLabel = useMaterialName();

  const getVehicleLabel = (vehicleType: string) =>
    KNOWN_VEHICLES.has(vehicleType)
      ? tCollectors(`vehicleTypes.${vehicleType}` as Parameters<typeof tCollectors>[0])
      : vehicleType;

  const getPaymentMethodLabel = (method: string) =>
    KNOWN_PAYMENT_METHODS.has(method)
      ? tPickupsDetail(`paymentMethods.${method}` as Parameters<typeof tPickupsDetail>[0])
      : method;

  const getPaymentStatusLabel = (status: string) =>
    KNOWN_PAYMENT_STATUSES.has(status)
      ? tPickupsDetail(`paymentStatuses.${status}` as Parameters<typeof tPickupsDetail>[0])
      : status;

  const getComplaintStatusLabel = (status: string) =>
    KNOWN_COMPLAINT_STATUSES.has(status)
      ? tComplaints(`statuses.${status}` as Parameters<typeof tComplaints>[0])
      : status;

  const getMembershipLabel = (level: string) =>
    KNOWN_LEVELS.has(level)
      ? tRewardsLevels(level as Parameters<typeof tRewardsLevels>[0])
      : level;

  const getAuditActionLabel = (action: string) =>
    KNOWN_AUDIT_ACTIONS.has(action)
      ? tAudit(`actions.${action}` as Parameters<typeof tAudit>[0])
      : tAudit("unknownAction", { action });

  if (isLoading) {
    return <div className="p-6 text-center text-body-sm text-neutral-600">{t("loading")}</div>;
  }

  if (fetchState.error || !data) {
    return (
      <div className="p-4 flex flex-col gap-3">
        <ErrorBanner>{fetchState.error ?? t("loadFailed")}</ErrorBanner>
        {showCloseButton && (
          <Button variant="secondary" onClick={onClose} className="min-h-[48px] self-start">
            {t("close")}
          </Button>
        )}
      </div>
    );
  }

  const {
    person,
    stats,
    collectorStocks,
    handovers,
    recentPickups,
    recentPayments,
    recentPointsTransactions,
    complaints,
    auditLogs,
  } = data;
  const isCollector = person.role === "COLLECTOR";
  const effectiveTab: DetailSubTab =
    (activeTab === "points" && isCollector) || (activeTab === "stock" && !isCollector)
      ? "pickups"
      : activeTab;

  const tabs: { key: DetailSubTab; count?: number }[] = [
    { key: "pickups", count: recentPickups.length },
    { key: "payments", count: recentPayments.length },
    ...(isCollector
      ? [{ key: "stock" as const }]
      : [{ key: "points" as const, count: recentPointsTransactions.length }]),
    { key: "complaints", count: complaints.length },
    { key: "audit", count: auditLogs.length },
  ];

  return (
    <div className="flex flex-col divide-y divide-neutral-200">
      {/* Header */}
      <div className="p-4 bg-neutral-50 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <Avatar
              src={resolveAvatarUrl(person.avatarUrl)}
              name={person.fullName}
              size="md"
              accent={isCollector ? "collector" : "user"}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-[18px] font-bold leading-tight text-neutral-900 break-words">
                  {person.fullName}
                </h3>
                <StatusPill tone="info">
                  {isCollector ? t("roleCollector") : t("roleHousehold")}
                </StatusPill>
                {person.isBanned && (
                  <StatusPill tone="error">{tCollectors("card.banned")}</StatusPill>
                )}
              </div>
              {person.email && (
                <p className="text-caption text-neutral-700 break-all mt-1">{person.email}</p>
              )}
              {person.phone && (
                <p className="text-caption text-neutral-700 mt-1">{person.phone}</p>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-neutral-600 mt-1">
                <span>{t("joinedOn", { date: formatAdminDate(person.createdAt, locale) })}</span>
                {person.hasAppAccess === false && (
                  <span className="font-semibold text-info-700">{L("শুধু ফোনে, অ্যাপ নেই", "Phone only, no app")}</span>
                )}
                <span>
                  {L("শেষ সক্রিয়", "Last active")}: {person.lastActiveAt ? formatAdminDateTime(person.lastActiveAt, locale) : L("জানা নেই", "Unknown")}
                </span>
                {person.bannedAt && (
                  <span className="text-error-700">
                    {t("bannedOn", { date: formatAdminDate(person.bannedAt, locale) })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:shadow-focus"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-1 text-caption">
          <div className="flex flex-wrap items-center gap-2">
            <dt className="text-neutral-600 font-semibold">{t("city")}:</dt>
            <dd>
              <select
                aria-label={t("city")}
                value={person.cityCorporation ?? ""}
                disabled={savingCity}
                onChange={(e) => void changeCity((e.target.value || null) as "DNCC" | "DSCC" | null)}
                className="min-h-[36px] rounded-lg border border-neutral-300 bg-white px-2 text-caption text-neutral-900"
              >
                <option value="">{L("জানা নেই", "Not set")}</option>
                <option value="DNCC">{L("ঢাকা উত্তর (DNCC)", "Dhaka North (DNCC)")}</option>
                <option value="DSCC">{L("ঢাকা দক্ষিণ (DSCC)", "Dhaka South (DSCC)")}</option>
              </select>
            </dd>
          </div>
          {person.formattedAddress && (
            <div>
              <dt className="text-neutral-600 font-semibold inline mr-1">{t("address")}:</dt>
              <dd className="text-neutral-800 inline break-words">{person.formattedAddress}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Stats Grid */}
      <div className="p-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <div className="text-caption font-semibold text-neutral-600">{t("totalPickups")}</div>
          <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
            {formatAdminNumber(stats.totalPickups, locale)}
          </div>
          <div className="text-caption text-neutral-600 mt-1">
            {t("completedShort", {
              completed: formatAdminNumber(stats.completedPickups, locale),
              cancelled: formatAdminNumber(stats.cancelledPickups, locale),
            })}
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <div className="text-caption font-semibold text-neutral-600">{t("moneyTotal")}</div>
          <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
            {formatCurrencyBdt(stats.totalPaidOrEarnedBdt, locale)}
          </div>
          <div className="text-caption text-neutral-600 mt-1">
            {t("weightTotal", {
              kg: formatAdminNumber(stats.totalWeightKg, locale, 1),
            })}
          </div>
        </div>

        {!isCollector ? (
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
            <div className="text-caption font-semibold text-neutral-600">{t("pointsBalance")}</div>
            <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
              {formatAdminNumber(stats.pointsBalance, locale)}
            </div>
            <div className="text-caption text-neutral-600 mt-1">
              {t("lifetimePoints", {
                points: formatAdminNumber(stats.lifetimePoints, locale),
                tier: getMembershipLabel(person.membershipLevel),
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
            <div className="text-caption font-semibold text-neutral-600">
              {tCollectors("card.rating")}
            </div>
            <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
              {person.collectorProfile?.averageRating != null
                ? formatAdminNumber(person.collectorProfile.averageRating, locale, 1)
                : "-"}
            </div>
            <div className="text-caption text-neutral-600 mt-1">
              {person.collectorProfile && person.collectorProfile.totalRatings > 0
                ? tCollectors("card.ratingValue", {
                    value: formatAdminNumber(person.collectorProfile.averageRating ?? 0, locale, 1),
                    count: person.collectorProfile.totalRatings,
                  })
                : tCollectors("card.noRatingsYet")}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <div className="text-caption font-semibold text-neutral-600">{t("complaintsStat")}</div>
          <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
            {formatAdminNumber(stats.complaintsFiledCount + stats.complaintsAgainstCount, locale)}
          </div>
          <div className="text-caption text-neutral-600 mt-1">
            {t("complaintsStatSub", {
              filed: formatAdminNumber(stats.complaintsFiledCount, locale),
              against: formatAdminNumber(stats.complaintsAgainstCount, locale),
            })}
          </div>
        </div>

        {isCollector && (
          <>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <div className="text-caption font-semibold text-neutral-600">{t("currentStock")}</div>
              <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
                {`${formatAdminNumber(stats.currentStockKg, locale, 1)} ${t("unitKg")}`}
              </div>
              <div className="text-caption text-neutral-600 mt-1">
                {t("stockItemsCount", { count: formatAdminNumber(collectorStocks.length, locale) })}
              </div>
            </div>

            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <div className="text-caption font-semibold text-neutral-600">
                {t("stoppedPickups")}
              </div>
              <div className="font-heading text-[20px] font-bold tabular-nums leading-tight text-neutral-900 mt-1">
                {formatAdminNumber(stats.stoppedPickupsCount, locale)}
              </div>
              <div className="text-caption text-neutral-600 mt-1">{t("stoppedPickupsHint")}</div>
            </div>
          </>
        )}
      </div>

      {/* Collector Credentials (when collector) */}
      {isCollector && person.collectorProfile && (
        <div className="p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-body-sm font-semibold text-neutral-900">
              {t("collectorProfileSection")}
            </h4>
            <StatusPill
              tone={
                person.collectorProfile.verificationStatus === "APPROVED"
                  ? "success"
                  : person.collectorProfile.verificationStatus === "REJECTED"
                    ? "error"
                    : "warning"
              }
            >
              {person.collectorProfile.verificationStatus === "APPROVED"
                ? tCollectors("card.approved")
                : person.collectorProfile.verificationStatus === "REJECTED"
                  ? tCollectors("card.rejected")
                  : tCollectors("card.pendingVerification")}
            </StatusPill>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-caption">
            <div>
              <dt className="text-neutral-600">{tCollectors("card.vehicle")}</dt>
              <dd className="font-medium text-neutral-900">
                {person.collectorProfile.vehicleNumber?.trim()
                  ? `${getVehicleLabel(person.collectorProfile.vehicleType)} (${person.collectorProfile.vehicleNumber})`
                  : getVehicleLabel(person.collectorProfile.vehicleType)}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-600">{tCollectors("card.serviceArea")}</dt>
              <dd className="font-medium text-neutral-900">
                {person.collectorProfile.serviceArea}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-600">{tCollectors("card.driverLicense")}</dt>
              <dd className="font-medium text-neutral-900">
                {person.collectorProfile.licenseNumber}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-600">{tCollectors("card.nidNumber")}</dt>
              <dd className="font-medium text-neutral-900">
                {person.collectorProfile.nidNumber}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-neutral-600 mb-1">{tCollectors("card.verificationDocument")}</dt>
              <dd>
                {person.collectorProfile.verificationDocumentUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhotoUrl(
                        resolvePhotoUrl(person.collectorProfile!.verificationDocumentUrl!),
                      )
                    }
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-neutral-200 bg-white p-2 hover:bg-neutral-100 focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <Image
                      src={resolvePhotoUrl(person.collectorProfile.verificationDocumentUrl)}
                      alt={tCollectors("card.verificationDocument")}
                      width={56}
                      height={40}
                      unoptimized
                      className="h-10 w-14 rounded object-cover"
                    />
                    <span className="font-semibold text-[#147D64] pr-2">
                      {tCollectors("card.viewDocument")}
                    </span>
                  </button>
                ) : (
                  <span className="text-neutral-500">{tCollectors("card.noDocument")}</span>
                )}
              </dd>
            </div>
          </dl>
          {person.collectorProfile.verificationRejectionReason && (
            <div className="rounded-lg border border-error-500 bg-error-50 p-2 text-caption text-error-700">
              {person.collectorProfile.verificationRejectionReason}
            </div>
          )}
        </div>
      )}

      {/* Detail Sub-tabs */}
      <div className="p-4 flex flex-col gap-3">
        <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={effectiveTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "min-h-[48px] rounded-lg px-3 text-caption font-semibold transition-colors border",
                effectiveTab === tab.key
                  ? "border-[#147D64] bg-[#147D64] text-white"
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50",
              )}
            >
              {t(`tabs.${tab.key}`)}
              {tab.count != null ? ` (${formatAdminNumber(tab.count, locale)})` : ""}
            </button>
          ))}
        </div>

        {/* Pickups Tab */}
        {effectiveTab === "pickups" && (
          <div className="flex flex-col gap-2">
            {recentPickups.length === 0 ? (
              <p className="text-caption text-neutral-600">{t("noPickups")}</p>
            ) : (
              recentPickups.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-2 text-caption"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-900">
                      {orderNumber(p.id)}
                    </span>
                    <StatusPill tone={pickupStatusTone(p.status)}>
                      {getStatusLabel(p.status)}
                    </StatusPill>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-700">
                    <span>{formatAdminDate(p.pickupDate, locale)}</span>
                    <span className="tabular-nums font-semibold text-neutral-900">
                      {p.payment ? formatCurrencyBdt(p.payment.amount, locale) : "-"}
                    </span>
                  </div>
                  <div className="text-neutral-600 truncate">
                    {p.items.map((it) => getCategoryLabel(it.category)).join(", ")}
                    {p.counterpartName ? ` / ${t("counterpart", { name: p.counterpartName })}` : ""}
                  </div>
                  <div>
                    <Link
                      href={`/admin/pickups?id=${encodeURIComponent(p.id)}`}
                      className="inline-flex min-h-[48px] items-center gap-1 text-caption font-semibold text-[#147D64] hover:underline"
                    >
                      <span>{t("openPickup")}</span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Payments Tab */}
        {effectiveTab === "payments" && (
          <div className="flex flex-col gap-2">
            {recentPayments.length === 0 ? (
              <p className="text-caption text-neutral-600">{t("noPayments")}</p>
            ) : (
              recentPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-1 text-caption"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-body-sm font-bold text-neutral-900">
                      {formatCurrencyBdt(pay.amount, locale)}
                    </span>
                    <StatusPill tone={paymentStatusTone(pay.status)}>
                      {getPaymentStatusLabel(pay.status)}
                    </StatusPill>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-neutral-600">
                    <span>{getPaymentMethodLabel(pay.paymentMethod)}</span>
                    <span>{formatAdminDateTime(pay.createdAt, locale)}</span>
                  </div>
                  {pay.pickupId && (
                    <Link
                      href={`/admin/pickups?id=${encodeURIComponent(pay.pickupId)}`}
                      className="inline-flex min-h-[48px] items-center gap-1 font-semibold text-[#147D64] hover:underline self-start"
                    >
                      <span>
                        {t("openPickup")} ({orderNumber(pay.pickupId)})
                      </span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Collector Stock & Handovers Tab */}
        {effectiveTab === "stock" && isCollector && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h5 className="text-caption font-semibold text-neutral-500">
                {t("stockBreakdownTitle")}
              </h5>
              {collectorStocks.length === 0 ? (
                <p className="text-caption text-neutral-600">{t("noStock")}</p>
              ) : (
                <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
                  {collectorStocks.map((stock) => (
                    <div
                      key={stock.material}
                      className="flex items-center justify-between gap-2 p-3 text-caption"
                    >
                      <span className="font-medium text-neutral-900">
                        {getCategoryLabel(stock.material)}
                      </span>
                      <div className="text-right">
                        <span className="tabular-nums font-bold text-neutral-900 block">
                          {`${formatAdminNumber(stock.weightKg, locale, 1)} ${t("unitKg")}`}
                        </span>
                        <span className="text-neutral-500">
                          {formatAdminDateTime(stock.updatedAt, locale)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <h5 className="text-caption font-semibold text-neutral-500">
                {t("handoversTitle")}
              </h5>
              {handovers.length === 0 ? (
                <p className="text-caption text-neutral-600">{t("noHandovers")}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {handovers.map((handover) => {
                    const materialEntries = Object.entries(handover.materials ?? {}).filter(
                      ([, kg]) => typeof kg === "number" && kg > 0,
                    );
                    return (
                      <div
                        key={handover.id}
                        className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-2 text-caption"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="tabular-nums text-body-sm font-bold text-neutral-900">
                            {`${formatAdminNumber(handover.totalWeightKg, locale, 1)} ${t("unitKg")}`}
                          </span>
                          <StatusPill tone={handoverStatusTone(handover.status)}>
                            {tStock(`status.${handover.status}`)}
                          </StatusPill>
                        </div>
                        {materialEntries.length > 0 && (
                          <p className="text-neutral-700 break-words">
                            {materialEntries
                              .map(
                                ([mat, kg]) =>
                                  `${getCategoryLabel(mat)}: ${formatAdminNumber(kg, locale, 1)} ${t("unitKg")}`,
                              )
                              .join(" · ")}
                          </p>
                        )}
                        {handover.rejectionReason && (
                          <p className="text-error-700 break-words">
                            {tStock("reasonLabel", { reason: handover.rejectionReason })}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-500">
                          <span>{formatAdminDateTime(handover.createdAt, locale)}</span>
                          {handover.reviewedAt && (
                            <span>
                              {t("handoverReviewedAt", {
                                date: formatAdminDateTime(handover.reviewedAt, locale),
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Points Tab (Households only) */}
        {effectiveTab === "points" && !isCollector && (
          <div className="flex flex-col gap-2">
            {recentPointsTransactions.length === 0 ? (
              <p className="text-caption text-neutral-600">{t("noPoints")}</p>
            ) : (
              recentPointsTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-lg border border-neutral-200 p-3 flex items-start justify-between gap-2 text-caption"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-900 break-words">{tx.description}</p>
                    <p className="text-neutral-600 mt-1">
                      {formatAdminDateTime(tx.createdAt, locale)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "tabular-nums font-bold shrink-0",
                      tx.points >= 0 ? "text-success-700" : "text-error-700",
                    )}
                  >
                    {tx.points >= 0 ? "+" : ""}
                    {formatAdminNumber(tx.points, locale)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Complaints Tab */}
        {effectiveTab === "complaints" && (
          <div className="flex flex-col gap-2">
            {complaints.length === 0 ? (
              <p className="text-caption text-neutral-600">{t("noComplaints")}</p>
            ) : (
              complaints.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-neutral-200 p-3 flex flex-col gap-2 text-caption"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-md border px-2 py-0 text-caption font-semibold",
                        c.roleInComplaint === "AGAINST"
                          ? "border-error-500 bg-error-50 text-error-700"
                          : "border-info-500 bg-info-50 text-info-700",
                      )}
                    >
                      {c.roleInComplaint === "AGAINST" ? t("againstBadge") : t("filedBadge")}
                    </span>
                    <StatusPill tone={complaintStatusTone(c.status)}>
                      {getComplaintStatusLabel(c.status)}
                    </StatusPill>
                  </div>
                  <p className="text-neutral-900 break-words">{c.description}</p>
                  {c.targetReply && (
                    <div className="rounded border border-info-500 bg-info-50 p-2 text-info-700 break-words">
                      <span className="font-semibold block">{tComplaints("card.targetReply")}:</span>
                      <span>{c.targetReply}</span>
                    </div>
                  )}
                  {c.resolutionNotes && (
                    <p className="text-neutral-600 break-words">{c.resolutionNotes}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-600">
                    <span>{formatAdminDateTime(c.createdAt, locale)}</span>
                    <div className="flex items-center gap-3">
                      {c.pickupRequestId && (
                        <Link
                          href={`/admin/pickups?id=${encodeURIComponent(c.pickupRequestId)}`}
                          className="inline-flex min-h-[48px] items-center font-semibold text-[#147D64] hover:underline"
                        >
                          {orderNumber(c.pickupRequestId)}
                        </Link>
                      )}
                      <Link
                        href="/admin/inbox?queue=complaints"
                        className="inline-flex min-h-[48px] items-center font-semibold text-[#147D64] hover:underline"
                      >
                        {t("openInbox")}
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Audit Log Tab */}
        {effectiveTab === "audit" && (
          <div className="flex flex-col gap-2">
            {auditLogs.length === 0 ? (
              <p className="text-caption text-neutral-600">{tAudit("empty")}</p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-caption"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-neutral-900">
                      {getAuditActionLabel(log.action)}
                    </span>
                    <span className="text-neutral-600">
                      {formatAdminDateTime(log.createdAt, locale)}
                    </span>
                  </div>
                  <p className="text-neutral-700 mt-1">
                    {tAudit("by", { name: log.admin.fullName })}
                  </p>
                  {log.reason && <p className="text-neutral-800 mt-1 break-words">{log.reason}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <PhotoPreviewModal
        previewUrl={previewPhotoUrl}
        onClose={() => setPreviewPhotoUrl(null)}
      />
    </div>
  );
}
