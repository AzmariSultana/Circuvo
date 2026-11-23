"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useL } from "@/lib/useL";
import { useMaterialName } from "@/lib/materials";
import { getAdminDealerDetail, type AdminDealerDetail } from "@/lib/api/admin";
import { resolveAvatarUrl } from "@/lib/api/users";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { cn } from "@/lib/utils";
import { resolveApiError } from "@/lib/apiError";
import { formatAdminDateTime } from "../../_lib/format";

/** Admin "Inspect" for a dealer: who they are, their business, what they bought and the admin history. */
export function DealerDetailPanel({ dealerId, onClose }: { dealerId: string; onClose: () => void }) {
  const L = useL();
  const locale = useLocale();
  const tAudit = useTranslations("adminAudit");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const materialName = useMaterialName();
  const [detail, setDetail] = React.useState<AdminDealerDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getAdminDealerDetail(dealerId)
      .then((d) => !cancelled && setDetail(d))
      .catch((err: unknown) => !cancelled && setError(resolveApiError(err, tErrors, tFields, L("তথ্য আনা যায়নি।", "Could not load details."))));
    return () => {
      cancelled = true;
    };
  }, [dealerId, L, tErrors, tFields]);

  const nf = (v: number, d = 0) => new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", { maximumFractionDigits: d }).format(v);
  const statusText: Record<string, string> = {
    PENDING: L("অপেক্ষমাণ", "Pending"),
    ACCEPTED: L("সম্পন্ন", "Completed"),
    REJECTED: L("বাতিল", "Rejected"),
    APPROVED: L("অনুমোদিত", "Approved"),
  };
  const auditLabel = (action: string) =>
    tAudit.has(`actions.${action}` as Parameters<typeof tAudit>[0])
      ? tAudit(`actions.${action}` as Parameters<typeof tAudit>[0])
      : tAudit("unknownAction", { action });

  const section = "border-t border-neutral-100 px-5 py-4";
  const label = "text-caption font-semibold uppercase tracking-wide text-neutral-500";

  if (error) return <div className="p-5"><ErrorBanner>{error}</ErrorBanner></div>;
  if (!detail) return <div className="p-5 text-body-sm text-neutral-500">{L("লোড হচ্ছে...", "Loading...")}</div>;

  const { dealer, totals, recentTransactions, inventory, auditLogs } = detail;
  const p = dealer.dealerProfile;
  const status = p?.verificationStatus ?? "PENDING";
  const done = totals.ACCEPTED ?? { count: 0, kg: 0, bdt: 0 };
  const rows: [string, string | null | undefined][] = [
    [L("ব্যবসার নাম", "Business name"), p?.businessName],
    [L("ট্রেড লাইসেন্স", "Trade licence"), p?.tradeLicenseNumber],
    [L("ঠিকানা", "Address"), p?.formattedAddress],
    [L("সেবা এলাকা", "Service area"), p?.serviceArea],
    [L("ইমেইল", "Email"), dealer.email],
    [L("ফোন", "Phone"), dealer.phone],
    [L("যোগ দিয়েছেন", "Joined"), formatAdminDateTime(dealer.createdAt, locale)],
  ];

  return (
    <div className="flex flex-col">
      <div className="flex items-start gap-3 px-5 py-4">
        <Avatar src={resolveAvatarUrl(dealer.avatarUrl)} name={dealer.fullName} size="md" accent="admin" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold text-neutral-900">{p?.businessName || dealer.fullName}</p>
          <p className="truncate text-caption text-neutral-500">{dealer.fullName}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-caption font-semibold",
                status === "APPROVED" ? "bg-[#EAF7F0] text-[#147D64]" : status === "REJECTED" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700",
              )}
            >
              {statusText[status] ?? status}
            </span>
            {dealer.isBanned && (
              <span className="rounded-full bg-error-50 px-2 py-0.5 text-caption font-semibold text-error-700">{L("নিষিদ্ধ", "Banned")}</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={L("বন্ধ করুন", "Close")}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {status === "REJECTED" && p?.verificationRejectionReason && (
        <p className="mx-5 mb-4 rounded-xl bg-error-50 px-3 py-2 text-caption text-error-700">
          <span className="font-semibold">{L("কারণ", "Reason")}: </span>
          {p.verificationRejectionReason}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 px-5 pb-4">
        {[
          [L("কেনা", "Bought"), `${nf(done.kg, 1)} ${L("কেজি", "kg")}`],
          [L("খরচ", "Spent"), `৳${nf(done.bdt)}`],
          [L("অপেক্ষমাণ", "Pending"), nf(totals.PENDING?.count ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[#DFECE5] px-3 py-2">
            <p className="text-caption text-neutral-500">{k}</p>
            <p className="text-body-sm font-bold tabular-nums text-neutral-900">{v}</p>
          </div>
        ))}
      </div>

      <div className={section}>
        <p className={label}>{L("ব্যবসার তথ্য", "Business details")}</p>
        <dl className="mt-2 grid gap-1.5 text-body-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-32 shrink-0 text-neutral-500">{k}</dt>
              <dd className={cn("min-w-0 break-words", v ? "text-neutral-900" : "text-warning-700")}>{v || L("দেওয়া হয়নি", "Not given")}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className={section}>
        <p className={label}>{L("সাম্প্রতিক কেনাকাটা", "Recent purchases")}</p>
        {recentTransactions.length === 0 ? (
          <p className="mt-2 text-body-sm text-neutral-500">{L("এখনো কিছু নেই", "None yet")}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5">
            {recentTransactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-caption">
                <span className="min-w-0 truncate text-neutral-800">
                  {tx.collector.fullName} · {nf(tx.totalWeightKg, 1)} {L("কেজি", "kg")} · ৳{nf(tx.totalAmountBdt)}
                </span>
                <span className="shrink-0 text-neutral-500">{statusText[tx.status] ?? tx.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={section}>
        <p className={label}>{L("মজুদ", "Stock")}</p>
        {inventory.length === 0 ? (
          <p className="mt-2 text-body-sm text-neutral-500">{L("মজুদ নেই", "No stock")}</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {inventory.map((row) => (
              <li key={row.material} className="rounded-full bg-[#F4FBF7] px-2.5 py-1 text-caption text-neutral-700">
                {materialName(row.material)} <span className="font-semibold tabular-nums">{nf(row.weightKg, 1)} {L("কেজি", "kg")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={section}>
        <p className={label}>{tAudit("title")}</p>
        {auditLogs.length === 0 ? (
          <p className="mt-2 text-body-sm text-neutral-500">{tAudit("empty")}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5">
            {auditLogs.map((log) => (
              <li key={log.id} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-900">{auditLabel(log.action)}</span>
                  <span className="text-neutral-600">{formatAdminDateTime(log.createdAt, locale)}</span>
                </div>
                {log.admin?.fullName && <p className="mt-1 text-neutral-700">{tAudit("by", { name: log.admin.fullName })}</p>}
                {log.reason && <p className="mt-1 break-words text-neutral-800">{log.reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
