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
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { StatusPill } from "@/components/StatusPill";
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
      className="flex flex-1 min-w-[220px] max-w-md items-center gap-2"
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        icon={<Search className="h-4 w-4 text-neutral-400" />}
        wrapperClassName="flex-1"
        className="min-h-[48px]"
      />
      <Button type="submit" variant="secondary" className="min-h-[48px] bg-white shrink-0">
        {submitLabel}
      </Button>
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

  return (
    <>
      {successMsg && (
        <div className="mb-6 rounded-xl border border-success-500 bg-success-50 p-4 text-body-sm text-success-700">
          {successMsg}
        </div>
      )}
      {error && (
        <ErrorBanner title={t("actionFailed")} className="mb-6">
          {error}
        </ErrorBanner>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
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

        <Button
          variant="secondary"
          className="min-h-[48px] bg-white gap-2"
          onClick={() => reload()}
          disabled={isInitialLoading}
        >
          <RefreshCw
            className={cn("h-4 w-4", isInitialLoading && "animate-spin")}
            aria-hidden="true"
          />
          <span>{t("refresh")}</span>
        </Button>
      </div>

      {isInitialLoading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">
          {t("loading")}
        </div>
      ) : households.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-white border border-dashed border-neutral-300 shadow-none rounded-xl">
          <Users className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
          <p className="text-body font-medium text-neutral-900">{t("emptyTitle")}</p>
          <p className="text-body-sm text-neutral-600 mt-1">{t("emptyDescription")}</p>
        </Card>
      ) : (
        <>
          {/* Mobile & LG-split-pane compact cards */}
          <div
            className={cn(
              "flex flex-col gap-3",
              hasSidePanel ? "xl:hidden" : "md:hidden",
            )}
          >
            {households.map((h: AdminHouseholdItem) => {
              const isSelected = selectedId === h.id;
              return (
                <div
                  key={h.id}
                  className={cn(
                    "rounded-xl border bg-white p-4 flex flex-col gap-3",
                    isSelected
                      ? "border-role-admin-700 bg-role-admin-50"
                      : h.isBanned
                        ? "border-error-500"
                        : "border-neutral-200",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={resolveAvatarUrl(h.avatarUrl)}
                        name={h.fullName}
                        size="md"
                        accent="user"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-body font-semibold text-neutral-900 truncate">
                          {h.fullName}
                        </p>
                        <p className="text-caption text-neutral-600 truncate">
                          {h.phone || h.email}
                        </p>
                        {h.cityCorporation && (
                          <p className="text-caption text-neutral-500">{cityName(h.cityCorporation)}</p>
                        )}
                        {!h.hasAppAccess && (
                          <p className="text-caption font-semibold text-info-700">{L("শুধু ফোনে (কল সেন্টার)", "Phone only (call center)")}</p>
                        )}
                      </div>
                    </div>
                    <StatusPill tone={h.isBanned ? "error" : "success"}>
                      {h.isBanned ? t("banned") : t("active")}
                    </StatusPill>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 border-t border-neutral-200 pt-3 text-caption">
                    <div>
                      <dt className="text-neutral-600">{t("columns.pickups")}</dt>
                      <dd className="font-data tabular-nums font-semibold text-neutral-900">
                        {t("completedOfTotal", {
                          completed: formatAdminNumber(h.completedPickups, locale),
                          total: formatAdminNumber(h.totalPickups, locale),
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-600">{t("columns.earned")}</dt>
                      <dd className="font-data tabular-nums font-semibold text-neutral-900">
                        {formatCurrencyBdt(h.totalEarnedBdt, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-600">{t("columns.points")}</dt>
                      <dd className="font-data tabular-nums font-semibold text-neutral-900">
                        {formatAdminNumber(h.greenPointsBalance, locale)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 pt-3">
                    <Button
                      variant={isSelected ? "primary" : "secondary"}
                      className={cn(
                        "min-h-[48px]",
                        isSelected
                          ? "bg-role-admin-700 hover:bg-role-admin-900"
                          : "bg-white",
                      )}
                      onClick={() => onSelectPerson(h.id)}
                    >
                      {t("viewDetails")}
                    </Button>
                    <Button
                      variant={h.isBanned ? "secondary" : "destructive"}
                      className={cn("min-h-[48px]", h.isBanned && "bg-white")}
                      onClick={() =>
                        setBanTarget({ id: h.id, fullName: h.fullName, isBanned: h.isBanned })
                      }
                    >
                      {h.isBanned ? t("unban") : t("ban")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Dense Ledger Table */}
          <div
            className={cn(
              "rounded-xl border border-neutral-200 bg-white overflow-hidden",
              hasSidePanel ? "hidden xl:block" : "hidden md:block",
            )}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-caption font-semibold uppercase text-neutral-600">
                    <th scope="col" className="px-4 py-3">
                      {t("columns.person")}
                    </th>
                    {!hasSidePanel && (
                      <th scope="col" className="px-4 py-3">
                        {t("columns.cityArea")}
                      </th>
                    )}
                    <th scope="col" className="px-4 py-3 text-right">
                      {t("columns.pickups")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      {t("columns.earned")}
                    </th>
                    {!hasSidePanel && (
                      <th scope="col" className="px-4 py-3 text-right hidden lg:table-cell">
                        {t("columns.points")}
                      </th>
                    )}
                    {!hasSidePanel && (
                      <th scope="col" className="px-4 py-3 hidden xl:table-cell">
                        {t("columns.complaints")}
                      </th>
                    )}
                    <th scope="col" className="px-4 py-3">
                      {t("columns.status")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      {t("columns.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-body-sm">
                  {households.map((h) => {
                    const isSelected = selectedId === h.id;
                    return (
                      <tr
                        key={h.id}
                        className={cn(
                          "transition-colors",
                          isSelected ? "bg-role-admin-50" : "hover:bg-neutral-50",
                        )}
                      >
                        <td className="px-4 py-3 align-middle max-w-[240px]">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar
                              src={resolveAvatarUrl(h.avatarUrl)}
                              name={h.fullName}
                              size="sm"
                              accent="user"
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-neutral-900 truncate">
                                {h.fullName}
                              </div>
                              <div className="text-caption text-neutral-600 truncate">
                                {h.phone || h.email}
                              </div>
                              {!h.hasAppAccess && (
                                <div className="text-caption font-semibold text-info-700">{L("শুধু ফোনে (কল সেন্টার)", "Phone only (call center)")}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        {!hasSidePanel && (
                          <td className="px-4 py-3 align-middle max-w-[160px]">
                            <div className="text-neutral-900 font-medium truncate">
                              {cityName(h.cityCorporation) ?? L("জানা নেই", "Not set")}
                            </div>
                            {h.formattedAddress && (
                              <div className="text-caption text-neutral-600 truncate">
                                {h.formattedAddress}
                              </div>
                            )}
                          </td>
                        )}

                        <td className="px-4 py-3 align-middle text-right font-data tabular-nums font-semibold text-neutral-900 whitespace-nowrap">
                          {t("completedOfTotal", {
                            completed: formatAdminNumber(h.completedPickups, locale),
                            total: formatAdminNumber(h.totalPickups, locale),
                          })}
                        </td>

                        <td className="px-4 py-3 align-middle text-right font-data tabular-nums font-semibold text-neutral-900 whitespace-nowrap">
                          {formatCurrencyBdt(h.totalEarnedBdt, locale)}
                        </td>

                        {!hasSidePanel && (
                          <td className="px-4 py-3 align-middle text-right font-data tabular-nums text-neutral-800 hidden lg:table-cell whitespace-nowrap">
                            {formatAdminNumber(h.greenPointsBalance, locale)}
                          </td>
                        )}

                        {!hasSidePanel && (
                          <td className="px-4 py-3 align-middle text-caption text-neutral-700 hidden xl:table-cell whitespace-nowrap">
                            {t("complaintsSummary", {
                              filed: formatAdminNumber(h.complaintsFiledCount, locale),
                              against: formatAdminNumber(h.complaintsAgainstCount, locale),
                            })}
                          </td>
                        )}

                        <td className="px-4 py-3 align-middle">
                          <StatusPill tone={h.isBanned ? "error" : "success"}>
                            {h.isBanned ? t("banned") : t("active")}
                          </StatusPill>
                        </td>

                        <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              variant={isSelected ? "primary" : "secondary"}
                              className={cn(
                                "min-h-[48px]",
                                isSelected
                                  ? "bg-role-admin-700 hover:bg-role-admin-900"
                                  : "bg-white",
                              )}
                              onClick={() => onSelectPerson(h.id)}
                            >
                              {t("viewDetails")}
                            </Button>
                            <Button
                              variant={h.isBanned ? "secondary" : "destructive"}
                              className={cn("min-h-[48px]", h.isBanned && "bg-white")}
                              onClick={() =>
                                setBanTarget({
                                  id: h.id,
                                  fullName: h.fullName,
                                  isBanned: h.isBanned,
                                })
                              }
                            >
                              {h.isBanned ? t("unban") : t("ban")}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {hasMore && (
            <div className="flex justify-center mt-6">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </>
      )}

      <BanReasonModal
        target={banTarget}
        onClose={() => setBanTarget(null)}
        onConfirm={handleConfirmBanToggle}
      />
    </>
  );
}
