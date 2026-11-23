"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { resolveApiError } from "@/lib/apiError";
import { Building2, RefreshCw, Search } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { portalType } from "@/components/portalType";
import { banDealer, getAdminDealers, verifyAdminDealer, type AdminDealerRow } from "@/lib/api/admin";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import { BanReasonModal, type BanReasonTarget } from "../../people/_components/BanReasonModal";
import { cn } from "@/lib/utils";

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";
const PREVIEW = 10;

/**
 * embedded: shown inside the People page (no page padding or big title).
 * selectedId / onSelect: the dealer open in the People page's Inspect panel.
 */
export function DealersPanel({
  embedded = false,
  selectedId = null,
  onSelect,
  onMutated,
}: {
  embedded?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onMutated?: () => void;
}) {
  const L = useL();
  const locale = useLocale();
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [dealers, setDealers] = React.useState<AdminDealerRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  // Reject or revoke needs a reason: it's emailed to the dealer.
  const [rejectTarget, setRejectTarget] = React.useState<{ id: string; name: string; revoke: boolean } | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [banTarget, setBanTarget] = React.useState<BanReasonTarget | null>(null);
  const [filter, setFilter] = React.useState<StatusFilter>("ALL");
  const [query, setQuery] = React.useState("");
  const [showAll, setShowAll] = React.useState(false);

  const loadDealers = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getAdminDealers();
      setDealers(res.dealers ?? []);
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, L("ডিলারদের তালিকা আনা যায়নি।", "Failed to load dealers.")));
    } finally {
      setIsLoading(false);
    }
  }, [L, tErrors, tFields]);

  React.useEffect(() => {
    void loadDealers();
  }, [loadDealers]);

  const handleVerify = async (userId: string, action: "APPROVE" | "REJECT", reason?: string) => {
    setBusyId(userId);
    setError(null);
    try {
      await verifyAdminDealer(userId, action, action === "REJECT" ? reason : undefined);
      setRejectTarget(null);
      setRejectReason("");
      onMutated?.();
      await loadDealers();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, L("যাচাইয়ের অবস্থা বদলানো যায়নি।", "Could not update verification status.")));
    } finally {
      setBusyId(null);
    }
  };

  const handleBan = async (id: string, action: "BAN" | "UNBAN", reason?: string) => {
    await banDealer(id, action, reason);
    onMutated?.();
    await loadDealers();
  };

  const nf = (v: number, d = 0) =>
    new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", { maximumFractionDigits: d }).format(v);
  const statusOf = (d: AdminDealerRow) => d.dealerProfile?.verificationStatus ?? "PENDING";
  const statusLabel: Record<string, string> = {
    PENDING: L("অপেক্ষমাণ", "Pending"),
    APPROVED: L("অনুমোদিত", "Approved"),
    REJECTED: L("বাতিল", "Rejected"),
  };
  const typeLabel: Record<string, string> = {
    SCRAP_DEALER: L("ভাঙারি ডিলার", "Scrap dealer"),
    RECYCLER: L("রিসাইক্লার", "Recycler"),
    AGGREGATOR: L("সংগ্রাহক প্রতিষ্ঠান", "Aggregator"),
  };
  const statusCls = (st: string) =>
    st === "APPROVED" ? "bg-[#EAF7F0] text-[#147D64]" : st === "REJECTED" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";

  const counts = {
    ALL: dealers.length,
    PENDING: dealers.filter((d) => statusOf(d) === "PENDING").length,
    APPROVED: dealers.filter((d) => statusOf(d) === "APPROVED").length,
    REJECTED: dealers.filter((d) => statusOf(d) === "REJECTED").length,
  };
  const q = query.trim().toLowerCase();
  const filtered = dealers
    .filter((d) => filter === "ALL" || statusOf(d) === filter)
    .filter((d) => {
      if (!q) return true;
      const p = d.dealerProfile;
      return [d.fullName, p?.businessName, d.phone, p?.serviceArea, p?.formattedAddress, p?.tradeLicenseNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    })
    // Waiting ones first so the admin sees what needs a decision.
    .sort((a, b) => Number(statusOf(b) === "PENDING") - Number(statusOf(a) === "PENDING"));
  const visible = showAll ? filtered : filtered.slice(0, PREVIEW);

  const pill = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors disabled:opacity-50";
  const filters: { key: StatusFilter; label: string }[] = [
    { key: "ALL", label: L("সব", "All") },
    { key: "PENDING", label: statusLabel.PENDING },
    { key: "APPROVED", label: statusLabel.APPROVED },
    { key: "REJECTED", label: statusLabel.REJECTED },
  ];

  return (
    <div className={embedded ? "" : "mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10"}>
      {!embedded && (
        <section className={cn(portalType.headerCard, "mb-6")}>
          <div className="relative z-10">
            <h1 className={portalType.pageTitle}>{L("ডিলার ও রিসাইক্লার", "Dealers & recyclers")}</h1>
            <p className={portalType.pageIntro}>
              {L(
                "ট্রেড লাইসেন্স দেখে বাণিজ্যিক ক্রেতাদের অনুমোদন দিন বা বাতিল করুন।",
                "Check trade licenses and approve or reject commercial buyers.",
              )}
            </p>
          </div>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap rounded-full border border-[#DFECE5] bg-white p-1" role="tablist">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => {
                setFilter(f.key);
                setShowAll(false);
              }}
              className={cn(
                "inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3.5 text-body-sm font-semibold transition-colors",
                filter === f.key ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
              )}
            >
              {f.label}
              <span className={cn("tabular-nums text-caption", filter === f.key ? "text-white/80" : "text-neutral-400")}>
                {nf(counts[f.key])}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64" role="search">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowAll(false);
            }}
            placeholder={L("নাম, ফোন, এলাকা বা লাইসেন্স", "Name, phone, area or license")}
            aria-label={L("ডিলার খুঁজুন", "Search dealers")}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadDealers()}
          disabled={isLoading}
          aria-label={L("রিফ্রেশ", "Refresh")}
          title={L("রিফ্রেশ", "Refresh")}
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
        </button>
      </div>

      {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

      {isLoading && dealers.length === 0 ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">
          {L("লোড হচ্ছে...", "Loading...")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex items-center gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Building2 className="h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <p className="text-body-sm text-neutral-600">
            {dealers.length === 0
              ? L("এখনো কোনো ডিলার বা রিসাইক্লার নিবন্ধিত হয়নি।", "No registered dealers or recyclers yet.")
              : L("এই ফিল্টারে কিছু পাওয়া যায়নি।", "Nothing matches this filter.")}
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <ul className="divide-y divide-neutral-100">
            {visible.map((d) => {
              const p = d.dealerProfile;
              const status = statusOf(d);
              const place = Array.from(
                new Set([p?.formattedAddress, p?.serviceArea].filter((v): v is string => Boolean(v && v.trim() && v.trim() !== "-"))),
              ).join(" · ");
              const contact = [place || null, d.phone].filter(Boolean).join(" · ");
              const s = d.stats;
              const hasActivity = s && (s.acceptedCount > 0 || s.pendingCount > 0 || s.acceptedKg > 0);
              return (
                <li key={d.id} className={cn("flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between", selectedId === d.id && "bg-[#F4FBF7]")}>
                  <div className="min-w-0 lg:min-w-[18rem] lg:flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-semibold text-neutral-900">{p?.businessName || d.fullName}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(status))}>
                        {statusLabel[status] ?? status}
                      </span>
                      <span className="text-caption text-neutral-500">
                        {typeLabel[p?.businessType || "SCRAP_DEALER"] ?? p?.businessType}
                      </span>
                      {d.isBanned && (
                        <span className="rounded-full bg-error-50 px-2 py-0.5 text-caption font-semibold text-error-700">{L("নিষিদ্ধ", "Banned")}</span>
                      )}
                    </p>
                    {p?.businessName && p.businessName !== d.fullName && (
                      <p className="text-caption text-neutral-500">{d.fullName}</p>
                    )}
                    {contact && <p className="text-caption text-neutral-600">{contact}</p>}
                    <p className="mt-0.5 text-caption text-neutral-500">
                      {p?.tradeLicenseNumber ? (
                        <>
                          {L("লাইসেন্স", "License")}: <span className="text-neutral-800">{p.tradeLicenseNumber}</span>
                        </>
                      ) : (
                        <span className="text-warning-700">{L("লাইসেন্স নম্বর দেওয়া হয়নি", "No license number")}</span>
                      )}
                      <span className="text-neutral-300"> | </span>
                      {hasActivity && s ? (
                        <>
                          {L("কেনা", "Bought")}{" "}
                          <span className="font-semibold text-neutral-900">
                            {nf(s.acceptedKg, 1)} {L("কেজি", "kg")} · ৳{nf(s.acceptedBdt)}
                          </span>
                          {" · "}
                          {L(`${nf(s.acceptedCount)}টি সম্পন্ন`, `${s.acceptedCount} completed`)}
                          {" · "}
                          {L(`${nf(s.pendingCount)}টি অপেক্ষমাণ`, `${s.pendingCount} pending`)}
                        </>
                      ) : (
                        L("এখনো কোনো কেনাকাটা নেই", "No purchases yet")
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:ml-auto">
                    {onSelect && (
                      <button
                        type="button"
                        onClick={() => onSelect(d.id)}
                        className={cn(pill, selectedId === d.id ? "bg-[#147D64] text-white" : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]")}
                      >
                        {L("দেখুন", "Inspect")}
                      </button>
                    )}
                    {status !== "REJECTED" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => {
                          setError(null);
                          setRejectTarget({ id: d.id, name: p?.businessName || d.fullName, revoke: status === "APPROVED" });
                        }}
                        className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
                      >
                        {status === "APPROVED" ? L("অনুমোদন তুলে নিন", "Revoke approval") : L("বাতিল", "Reject")}
                      </button>
                    )}
                    {status !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => void handleVerify(d.id, "APPROVE")}
                        className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}
                      >
                        {L("অনুমোদন দিন", "Approve")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBanTarget({ id: d.id, fullName: p?.businessName || d.fullName, isBanned: d.isBanned })}
                      className={cn(pill, "px-3", d.isBanned ? "text-neutral-700 hover:bg-neutral-50" : "text-error-700 hover:bg-error-50")}
                    >
                      {d.isBanned ? L("নিষেধ তুলুন", "Unban") : L("নিষিদ্ধ করুন", "Ban")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {filtered.length > PREVIEW && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {showAll
                  ? L("কম দেখুন", "Show less")
                  : L(`সব ${nf(filtered.length)}টি দেখুন`, `Show all ${filtered.length}`)}
              </button>
            </div>
          )}
        </section>
      )}

      <Modal
        isOpen={rejectTarget !== null}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason("");
        }}
        title={
          rejectTarget?.revoke
            ? L(`${rejectTarget.name}-এর অনুমোদন তুলে নিন`, `Revoke approval for ${rejectTarget.name}`)
            : L(`${rejectTarget?.name ?? ""}-কে বাতিল করুন`, `Reject ${rejectTarget?.name ?? ""}`)
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-body-sm text-neutral-600">
            {rejectTarget?.revoke
              ? L("ডিলারের পোর্টাল বন্ধ হয়ে যাবে। কারণটি ইমেইল ও নোটিফিকেশনে পাঠানো হবে।", "Their portal locks right away. The reason is emailed to them and shown in their app.")
              : L("কারণটি ডিলারকে ইমেইল ও নোটিফিকেশনে পাঠানো হবে, তাই পরিষ্কার করে লিখুন।", "The reason is emailed to the dealer and shown in their app, so write it clearly.")}
          </p>
          {/* The page banner sits behind the modal, so repeat a failed reject here. */}
          {error && <ErrorBanner>{error}</ErrorBanner>}
          <Input
            label={L("কারণ (আবশ্যক)", "Reason (required)")}
            placeholder={L("যেমন: ট্রেড লাইসেন্স নম্বর মিলছে না", "e.g. Trade licence number doesn't match")}
            value={rejectReason}
            maxLength={500}
            onChange={(e) => setRejectReason(e.target.value)}
            className="min-h-[48px]"
          />
          <div className="mt-2 flex justify-end gap-3">
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason("");
              }}
            >
              {L("বাদ দিন", "Cancel")}
            </Button>
            <Button
              variant="destructive"
              className="min-h-[48px]"
              disabled={rejectReason.trim().length < 3 || busyId === rejectTarget?.id}
              onClick={() => rejectTarget && void handleVerify(rejectTarget.id, "REJECT", rejectReason.trim())}
            >
              {rejectTarget?.revoke ? L("অনুমোদন তুলে নিন", "Revoke approval") : L("বাতিল করুন", "Reject")}
            </Button>
          </div>
        </div>
      </Modal>

      <BanReasonModal target={banTarget} onClose={() => setBanTarget(null)} onConfirm={handleBan} />
    </div>
  );
}
