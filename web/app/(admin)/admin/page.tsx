"use client";

import * as React from "react";
import {
  getCollectors,
  verifyCollector,
  banCollector,
  getOverview,
  getMarketPrices,
  updateMarketPrice,
  getWasteAnalysisReports,
  updateWasteAnalysisReview,
  deleteWasteAnalysisReports,
  type CollectorWithUser,
  type AdminOverview,
  type WasteAnalysisReport
} from "@/lib/api/admin";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { StatusPill } from "@/components/StatusPill";
import { VEHICLE_TYPE_LABELS } from "@/lib/vehicleType";
import { PageContainer } from "@/components/PageContainer";
import { Modal } from "@/components/Modal";
import { Input } from "@/components/Input";
import { Avatar } from "@/components/Avatar";
import { resolveAvatarUrl, type VerificationStatus } from "@/lib/api/users";
import { cn } from "@/lib/utils";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { Activity, BarChart, FileText, CheckCircle, Clock, Trash2, Edit3, Save, Ban } from "lucide-react";
import { Icon } from "@/components/Icon";
import { useTranslations } from "next-intl";

type TabKind = "OVERVIEW" | "MARKET_PRICES" | "AI_REVIEWS" | "COLLECTOR" | "BANNED";

interface VerifiableUser {
  verificationStatus: VerificationStatus;
  verificationRejectionReason?: string | null;
  user: {
    id: string;
    email: string;
    phone: string | null;
    fullName: string;
    avatarUrl: string | null;
    isBanned?: boolean;
    bannedAt?: string | null;
  };
}

function PropertyItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 bg-neutral-50 p-3.5 rounded-xl border border-neutral-100 h-full">
      <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-500">{label}</span>
      <span className="text-body-sm font-medium text-neutral-900 break-words">{value || "—"}</span>
    </div>
  );
}

