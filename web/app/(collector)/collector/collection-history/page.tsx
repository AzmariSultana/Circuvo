"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { listCollectorHistory, type PickupRequestSummary } from "@/lib/api/pickups";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { MapPin, CheckCircle2, Star, X, Package, Calendar, Tag, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { WasteCategoryChip } from "@/components/WasteCategoryChip";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useTranslations } from "next-intl";
import { usePickupStatusLabel } from "@/lib/pickupStatus";

import { MakePaymentModal } from "@/components/MakePaymentModal";

function CollectionHistoryModal({ request, onClose }: { request: PickupRequestSummary; onClose: () => void }) {
  const t = useTranslations("collectorHistory");
  const [showPayment, setShowPayment] = React.useState(false);
  const totalEarned = request.bidAmountsPerKg ?
    request.items.reduce((sum, item) => sum + (item.exactWeightKg || 0) * (request.bidAmountsPerKg![item.category] || 0), 0)
    : null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-sm animate-fade-in">
        <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between p-6 border-b border-neutral-100 bg-neutral-50/50 shrink-0">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("modal.title")}</h2>
              <p className="text-sm text-neutral-500 mt-1">{t("modal.pickupId", { id: request.id.slice(0, 8) })}</p>
            </div>
            <button
              onClick={onClose}
              className="h-10 w-10 flex items-center justify-center rounded-full bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-100 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-sm font-semibold rounded-full uppercase tracking-wide flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {t("modal.collectionCompleted")}
                </span>
              </div>

              {totalEarned ? (
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border ${request.hasPayment ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-200'}`}>
                  <div>
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest mb-1">{t("modal.paymentStatus")}</p>
                    {request.hasPayment ? (
                      <div className="flex items-center gap-2 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-lg">{t("modal.paymentCompleted")}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-amber-700 font-bold">
                        <AlertCircle className="w-5 h-5" />
                        <span className="text-lg">{t("modal.paymentPending")}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {request.hasPayment ? (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => window.open(`/receipt/${request.id}`, '_blank')}>{t("modal.viewReceipt")}</Button>
                        <Button variant="primary" size="sm" onClick={() => window.open(`/receipt/${request.id}?download=true`, '_blank')}>{t("modal.downloadReceipt")}</Button>
                      </>
                    ) : (
                      <Button
                        variant="primary"
                        size="md"
                        className="w-full sm:w-auto shadow-sm"
                        onClick={() => setShowPayment(true)}
                      >
                        {t("modal.makePayment")}
                      </Button>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-4 bg-neutral-50 border border-neutral-100 rounded-xl p-4 mt-2">
                <div className="h-12 w-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Icon icon={MapPin} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("modal.location")}</p>
                  <p className="text-[14px] font-bold text-[#0F172A] line-clamp-1">{request.pickupFormattedAddress}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-4">
                <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide border-b border-[#E2E8F0] pb-2">
                  {t("modal.collectionInfo")}
                </h3>
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <Icon icon={Tag} className="text-emerald-500 shrink-0 mt-0.5" size="sm" />
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("modal.payableAmount")}</p>
                      <p className="text-[14px] font-bold text-[#0F172A]">
                        {totalEarned ? `৳${totalEarned.toLocaleString()}` : t("modal.na")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Icon icon={Calendar} className="text-blue-500 shrink-0 mt-0.5" size="sm" />
                    <div>
                      <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">{t("modal.completedDate")}</p>
                      <p className="text-[14px] font-bold text-[#0F172A]">
                        {format(new Date(request.updatedAt), "MMMM d, yyyy 'at' h:mm a")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <Icon icon={Package} className="text-purple-500 shrink-0 mt-0.5" size="sm" />
                  <div className="w-full">
                    <div className="flex flex-col gap-2 mt-1">
                      {request.items.map((item, i) => (
                        <div key={i} className="flex justify-between items-center bg-neutral-50 px-3 py-2 rounded-lg border border-neutral-100">
                          <span className="text-sm font-medium text-neutral-700 capitalize">{item.category.replace(/_/g, " ").toLowerCase()}</span>
                          <span className="text-sm font-bold text-neutral-900">
                            {item.exactWeightKg ? `${item.exactWeightKg} kg` : "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPayment && totalEarned && (
        <MakePaymentModal
          pickupId={request.id}
          amount={totalEarned}
          onClose={() => setShowPayment(false)}
          onSuccess={() => {
            setShowPayment(false);
            onClose(); // and maybe refresh page, but this is fine for now
          }}
        />
      )}
    </>
  );
}

export default function CollectionHistoryPage() {
  const t = useTranslations("collectorHistory");
  const PICKUP_STATUS_LABEL = usePickupStatusLabel();
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = React.useState(true);

  const [selectedRequest, setSelectedRequest] = React.useState<PickupRequestSummary | null>(null);

  const fetchProfile = React.useCallback(() => {
    setIsProfileLoading(true);
    getMyProfile()
      .then((res) => setProfile(res.user))
      .catch(() => setProfile(null))
      .finally(() => setIsProfileLoading(false));
  }, []);

  React.useEffect(() => {
    if (user) {
      fetchProfile();
    } else {
      setIsProfileLoading(false);
    }
  }, [user, fetchProfile]);

  const fetchPage = React.useCallback(
    (cursor: string | undefined) => listCollectorHistory({ cursor }),
    [],
  );
  const {
    items: requests,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    error,
  } = useCursorPagination(fetchPage);
  const isLoading = isInitialLoading;
  const errorMsg = error ? error.message || t("loadError") : null;

  if (isAuthLoading || isProfileLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  const isApproved = profile?.collectorProfile?.verificationStatus === "APPROVED";

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {/* Force hot reload */}
        {errorMsg && <ErrorBanner>{errorMsg}</ErrorBanner>}

        {!isApproved ? (
          <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
            <Icon icon={AlertCircle} className="text-blue-600 mt-0.5 shrink-0" />
            <div className="flex-1">
              <h3 className="text-body font-bold text-blue-900">{t("pendingVerification.title")}</h3>
              <p className="mt-1 text-body-sm text-blue-700">
                {t("pendingVerification.description")}
              </p>
            </div>
          </div>
        ) : (
          <>
            {isLoading ? (
              <p className="text-[#64748B] text-[12px]">{t("loading")}</p>
            ) : requests.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center min-h-[200px] flex flex-col justify-center items-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-300 mx-auto mb-3" />
                <h3 className="text-[14px] font-bold text-[#0F172A] mb-1">{t("empty.title")}</h3>
                <p className="text-[11px] font-medium text-[#64748B]">
                  {t("empty.description")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {requests.map((req) => {
                  const totalEarned = req.bidAmountsPerKg ?
                    req.items.reduce((sum, item) => sum + (item.exactWeightKg || 0) * (req.bidAmountsPerKg![item.category] || 0), 0)
                    : null;

                  return (
                    <div key={req.id} className="bg-white border border-[#E2E8F0] rounded-md p-4 flex flex-col gap-3 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded border border-emerald-100 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700">
                            {PICKUP_STATUS_LABEL.COMPLETED}
                          </span>
                          <span className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider">
                            {t('card.idLabel')}
                          </span>
                          <span className="text-[11px] font-bold text-[#475569] bg-[#F1F5F9] px-2 py-0.5 rounded">
                            #{req.id.slice(-6).toUpperCase()}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-[14px] font-bold text-[#0F172A] line-clamp-1">{req.pickupFormattedAddress}</h3>
                        <p className="text-[11px] font-medium text-[#64748B] mt-0.5">
                          {t("card.completedDate", { date: format(new Date(req.updatedAt), "MMM d, yyyy") })}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2 text-[12px] text-[#475569]">
                        <div className="flex items-center gap-2">
                          <Package size={14} className="text-[#94A3B8] flex-shrink-0" />
                          <div className="flex flex-wrap gap-1">
                            {req.items.map((item, i) => (
                              <WasteCategoryChip key={i} category={item.category} className="scale-75 origin-left -my-1" />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-auto pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#64748B] mb-0.5">{t("card.materials")}</p>
                          <p className="text-[14px] font-bold text-[#0F172A]">
                            {req.items.length} {req.items.length === 1 ? t("card.item") : t("card.items")}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#64748B] mb-0.5">{t("card.earned")}</p>
                          <p className="text-[14px] font-bold text-primary-600 truncate">
                            {totalEarned ? `৳${totalEarned.toLocaleString()}` : t("card.na")}
                          </p>
                        </div>
                      </div>

                      <div className="pt-2">
                        <Button variant="secondary" size="sm" className="w-full text-[12px] h-8" onClick={() => setSelectedRequest(req)}>
                          {t("card.viewDetails")}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {hasMore && (
              <div className="flex justify-center mt-6">
                <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
              </div>
            )}
          </>
        )}

        {selectedRequest && (
          <CollectionHistoryModal
            request={selectedRequest}
            onClose={() => setSelectedRequest(null)}
          />
        )}
      </div>
    </PageContainer>
  );
}
