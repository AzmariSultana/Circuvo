"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { getAdminGlobalAuditLogs, type AdminAuditLogEntry } from "@/lib/api/admin";
import { cn } from "@/lib/utils";
import { resolveApiError } from "@/lib/apiError";

const PREVIEW = 20;

export default function AdminAuditLogsPage() {
  const L = useL();
  const tAudit = useTranslations("adminAudit");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const entityLabel = (e: string) =>
    ({
      PICKUP: L("পিকআপ", "Pickup"),
      COLLECTOR: L("কালেক্টর", "Collector"),
      DEALER: L("ডিলার", "Dealer"),
      HOUSEHOLD: L("পরিবার", "Household"),
      ADMIN: L("অ্যাডমিন", "Admin"),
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
  const roleLabel = (r: string) =>
    ({ GOVERNMENT: L("সরকারি", "Government"), DEALER: L("ডিলার", "Dealer"), COLLECTOR: L("কালেক্টর", "Collector") } as Record<string, string>)[r] ?? r;
  const [logs, setLogs] = React.useState<AdminAuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  React.useEffect(() => {
    getAdminGlobalAuditLogs(60)
      .then((res) => setLogs(res.logs ?? []))
      .catch((err: unknown) =>
        setError(resolveApiError(err, tErrors, tFields, L("অডিট লগ আনা যায়নি।", "Failed to load audit logs."))),
      )
      .finally(() => setIsLoading(false));
  }, [L, tErrors, tFields]);

  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(L("bn-BD", "en-GB"), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(iso));
  const visible = showAll ? logs : logs.slice(0, PREVIEW);

  return (
    <PageContainer className="max-w-7xl py-8 lg:py-10">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("অডিট লগ", "Audit log")}</h1>
          <p className={portalType.pageIntro}>
            {L(
              "পিকআপ, কালেক্টর, ডিলার, অভিযোগ ও সেটিংসে কে কী বদলেছেন তার স্থায়ী রেকর্ড।",
              "A permanent record of who changed what across pickups, collectors, dealers, complaints and settings.",
            )}
          </p>
        </div>
      </section>

      {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

      {isLoading ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">
          {L("লোড হচ্ছে...", "Loading...")}
        </div>
      ) : logs.length === 0 ? (
        <div className="flex items-center gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <ShieldCheck className="h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <p className="text-body-sm text-neutral-600">{L("এখনো কোনো কাজ রেকর্ড হয়নি।", "Nothing recorded yet.")}</p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <ul className="divide-y divide-neutral-100">
            {visible.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-6">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">
                      {tAudit.has(`actions.${entry.action}`) ? tAudit(`actions.${entry.action}`) : entry.action}
                    </span>
                    <span className="text-caption text-neutral-500">
                      {entityLabel(entry.entityType)} · {entry.entityId.slice(0, 10)}
                    </span>
                  </p>
                  {entry.reason && (
                    <p className="text-caption text-neutral-600 break-words">
                      {L("কারণ", "Reason")}: {entry.reason}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-caption sm:text-right">
                  <p className="font-semibold text-neutral-800">
                    {entry.admin?.fullName || L("অ্যাডমিন", "Admin")}
                    {entry.actorRole && entry.actorRole !== "ADMIN" && (
                      <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-600">{roleLabel(entry.actorRole)}</span>
                    )}
                  </p>
                  <p className="text-neutral-500">{fmt(entry.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
          {logs.length > PREVIEW && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {showAll ? L("কম দেখুন", "Show less") : L("আরও দেখুন", "Show more")}
              </button>
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
}