function VerificationSection<T extends VerifiableUser>({
  title,
  items,
  emptyPendingLabel,
  emptyVerifiedLabel,
  renderDetails,
  onAction,
  onBanAction,
}: {
  title: string;
  items: T[];
  emptyPendingLabel: string;
  emptyVerifiedLabel: string;
  renderDetails: (item: T) => React.ReactNode;
  onAction: (id: string, action: "APPROVE" | "REJECT") => void;
  onBanAction?: (id: string, action: "BAN" | "UNBAN") => void;
}) {
  const t = useTranslations("adminOverview.verification");
  const pending = items.filter((c) => c.verificationStatus === "PENDING");
  const verified = items.filter((c) => c.verificationStatus !== "PENDING");

  return (
    <div className="flex flex-col gap-12">
      <section>
        <h2 className="text-h3 text-neutral-900 mb-4">{t("awaitingVerification")}</h2>
        {pending.length === 0 ? (
          <Card className="py-12 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
            <p className="text-body font-medium text-neutral-900">{t("noPendingApprovals")}</p>
            <p className="text-body-sm text-neutral-500 mt-1">{emptyPendingLabel}</p>
          </Card>
        ) : (
          <div className="flex flex-col gap-6">
            {pending.map((item) => (
              <Card
                key={item.user.id}
                className="flex flex-col p-0 bg-white border border-neutral-200 shadow-sm rounded-2xl overflow-hidden"
              >
                <div className="bg-amber-50/50 border-b border-amber-100 px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <Avatar 
                      src={resolveAvatarUrl(item.user.avatarUrl)} 
                      name={item.user.fullName} 
                      size="lg" 
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-3 mb-1">
                        <h3 className="text-h4 font-bold text-neutral-900">{item.user.fullName}</h3>
                        <StatusPill tone="warning">{t("pendingVerification")}</StatusPill>
                        {item.verificationRejectionReason && (
                          <StatusPill tone="error">{t("previouslyRejected")}</StatusPill>
                        )}
                      </div>
                      <div className="text-body-sm text-neutral-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>{item.user.email}</span>
                        {item.user.phone && (
                          <>
                            <span className="text-neutral-300">•</span>
                            <span>{item.user.phone}</span>
                          </>
                        )}
                      </div>
                      {item.verificationRejectionReason && (
                        <div className="mt-2 text-body-sm text-error-700 bg-error-50 p-2.5 rounded-lg border border-error-100 max-w-lg">
                          <strong className="font-semibold block mb-0.5">{t("previousRejectionReason")}</strong>
                          {item.verificationRejectionReason}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                    {onBanAction && (
                      <Button
                        variant="destructive"
                        className="flex-1 md:flex-none"
                        onClick={() => onBanAction(item.user.id, item.user.isBanned ? "UNBAN" : "BAN")}
                      >
                        {item.user.isBanned ? t("unban") : t("ban")}
                      </Button>
                    )}
                    <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "REJECT")}>
                      {t("reject")}
                    </Button>
                    <Button variant="primary" className="flex-1 md:flex-none" onClick={() => onAction(item.user.id, "APPROVE")}>
                      {t("approve")}
                    </Button>
                  </div>
                </div>

                <div className="p-6 bg-white">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {renderDetails(item)}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-h3 text-neutral-900 mb-4">{title}</h2>
        {verified.length === 0 ? (
          <Card className="py-12 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
            <p className="text-body font-medium text-neutral-500">{emptyVerifiedLabel}</p>
          </Card>
        ) : (
          <div className="flex flex-col gap-6">
            {verified.map((item) => (
              <Card
                key={item.user.id}
                className={cn(
                  "flex flex-col p-0 bg-white shadow-sm rounded-2xl overflow-hidden border-2",
                  item.verificationStatus === "APPROVED" ? "border-emerald-100" : "border-red-100",
                )}
              >
                <div className={cn(
                  "border-b px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4",
                  item.verificationStatus === "APPROVED" ? "bg-emerald-50/50 border-emerald-100" : "bg-red-50/50 border-red-100",
                )}>
                  <div className="flex items-center gap-4">
                    <Avatar 
                      src={resolveAvatarUrl(item.user.avatarUrl)} 
                      name={item.user.fullName} 
                      size="lg" 
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-3 mb-1">
                        <h3 className="text-h4 font-bold text-neutral-900">{item.user.fullName}</h3>
                        <StatusPill tone={item.verificationStatus === "APPROVED" ? "success" : "error"}>
                          {item.verificationStatus === "APPROVED" ? t("approved") : t("rejected")}
                        </StatusPill>
                      </div>
                      <div className="text-body-sm text-neutral-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>{item.user.email}</span>
                        {item.user.phone && (
                          <>
                            <span className="text-neutral-300">•</span>
                            <span>{item.user.phone}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                    {onBanAction && (
                      <Button
                        variant="destructive"
                        className="flex-1 md:flex-none"
                        onClick={() => onBanAction(item.user.id, item.user.isBanned ? "UNBAN" : "BAN")}
                      >
                        {item.user.isBanned ? t("unban") : t("ban")}
                      </Button>
                    )}
                    {item.verificationStatus === "APPROVED" ? (
                      <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "REJECT")}>
                        {t("revokeApproval")}
                      </Button>
                    ) : (
                      <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "APPROVE")}>
                        {t("approveNow")}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="p-6 bg-white">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {renderDetails(item)}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login"
  });
  const t = useTranslations("adminOverview");

  const TABS: { key: TabKind; label: string; icon: any }[] = [
    { key: "OVERVIEW", label: t("tabs.overview"), icon: BarChart },
    { key: "MARKET_PRICES", label: t("tabs.marketPrices"), icon: Activity },
    { key: "AI_REVIEWS", label: t("tabs.aiReviews"), icon: FileText },
    { key: "COLLECTOR", label: t("tabs.collectors"), icon: CheckCircle },
    { key: "BANNED", label: t("tabs.banned"), icon: Ban },
  ];

  const [activeTab, setActiveTab] = React.useState<TabKind>("OVERVIEW");
  const [overview, setOverview] = React.useState<AdminOverview | null>(null);
  const [prices, setPrices] = React.useState<Record<string, number>>({});
  const [editingPrice, setEditingPrice] = React.useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = React.useState<string>("");
  const [reports, setReports] = React.useState<WasteAnalysisReport[]>([]);
  const [collectors, setCollectors] = React.useState<CollectorWithUser[]>([]);
  
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  
  const [rejectCollectorId, setRejectCollectorId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");

  const fetchAll = React.useCallback(async () => {
    try {
      const [overviewRes, pricesRes, reportsRes, collectorsRes] = await Promise.all([
        getOverview(),
        getMarketPrices(),
        getWasteAnalysisReports(),
        getCollectors()
      ]);
      setOverview(overviewRes);
      setPrices(pricesRes.prices);
      setReports(reportsRes.items);
      setCollectors(collectorsRes.items);
      setError(null);
    } catch (err: any) {
      setError(err.message || t("errors.loadFailed"));
    } finally {
      setIsDataLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    if (!isAuthLoading && user && user.role === "ADMIN") {
      fetchAll();
    }
  }, [fetchAll, isAuthLoading, user]);

  const handleCollectorAction = async (id: string, action: "APPROVE" | "REJECT") => {
    if (action === "REJECT") {
      setRejectCollectorId(id);
      setRejectReason("");
      return;
    }
    try {
      await verifyCollector(id, action);
      setSuccessMsg(t("messages.collectorApproved"));
      fetchAll();
    } catch (err: any) {
      setError(err.message || t("errors.updateCollectorFailed"));
    }
  };

  const handleBanAction = async (id: string, action: "BAN" | "UNBAN") => {
    try {
      await banCollector(id, action);
      setSuccessMsg(action === "BAN" ? t("messages.collectorBanned") : t("messages.collectorUnbanned"));
      fetchAll();
    } catch (err: any) {
      setError(err.message || t("errors.updateCollectorFailed"));
    }
  };

  const submitRejection = async () => {
    if (!rejectCollectorId) return;
    try {
      await verifyCollector(rejectCollectorId, "REJECT", rejectReason.trim() || undefined);
      setSuccessMsg(t("messages.collectorRejected"));
      fetchAll();
    } catch (err: any) {
      setError(err.message || t("errors.rejectCollectorFailed"));
    } finally {
      setRejectCollectorId(null);
      setRejectReason("");
    }
  };

  const savePrice = async (category: string) => {
    try {
      const p = parseFloat(editPriceValue);
      if (isNaN(p) || p < 0) throw new Error(t("errors.invalidPrice"));
      await updateMarketPrice(category, p);
      setSuccessMsg(t("messages.priceUpdated", { category: t(`wasteCategories.${category}` as any), price: p }));
      setEditingPrice(null);
      fetchAll();
    } catch (err: any) {
      setError(err.message || t("errors.updatePriceFailed"));
    }
  };

  const handleReportAction = async (id: string, action: "REVIEWED" | "DISMISSED") => {
    try {
      await updateWasteAnalysisReview(id, action);
      setSuccessMsg(t("messages.reportMarkedAs", { status: action === "REVIEWED" ? t("reportStatusLabels.reviewed") : t("reportStatusLabels.dismissed") }));
      fetchAll();
    } catch (err: any) {
      setError(err.message || t("errors.updateReportFailed"));
    }
  };

  if (isAuthLoading || isDataLoading || !user || user.role !== "ADMIN") {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  const pendingCounts: Record<TabKind, number> = {
    OVERVIEW: 0,
    MARKET_PRICES: 0,
    // Sourced from /admin/overview's real counts, not the (paginated) list
    // lengths below — reports/collectors are capped to a page size and
    // would otherwise silently understate these badges once either list
    // grows past that page.
    AI_REVIEWS: overview?.pendingWasteAnalysisReviews ?? 0,
    COLLECTOR: overview?.pendingCollectors ?? 0,
    BANNED: 0,
  };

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

      <div className="flex gap-2 mb-8 border-b border-neutral-200 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "px-4 py-3 text-body-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-2 whitespace-nowrap",
              activeTab === tab.key
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-neutral-500 hover:text-neutral-700",
            )}
          >
            <Icon icon={tab.icon} size="sm" />
            {tab.label}
            {pendingCounts[tab.key] > 0 && (
              <span className="ml-2 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-800 text-xs font-semibold h-5 min-w-5 px-1.5">
                {pendingCounts[tab.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "OVERVIEW" && overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-slide-up">
          <Card className="p-6">
            <h3 className="text-body-sm font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("stats.activeRoutes")}</h3>
            <p className="text-h2 font-bold text-neutral-900">{overview.activeRoutes}</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-body-sm font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("stats.pendingPickups")}</h3>
            <p className="text-h2 font-bold text-amber-600">{overview.pendingPickups}</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-body-sm font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("stats.completedToday")}</h3>
            <p className="text-h2 font-bold text-success-600">{overview.completedPickupsToday}</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-body-sm font-semibold text-neutral-500 uppercase tracking-wider mb-2">{t("stats.pendingCollectors")}</h3>
            <p className="text-h2 font-bold text-neutral-900">{overview.pendingCollectors}</p>
          </Card>
        </div>
      )}

      {activeTab === "MARKET_PRICES" && (
        <div className="animate-slide-up">
          <Card className="p-6 bg-white">
            <div className="mb-6">
              <h2 className="text-h3 text-neutral-900">{t("marketPrices.title")}</h2>
              <p className="text-body-sm text-neutral-500">
                {t("marketPrices.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {["PLASTIC", "PAPER", "ORGANIC", "GLASS", "METAL", "ELECTRONIC", "OTHER"].map(category => (
                <div key={category} className="flex items-center justify-between p-4 border border-neutral-200 rounded-xl bg-neutral-50">
                  <span className="font-semibold text-neutral-800">{t(`wasteCategories.${category}` as any)}</span>
                  {editingPrice === category ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={editPriceValue}
                        onChange={(e) => setEditPriceValue(e.target.value)}
                        className="w-24 h-9"
                        autoFocus
                      />
                      <Button variant="primary" onClick={() => savePrice(category)} className="px-3 h-9">
                        <Icon icon={Save} size="sm" />
                      </Button>
                      <Button variant="secondary" onClick={() => setEditingPrice(null)} className="px-3 h-9">
                        {t("marketPrices.cancel")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span className="text-body font-bold text-primary-700">
                        {prices[category] !== undefined ? `${prices[category]} ৳` : t("marketPrices.notSet")}
                      </span>
                      <button onClick={() => { setEditingPrice(category); setEditPriceValue(prices[category]?.toString() || "0"); }} className="text-neutral-400 hover:text-primary-600 transition-colors">
                        <Icon icon={Edit3} size="sm" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {activeTab === "AI_REVIEWS" && (
        <div className="animate-slide-up flex flex-col gap-6">
          <div className="mb-2">
            <h2 className="text-h3 text-neutral-900">{t("aiReviews.title")}</h2>
            <p className="text-body-sm text-neutral-500">
              {t("aiReviews.subtitle")}
            </p>
          </div>

          {reports.length === 0 ? (
            <Card className="py-12 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
              <p className="text-body font-medium text-neutral-900">{t("aiReviews.emptyTitle")}</p>
              <p className="text-body-sm text-neutral-500 mt-1">{t("aiReviews.emptySubtitle")}</p>
            </Card>
          ) : (
            reports.map(report => (
              <Card key={report.id} className="p-0 overflow-hidden flex flex-col md:flex-row border border-amber-200">
                <div className="md:w-1/3 bg-neutral-100 p-4 border-r border-neutral-200 flex flex-col items-center justify-center">
                  {report.photoUrls.length > 0 ? (
                    <img src={report.photoUrls[0]} alt="Waste" className="rounded-lg max-h-48 object-cover shadow-sm" />
                  ) : (
                    <div className="h-32 w-full bg-neutral-200 rounded-lg flex items-center justify-center">{t("aiReviews.noPhoto")}</div>
                  )}
                </div>
                <div className="p-6 md:w-2/3 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-h4 font-bold text-neutral-900">{report.suggestedCategory || t("aiReviews.unknownCategory")}</h3>
                        <p className="text-body-sm text-neutral-500">{t("aiReviews.confidence", { value: report.confidence ? (report.confidence * 100).toFixed(0) : "0" })}</p>
                      </div>
                      <StatusPill tone="warning">{t("aiReviews.needsReview")}</StatusPill>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <PropertyItem label={t("aiReviews.objectType")} value={report.objectType} />
                      <PropertyItem label={t("aiReviews.visualCondition")} value={report.visualCondition} />
                    </div>

                    <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-100 mb-4">
                      <span className="text-[11px] font-semibold tracking-wider uppercase text-neutral-500 block mb-1">{t("aiReviews.reasonForFlag")}</span>
                      <span className="text-body-sm text-amber-700">{report.reviewReason || t("aiReviews.defaultReviewReason")}</span>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-neutral-100">
                    <Button variant="secondary" onClick={() => handleReportAction(report.id, "DISMISSED")}>
                      {t("aiReviews.dismiss")}
                    </Button>
                    <Button variant="primary" onClick={() => handleReportAction(report.id, "REVIEWED")}>
                      {t("aiReviews.approve")}
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === "COLLECTOR" && (
        <div className="animate-slide-up">
          <VerificationSection
            title={t("collectorsSection.title")}
            items={collectors}
            emptyPendingLabel={t("collectorsSection.emptyPending")}
            emptyVerifiedLabel={t("collectorsSection.emptyVerified")}
            onAction={handleCollectorAction}
            onBanAction={handleBanAction}
            renderDetails={(c) => (
              <>
                <PropertyItem label={t("collectorsSection.vehicle")} value={`${VEHICLE_TYPE_LABELS[c.vehicleType as keyof typeof VEHICLE_TYPE_LABELS] || c.vehicleType} (${c.vehicleNumber})`} />
                <PropertyItem label={t("collectorsSection.driverLicense")} value={c.licenseNumber} />
                <PropertyItem label={t("collectorsSection.nidNumber")} value={c.nidNumber} />
                <PropertyItem label={t("collectorsSection.presentAddress")} value={c.presentAddress} />
                <PropertyItem label={t("collectorsSection.permanentAddress")} value={c.permanentAddress} />
                <PropertyItem label={t("collectorsSection.serviceArea")} value={c.serviceArea} />
                {c.complaintCount > 0 && (
                  <PropertyItem
                    label={t("collectorsSection.complaints")}
                    value={<span className="text-error-700">{t("collectorsSection.complaintsCount", { count: c.complaintCount })}</span>}
                  />
                )}
              </>
            )}
          />
        </div>
      )}

      {activeTab === "BANNED" && (
        <div className="animate-slide-up">
          <h2 className="text-h3 text-neutral-900 mb-4">{t("bannedSection.title")}</h2>
          {collectors.filter((c) => c.user.isBanned).length === 0 ? (
            <Card className="py-12 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
              <p className="text-body font-medium text-neutral-500">{t("bannedSection.empty")}</p>
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {collectors.filter((c) => c.user.isBanned).map((c) => (
                <Card key={c.user.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-white border-2 border-error-100">
                  <div className="flex items-center gap-4">
                    <Avatar src={resolveAvatarUrl(c.user.avatarUrl)} name={c.user.fullName} size="lg" />
                    <div>
                      <h3 className="text-h4 font-bold text-neutral-900">{c.user.fullName}</h3>
                      <div className="text-body-sm text-neutral-600 flex flex-wrap gap-x-4 gap-y-1">
                        <span>{c.user.email}</span>
                        {c.user.phone && (
                          <>
                            <span className="text-neutral-300">•</span>
                            <span>{c.user.phone}</span>
                          </>
                        )}
                      </div>
                      {c.user.bannedAt && (
                        <p className="text-body-sm text-error-700 mt-1">
                          {t("bannedSection.bannedOn", { date: new Date(c.user.bannedAt).toLocaleDateString() })}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button variant="secondary" className="bg-white" onClick={() => handleBanAction(c.user.id, "UNBAN")}>
                    {t("verification.unban")}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={rejectCollectorId !== null}
        onClose={() => setRejectCollectorId(null)}
        title={t("rejectModal.title")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-body-sm text-neutral-600">
            {t("rejectModal.description")}
          </p>
          <Input
            label={t("rejectModal.reasonLabel")}
            placeholder={t("rejectModal.reasonPlaceholder")}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex gap-3 justify-end mt-4">
            <Button variant="secondary" onClick={() => setRejectCollectorId(null)}>{t("rejectModal.cancel")}</Button>
            <Button variant="destructive" onClick={submitRejection}>{t("rejectModal.confirm")}</Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
