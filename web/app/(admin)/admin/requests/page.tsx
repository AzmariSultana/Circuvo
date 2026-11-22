"use client";

import * as React from "react";
import { Mail, RefreshCw } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";
import { errorText, useFormat } from "@/components/staff/StaffUI";
import { getInboundRequests, updateInboundRequest, type InboundKind, type InboundRequest } from "@/lib/api/launch";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const PREVIEW = 10;

/** Messages from the public site: contact form, government partnership and business requests. */
export default function AdminRequestsPage() {
  const { user } = useRequireRole(["ADMIN"], { loginRedirectTo: "/admin/login", forbiddenRedirectTo: "/admin/login" });
  const L = useL();
  const f = useFormat();
  const [kind, setKind] = React.useState<InboundKind | undefined>(undefined);
  const [rows, setRows] = React.useState<InboundRequest[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const load = React.useCallback(() => {
    getInboundRequests(kind)
      .then((r) => {
        setError(null);
        setRows(r.requests);
      })
      .catch((e) => setError(errorText(e, L)));
  }, [kind, L]);
  React.useEffect(() => {
    if (user) load();
  }, [user, load]);

  const kindLabel = (k: InboundKind) =>
    ({ CONTACT: L("যোগাযোগ", "Contact"), GOVERNMENT: L("সরকারি অংশীদারিত্ব", "Government partnership"), BUSINESS: L("ব্যবসা", "Business") })[k];
  const statusLabel = (s: InboundRequest["status"]) =>
    ({ NEW: L("নতুন", "New"), IN_PROGRESS: L("চলছে", "In progress"), CLOSED: L("শেষ", "Closed") })[s];
  const statusCls = (s: InboundRequest["status"]) =>
    s === "NEW" ? "bg-warning-50 text-warning-700" : s === "CLOSED" ? "bg-neutral-100 text-neutral-600" : "bg-[#EAF7F0] text-[#147D64]";

  const setStatus = async (id: string, status: InboundRequest["status"]) => {
    setBusyId(id);
    try {
      await updateInboundRequest(id, status);
      load();
    } catch (e) {
      setError(errorText(e, L));
    } finally {
      setBusyId(null);
    }
  };

  if (!user) return null;
  const list = rows ?? [];
  const visible = showAll ? list : list.slice(0, PREVIEW);
  const pill = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors disabled:opacity-50";

  return (
    <PageContainer className="max-w-7xl py-8 lg:py-10">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{L("যোগাযোগের অনুরোধ", "Contact requests")}</h1>
          <p className={portalType.pageIntro}>
            {L("ওয়েবসাইট থেকে আসা যোগাযোগ ও অংশীদারিত্বের অনুরোধ।", "Contact and partnership requests from the website.")}
          </p>
        </div>
        <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap rounded-full border border-[#DFECE5] bg-white p-1" role="tablist">
            {([undefined, "CONTACT", "GOVERNMENT", "BUSINESS"] as const).map((k) => (
              <button
                key={k ?? "ALL"}
                type="button"
                role="tab"
                aria-selected={kind === k}
                onClick={() => {
                  setKind(k);
                  setShowAll(false);
                }}
                className={cn(
                  "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors",
                  kind === k ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
                )}
              >
                {k ? kindLabel(k) : L("সব", "All")}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={load}
            aria-label={L("রিফ্রেশ", "Refresh")}
            title={L("রিফ্রেশ", "Refresh")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

      {rows === null ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">
          {L("লোড হচ্ছে...", "Loading...")}
        </div>
      ) : list.length === 0 ? (
        <div className="flex items-center gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Mail className="h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <p className="text-body-sm text-neutral-600">
            {kind ? L("এই ধরনের কোনো অনুরোধ নেই।", "No requests of this type.") : L("এখনো কোনো অনুরোধ আসেনি।", "No requests yet.")}
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <ul className="divide-y divide-neutral-100">
            {visible.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">{r.organizationName || r.contactName}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(r.status))}>{statusLabel(r.status)}</span>
                    <span className="text-caption text-neutral-500">
                      {kindLabel(r.kind)} · {f.date(r.createdAt)}
                    </span>
                  </p>
                  <p className="text-caption text-neutral-500">
                    {[r.organizationName ? r.contactName : null, r.organizationType, r.cityCorporation, r.email, r.phone].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-body-sm text-neutral-800">{r.message}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {r.email && (
                    <a href={`mailto:${r.email}`} className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]")}>
                      {L("ইমেইল করুন", "Email")}
                    </a>
                  )}
                  {r.status === "NEW" && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void setStatus(r.id, "IN_PROGRESS")}
                      className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
                    >
                      {L("কাজ শুরু", "Start")}
                    </button>
                  )}
                  {r.status !== "CLOSED" ? (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void setStatus(r.id, "CLOSED")}
                      className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}
                    >
                      {L("শেষ করুন", "Close")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void setStatus(r.id, "IN_PROGRESS")}
                      className={cn(pill, "text-neutral-600 hover:bg-neutral-50")}
                    >
                      {L("আবার খুলুন", "Reopen")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {list.length > PREVIEW && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {showAll ? L("কম দেখুন", "Show less") : L(`সব ${f.num(list.length)}টি দেখুন`, `Show all ${list.length}`)}
              </button>
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
}
