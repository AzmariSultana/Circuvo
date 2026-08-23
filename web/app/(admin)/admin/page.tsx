"use client";

import * as React from "react";
import {
  getCollectors,
  verifyCollector,
  type CollectorWithUser,
} from "@/lib/api/admin";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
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

type EntityKind = "COLLECTOR";

interface VerifiableUser {
  verificationStatus: VerificationStatus;
  verificationRejectionReason?: string | null;
  user: { id: string; email: string; phone: string | null; fullName: string; avatarUrl: string | null };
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
}: {
  title: string;
  items: T[];
  emptyPendingLabel: string;
  emptyVerifiedLabel: string;
  renderDetails: (item: T) => React.ReactNode;
  onAction: (id: string, action: "APPROVE" | "REJECT") => void;
}) {
  const pending = items.filter((c) => c.verificationStatus === "PENDING");
  const verified = items.filter((c) => c.verificationStatus !== "PENDING");

  return (
    <div className="flex flex-col gap-12">
      <section>
        <h2 className="text-h3 text-neutral-900 mb-4">Awaiting Verification</h2>
        {pending.length === 0 ? (
          <Card className="py-12 text-center flex flex-col items-center justify-center bg-neutral-50 border border-dashed border-neutral-300 shadow-none rounded-2xl">
            <p className="text-body font-medium text-neutral-900">No pending approvals</p>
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
                        <StatusPill tone="warning">Pending Verification</StatusPill>
                        {item.verificationRejectionReason && (
                          <StatusPill tone="error">Previously Rejected</StatusPill>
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
                          <strong className="font-semibold block mb-0.5">Previous Rejection Reason:</strong>
                          {item.verificationRejectionReason}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                    <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "REJECT")}>
                      Reject
                    </Button>
                    <Button variant="primary" className="flex-1 md:flex-none" onClick={() => onAction(item.user.id, "APPROVE")}>
                      Approve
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
                          {item.verificationStatus === "APPROVED" ? "Approved" : "Rejected"}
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
                    {item.verificationStatus === "APPROVED" ? (
                      <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "REJECT")}>
                        Revoke Approval
                      </Button>
                    ) : (
                      <Button variant="secondary" className="bg-white flex-1 md:flex-none" onClick={() => onAction(item.user.id, "APPROVE")}>
                        Approve Now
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

const TABS: { key: EntityKind; label: string }[] = [
  { key: "COLLECTOR", label: "Collectors" },
];

export default function AdminDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], { 
    loginRedirectTo: "/admin/login", 
    forbiddenRedirectTo: "/admin/login" 
  });
  
  const [activeTab, setActiveTab] = React.useState<EntityKind>("COLLECTOR");
  const [collectors, setCollectors] = React.useState<CollectorWithUser[]>([]);
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  
  const [rejectCollectorId, setRejectCollectorId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");

  const fetchAll = React.useCallback(async () => {
    try {
      const collectorsRes = await getCollectors();
      setCollectors(collectorsRes.collectors);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load pending verifications.");
    } finally {
      setIsDataLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!isAuthLoading && user) {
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
      setSuccessMsg(`Collector approved.`);
      fetchAll();
    } catch (err: any) {
      setError(err.message || "Failed to update collector.");
    }
  };

  const submitRejection = async () => {
    if (!rejectCollectorId) return;
    try {
      await verifyCollector(rejectCollectorId, "REJECT", rejectReason.trim() || undefined);
      setSuccessMsg("Collector rejected.");
      fetchAll();
    } catch (err: any) {
      setError(err.message || "Failed to reject collector.");
    } finally {
      setRejectCollectorId(null);
      setRejectReason("");
    }
  };

  if (isAuthLoading || isDataLoading || !user) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">Loading admin dashboard…</p>
      </PageContainer>
    );
  }

  const pendingCounts: Record<EntityKind, number> = {
    COLLECTOR: collectors.filter((c) => c.verificationStatus === "PENDING").length,
  };

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title="Admin Dashboard" 
        subtitle="Review and verify new collector registrations." 
      />

      {successMsg && (
        <div className="mb-8 p-4 bg-success-50 text-success-700 rounded-xl border border-success-200">
          {successMsg}
        </div>
      )}
      {error && <ErrorBanner title="Action failed" className="mb-8">{error}</ErrorBanner>}

      <div className="flex gap-2 mb-8 border-b border-neutral-200">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "px-4 py-3 text-body-sm font-medium border-b-2 -mb-px transition-colors",
              activeTab === tab.key
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-neutral-500 hover:text-neutral-700",
            )}
          >
            {tab.label}
            {pendingCounts[tab.key] > 0 && (
              <span className="ml-2 inline-flex items-center justify-center rounded-full bg-amber-100 text-amber-800 text-xs font-semibold h-5 min-w-5 px-1.5">
                {pendingCounts[tab.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "COLLECTOR" && (
        <VerificationSection
          title="Collectors"
          items={collectors}
          emptyPendingLabel="All caught up!"
          emptyVerifiedLabel="No verified collectors yet"
          onAction={handleCollectorAction}
          renderDetails={(c) => (
            <>
              <PropertyItem label="Vehicle" value={`${VEHICLE_TYPE_LABELS[c.vehicleType as keyof typeof VEHICLE_TYPE_LABELS]} (${c.vehicleNumber})`} />
              <PropertyItem label="Driver License" value={c.licenseNumber} />
              <PropertyItem label="NID Number" value={c.nidNumber} />
              <PropertyItem label="Present Address" value={c.presentAddress} />
              <PropertyItem label="Permanent Address" value={c.permanentAddress} />
              <PropertyItem label="Service Area" value={c.serviceArea} />
            </>
          )}
        />
      )}

      <Modal 
        isOpen={rejectCollectorId !== null} 
        onClose={() => setRejectCollectorId(null)}
        title="Reject Collector"
      >
        <div className="flex flex-col gap-4">
          <p className="text-body-sm text-neutral-600">
            Please provide a reason for rejecting this collector's verification. This will be shown to the user.
          </p>
          <Input 
            label="Rejection Reason (Optional)"
            placeholder="e.g., ID is blurry, License expired..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex gap-3 justify-end mt-4">
            <Button variant="secondary" onClick={() => setRejectCollectorId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={submitRejection}>Reject Collector</Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
