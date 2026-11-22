"use client";

import { useL } from "@/lib/useL";
import * as React from "react";
import { RefreshCw, Search, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  banHousehold,
  getAdminHouseholds,
  type AdminHouseholdItem,
} from "@/lib/api/admin";
import { resolveAvatarUrl } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { formatAdminNumber, formatCurrencyBdt } from "../../_lib/format";
import { BanReasonModal, type BanReasonTarget } from "./BanReasonModal";

function HouseholdSearchBar({
  initialValue,
  placeholder,
  submitLabel,
  onSubmitSearch,
}: {
  initialValue: string;
  placeholder: string;
  submitLabel: string;
  onSubmitSearch: (value: string) => void;
}) {
  const [draft, setDraft] = React.useState(initialValue);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSearch(draft.trim());
      }}
      className="relative w-full sm:w-72"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
      />
      <button type="submit" className="sr-only">{submitLabel}</button>
    </form>
  );
}

export function HouseholdsTab({
  committedSearch,
  selectedId,
  hasSidePanel,
  onSearchChange,
  onSelectPerson,
  onPersonMutated,
}: {
  committedSearch: string;
  selectedId: string | null;
  hasSidePanel: boolean;
  onSearchChange: (search: string) => void;
  onSelectPerson: (id: string) => void;
  onPersonMutated: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("adminPeople.households");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [bannedFilter, setBannedFilter] = React.useState<"ALL" | "ACTIVE" | "BANNED">("ALL");
  const [cityFilter, setCityFilter] = React.useState<"ALL" | "DNCC" | "DSCC" | "NONE">("ALL");
  const L = useL();
  const cityName = (c: string | null) => (c === "DNCC" ? L("ঢাকা উত্তর", "Dhaka North") : c === "DSCC" ? L("ঢাকা দক্ষিণ", "Dhaka South") : null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [banTarget, setBanTarget] = React.useState<BanReasonTarget | null>(null);

  const fetchPage = React.useCallback(
    (cursor: string | undefined) =>
      getAdminHouseholds({
        cursor,
        limit: 30,
        search: committedSearch || undefined,
        isBanned: bannedFilter === "ALL" ? undefined : bannedFilter === "BANNED",
        city: cityFilter === "ALL" ? undefined : cityFilter,
      }),
    [bannedFilter, cityFilter, committedSearch],
  );

  const {
    items: households,
    setItems: setHouseholds,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const error =
    actionError ?? (loadError ? resolveApiError(loadError, tErrors, tFields, t("loadFailed")) : null);

  const handleConfirmBanToggle = async (
    id: string,
    action: "BAN" | "UNBAN",
    reason?: string,
  ) => {
    setActionError(null);
    setSuccessMsg(null);
    try {
      const { user: updated } = await banHousehold(id, action, reason);
      setHouseholds((prev) =>
        prev.map((h) =>
          h.id === id
            ? { ...h, isBanned: updated.isBanned, bannedAt: updated.bannedAt }
            : h,
        ),
      );
      setSuccessMsg(action === "BAN" ? t("bannedSuccess") : t("unbannedSuccess"));
      onPersonMutated();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("banFailed")));
      throw err;
    }
  };

  const accountOptions = [
    { value: "ALL", label: t("accountAll") },
    { value: "ACTIVE", label: t("accountActive") },
    { value: "BANNED", label: t("accountBanned") },
  ];

  const pill = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors";

  return (
    <>
      {successMsg && (
        <div role="status" className="mb-4 rounded-2xl bg-[#EAF7F0] px-4 py-2.5 text-body-sm font-semibold text-[#147D64]">
          {successMsg}
        </div>
      )}
      {error && (
        <ErrorBanner title={t("actionFailed")} className="mb-4">
          {error}
        </ErrorBanner>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <HouseholdSearchBar
          key={committedSearch}
          initialValue={committedSearch}
          placeholder={t("searchPlaceholder")}
          submitLabel={t("apply")}
          onSubmitSearch={onSearchChange}
        />
        <FilterPillSelect
          label={t("accountLabel")}
          value={bannedFilter}
          options={accountOptions}
          onChange={(v) => setBannedFilter(v as typeof bannedFilter)}
          active={bannedFilter !== "ALL"}
        />
        <FilterPillSelect
          label={L("সিটি কর্পোরেশন", "City corporation")}
          value={cityFilter}
          options={[
            { value: "ALL", label: L("সব", "All") },
            { value: "DNCC", label: L("ঢাকা উত্তর", "Dhaka North") },
            { value: "DSCC", label: L("ঢাকা দক্ষিণ", "Dhaka South") },
            { value: "NONE", label: L("জানা নেই", "Not set") },
          ]}
          onChange={(v) => setCityFilter(v as typeof cityFilter)}
          active={cityFilter !== "ALL"}
        />
        <button
          type="button"
          onClick={() => reload()}
          disabled={isInitialLoading}
          aria-label={t("refresh")}
          title={t("refresh")}
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isInitialLoading && "animate-spin")} aria-hidden="true" />
        </button>
      </div>

      {isInitialLoading ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">{t("loading")}</div>
      ) : households.length === 0 ? (
        <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <div>
            <p className="text-body-sm font-semibold text-neutral-800">{t("emptyTitle")}</p>
            <p className="text-caption text-neutral-500">{t("emptyDescription")}</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <ul className="divide-y divide-neutral-100">
            {households.map((h: AdminHouseholdItem) => {
              const isSelected = selectedId === h.id;
              const city = cityName(h.cityCorporation);
              const complaints = h.complaintsFiledCount + h.complaintsAgainstCount > 0;
              return (
                <li key={h.id} className={cn("flex flex-col gap-3 px-5 py-3.5 sm:px-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between", isSelected && "bg-[#F4FBF7]")}>
                  <div className="flex min-w-0 items-start gap-3 lg:min-w-[18rem] lg:flex-1">
                    <Avatar src={resolveAvatarUrl(h.avatarUrl)} name={h.fullName} size="md" accent="user" className="shrink-0" />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm font-semibold text-neutral-900">{h.fullName}</span>
                        {h.isBanned && <span className="rounded-full bg-error-50 px-2 py-0.5 text-caption font-semibold text-error-700">{t("banned")}</span>}
                        {!h.hasAppAccess && (
                          <span className="rounded-full bg-info-50 px-2 py-0.5 text-caption font-semibold text-info-700">{L("শুধু ফোনে (কল সেন্টার)", "Phone only (call center)")}</span>
                        )}
                      </p>
                      <p className="truncate text-caption text-neutral-500">{[h.phone || h.email, city].filter(Boolean).join(" · ")}</p>
                      <p className="mt-0.5 text-caption text-neutral-600">
                        {t("columns.pickups")}{" "}
                        <span className="font-semibold tabular-nums text-neutral-900">
                          {t("completedOfTotal", { completed: formatAdminNumber(h.completedPickups, locale), total: formatAdminNumber(h.totalPickups, locale) })}
                        </span>
                        <span className="text-neutral-300"> · </span>
                        {t("columns.earned")} <span className="font-semibold tabular-nums text-neutral-900">{formatCurrencyBdt(h.totalEarnedBdt, locale)}</span>
                        <span className="text-neutral-300"> · </span>
                        {t("columns.points")} <span className="font-semibold tabular-nums text-neutral-900">{formatAdminNumber(h.greenPointsBalance, locale)}</span>
                        {complaints && (
                          <>
                            <span className="text-neutral-300"> · </span>
                            <span className="text-error-700">
                              {t("columns.complaints")}:{" "}
                              {t("complaintsSummary", {
                                filed: formatAdminNumber(h.complaintsFiledCount, locale),
                                against: formatAdminNumber(h.complaintsAgainstCount, locale),
                              })}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-[52px] lg:ml-auto lg:pl-0">
                    <button
                      type="button"
                      onClick={() => onSelectPerson(h.id)}
                      className={cn(pill, isSelected ? "bg-[#147D64] text-white" : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]")}
                    >
                      {t("viewDetails")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBanTarget({ id: h.id, fullName: h.fullName, isBanned: h.isBanned })}
                      className={cn(pill, "px-3", h.isBanned ? "text-neutral-700 hover:bg-neutral-50" : "text-error-700 hover:bg-error-50")}
                    >
                      {h.isBanned ? t("unban") : t("ban")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
              >
                {isLoadingMore ? tCommon("loadingMore") : tCommon("showMore")}
              </button>
            </div>
          )}
        </div>
      )}

      <BanReasonModal target={banTarget} onClose={() => setBanTarget(null)} onConfirm={handleConfirmBanToggle} />
    </>
  );
}
