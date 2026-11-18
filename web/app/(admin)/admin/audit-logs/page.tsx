"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ShieldAlert, Clock } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { RecyclingHeroArtwork } from "@/components/illustrations/EcoIllustrations";
import { getAdminGlobalAuditLogs, type AdminAuditLogEntry } from "@/lib/api/admin";

export default function AdminAuditLogsPage() {
  const L = useL();
  const tAudit = useTranslations("adminAudit");
  const entityLabel = (e: string) =>
    ({
      PICKUP: L("পিকআপ", "Pickup"),
      COLLECTOR: L("কালেক্টর", "Collector"),
      DEALER: L("ডিলার", "Dealer"),
      HOUSEHOLD: L("পরিবার", "Household"),
      COMPLAINT: L("অভিযোগ", "Complaint"),
      PAYMENT: L("পেমেন্ট", "Payment"),
      WASTE_REVIEW: L("ছবি যাচাই", "Photo review"),
      HANDOVER: L("হস্তান্তর", "Handover"),
      SUPPORT_THREAD: L("সহায়তা", "Support"),
      SETTINGS: L("সেটিংস", "Settings"),
      DEALER_TRANSACTION: L("ডিলার বিক্রি", "Dealer sale"),
      PROGRAM: L("কার্যক্রম", "Programme"),
      FACILITY: L("গ্রহণকেন্দ্র", "Facility"),
      PARTNER: L("অংশীদার", "Partner"),
      REPORT: L("রিপোর্ট", "Report"),
      CATEGORY: L("জিনিসের ধরন", "Material"),
      PRICE: L("দাম", "Price"),
      INBOUND_REQUEST: L("যোগাযোগ অনুরোধ", "Contact request"),
    })[e] ?? e;
  const [logs, setLogs] = React.useState<AdminAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    getAdminGlobalAuditLogs(60)
      .then((res) => setLogs(res.logs ?? []))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : L("অডিট লগ আনা যায়নি।", "Failed to load audit logs.")),
      )
      .finally(() => setIsLoading(false));
  }, [L]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E1F5EB] text-[#00734D] border border-[#BFDFCF] shadow-sm">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-h1 font-bold text-neutral-900">
              {L("প্ল্যাটফর্ম অডিট লগ", "Platform Audit Logs")}
            </h1>
            <p className="text-body-sm text-neutral-600">
              {L("পিকআপ, কালেক্টর, ডিলার ও অভিযোগে অ্যাডমিনের সব কাজের অপরিবর্তনীয় রেকর্ড।", "Immutable trail of administrative actions across pickups, collectors, dealers, and complaints.")}
            </p>
          </div>
        </div>
        <div className="hidden lg:block w-[200px] shrink-0 -my-3 pointer-events-none select-none">
          <RecyclingHeroArtwork className="w-full h-auto" />
        </div>
      </section>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-neutral-100" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-body-sm text-neutral-500">
            {L("এখনো কোনো অ্যাডমিন কার্যক্রম রেকর্ড হয়নি।", "No administrative audit events recorded yet.")}
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-primary-50 px-3 py-1 font-data text-caption font-bold text-primary-800 border border-primary-200">
                      {tAudit.has(`actions.${entry.action}`) ? tAudit(`actions.${entry.action}`) : entry.action}
                    </span>
                    <span className="text-body-sm font-semibold text-neutral-900">
                      {entityLabel(entry.entityType)} · <code className="font-data text-caption">{entry.entityId.slice(0, 10)}</code>
                    </span>
                  </div>
                  {entry.reason && (
                    <p className="text-caption text-neutral-600 mt-1">{L("কারণ", "Reason")}: {entry.reason}</p>
                  )}
                </div>

                <div className="text-left sm:text-right text-caption text-neutral-500">
                  <p className="font-semibold text-neutral-800">
                    {entry.admin?.fullName || L("অ্যাডমিন", "Admin")}
                    {entry.actorRole && entry.actorRole !== "ADMIN" && (
                      <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">
                        {({ GOVERNMENT: L("সরকারি", "Government"), DEALER: L("ডিলার", "Dealer"), COLLECTOR: L("কালেক্টর", "Collector") } as Record<string, string>)[entry.actorRole] ?? entry.actorRole}
                      </span>
                    )}
                  </p>
                  <p className="inline-flex items-center gap-1 font-data">
                    <Clock className="h-3 w-3" />
                    {new Date(entry.createdAt).toLocaleString(L("bn-BD", "en-GB"), { timeZone: "Asia/Dhaka" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
