"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Badge, Empty, Panel, SecondaryButton, errorText, useFormat } from "@/components/staff/StaffUI";
import { getInboundRequests, updateInboundRequest, type InboundKind, type InboundRequest } from "@/lib/api/launch";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

/** Messages from the public site: contact form, government partnership and business requests. */
export default function AdminRequestsPage() {
  const { user } = useRequireRole(["ADMIN"], { loginRedirectTo: "/admin/login", forbiddenRedirectTo: "/admin/login" });
  const L = useL();
  const f = useFormat();
  const [kind, setKind] = React.useState<InboundKind | undefined>(undefined);
  const [rows, setRows] = React.useState<InboundRequest[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    getInboundRequests(kind)
      .then((r) => setRows(r.requests))
      .catch((e) => setError(errorText(e, L)));
  }, [kind, L]);
  React.useEffect(() => {
    if (user) load();
  }, [user, load]);

  const kindLabel = (k: InboundKind) => ({ CONTACT: L("যোগাযোগ", "Contact"), GOVERNMENT: L("সরকারি অংশীদারিত্ব", "Government partnership"), BUSINESS: L("ব্যবসা", "Business") })[k];
  const statusLabel = (s: InboundRequest["status"]) => ({ NEW: L("নতুন", "New"), IN_PROGRESS: L("চলছে", "In progress"), CLOSED: L("শেষ", "Closed") })[s];

  const setStatus = async (id: string, status: InboundRequest["status"]) => {
    try {
      await updateInboundRequest(id, status);
      load();
    } catch (e) {
      setError(errorText(e, L));
    }
  };

  if (!user) return null;
  return (
    <PageContainer className="flex max-w-5xl flex-col gap-5 py-6 lg:py-8">
      <PageHeader title={L("অনুরোধ ও বার্তা", "Requests & messages")} subtitle={L("ওয়েবসাইট থেকে আসা যোগাযোগ ও অংশীদারিত্বের অনুরোধ।", "Contact and partnership requests from the website.")} className="mb-0" />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="flex flex-wrap gap-2">
        {([undefined, "CONTACT", "GOVERNMENT", "BUSINESS"] as const).map((k) => (
          <button
            key={k ?? "ALL"}
            type="button"
            onClick={() => setKind(k)}
            className={cn("min-h-[40px] rounded-xl px-4 text-[14px] font-semibold", kind === k ? "bg-primary-700 text-white" : "border border-neutral-200 bg-white text-neutral-700")}
          >
            {k ? kindLabel(k) : L("সব", "All")}
          </button>
        ))}
      </div>
      <Panel>
        {rows === null ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : rows.length === 0 ? (
          <Empty>{L("কোনো অনুরোধ নেই।", "No requests.")}</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{r.organizationName || r.contactName}</span>
                  <Badge tone="blue">{kindLabel(r.kind)}</Badge>
                  <Badge tone={r.status === "NEW" ? "amber" : r.status === "CLOSED" ? "neutral" : "green"}>{statusLabel(r.status)}</Badge>
                  <span className="text-[13px] text-neutral-500">{f.date(r.createdAt)}</span>
                </div>
                <p className="text-[14px] text-neutral-700">
                  {[r.contactName, r.organizationType, r.cityCorporation, r.email, r.phone].filter(Boolean).join(" · ")}
                </p>
                <p className="whitespace-pre-wrap text-[15px] text-neutral-900">{r.message}</p>
                <div className="flex flex-wrap gap-2">
                  {r.email && (
                    <a className="inline-flex min-h-[44px] items-center rounded-lg border border-primary-600 px-4 text-[14px] font-semibold text-primary-800" href={`mailto:${r.email}`}>
                      {L("ইমেইল করুন", "Email")}
                    </a>
                  )}
                  {r.status !== "IN_PROGRESS" && <SecondaryButton onClick={() => void setStatus(r.id, "IN_PROGRESS")}>{L("কাজ চলছে", "Mark in progress")}</SecondaryButton>}
                  {r.status !== "CLOSED" && <SecondaryButton onClick={() => void setStatus(r.id, "CLOSED")}>{L("শেষ", "Close")}</SecondaryButton>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </PageContainer>
  );
}
