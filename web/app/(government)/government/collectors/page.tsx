"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Settings,
  ShieldOff,
  Truck,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  getGovernmentCollectors,
  type GovernmentCollectorData,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { VEHICLE_TYPE_LABELS, type VehicleType } from "@/lib/vehicleType";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { StatusPill } from "@/components/StatusPill";

const PAGE_LIMIT = 25;

function CollectorsSkeleton() {
  return (
    <div className="space-y-3 animate-pulse" role="status" aria-busy="true">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="h-[88px] rounded-2xl border border-neutral-200 bg-white p-4" />
      ))}
    </div>
  );
}

export default function GovernmentCollectorsPage() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const t = useTranslations("governmentCollectors");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [collectors, setCollectors] = React.useState<GovernmentCollectorData[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [handoversShared, setHandoversShared] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [searchInput, setSearchInput] = React.useState("");
  const [activeSearch, setActiveSearch] = React.useState("");

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );

  const loadCollectors = React.useCallback(
    async (opts?: { cursor?: string; append?: boolean; search?: string }) => {
      const isMore = Boolean(opts?.append);
      if (isMore) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      setIsDisabled(false);

      try {
        const res = await getGovernmentCollectors({
          limit: PAGE_LIMIT,
          cursor: opts?.cursor,
          search: opts?.search ? opts.search : undefined,
        });
        setCollectors((prev) => (isMore ? [...prev, ...res.collectors] : res.collectors));
        setNextCursor(res.nextCursor ?? null);
        setHandoversShared(res.handoversShared);
      } catch (err) {
        if (err instanceof AuthApiError && err.code === "COLLECTOR_DETAILS_DISABLED") {
          setIsDisabled(true);
          setCollectors([]);
        } else {
          setError(resolveApiError(err, tErrors, tFields, t("loadError")));
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadCollectors({ search: activeSearch });
  }, [activeSearch, loadCollectors]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveSearch("");
  };

  const vehicleTypeLabel = (vehicleType: string | null): string => {
    if (!vehicleType) return "-";
    if (vehicleType in VEHICLE_TYPE_LABELS) {
      return t(`vehicleTypes.${vehicleType as VehicleType}` as Parameters<typeof t>[0]);
    }
    return vehicleType;
  };

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/government"
            aria-label={t("backAria")}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C6E7D7] bg-white/95 text-neutral-700 hover:bg-white shadow-sm transition-colors"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-1.5">
              <Truck className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
              {L("যাচাইকৃত মাঠকর্মী", "Verified Municipal Field Workforce")}
            </span>
            <h1 className="text-h2 font-extrabold text-neutral-900 flex items-center gap-2">
              <span>{t("title")}</span>
            </h1>
            <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          </div>
        </div>

        {!isDisabled && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 lg:w-[320px] items-center gap-2">
              <div className="relative flex-1">
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchAria")}
                  icon={<Search className="h-4 w-4 text-neutral-400" />}
                  className="min-h-[48px] pr-10"
                />
                {(searchInput || activeSearch) && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label={t("clearSearch")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              <Button type="submit" variant="secondary" className="min-h-[48px] bg-white shrink-0">
                {t("searchSubmit")}
              </Button>
            </form>

            <Button
              variant="secondary"
              onClick={() => void loadCollectors({ search: activeSearch })}
              disabled={isLoading}
              className="min-h-[48px] bg-white gap-2 shrink-0"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        )}
      </div>

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white"
              onClick={() => void loadCollectors({ search: activeSearch })}
            >
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isDisabled ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 shadow-sm flex flex-col items-center text-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <ShieldOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-h4 font-bold text-neutral-900">{t("disabledTitle")}</h2>
          <p className="text-body-sm text-neutral-600 max-w-md">{t("disabledDescription")}</p>
          <Link
            href="/government/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50 mt-2"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{t("settingsLink")}</span>
          </Link>
        </div>
      ) : isLoading ? (
        <CollectorsSkeleton />
      ) : collectors.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-16 px-4 text-center">
          <Truck className="h-12 w-12 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
          <p className="text-body font-semibold text-neutral-900">{t("empty")}</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {collectors.map((collector) => (
              <div
                key={collector.id}
                className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-neutral-900 truncate">{collector.name || "-"}</p>
                    <p className="text-caption text-neutral-600 mt-1 font-data tabular-nums">
                      {t("nidLabel", { value: collector.nidNumber || "-" })}
                    </p>
                  </div>
                  <StatusPill tone={collector.status === "ACTIVE" ? "success" : "error"}>
                    {t(`statuses.${collector.status}` as Parameters<typeof t>[0])}
                  </StatusPill>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-caption">
                  <div>
                    <dt className="text-neutral-600">{t("columns.contact")}</dt>
                    <dd className="font-medium text-neutral-900 mt-1">{collector.phone || "-"}</dd>
                    <dd className="text-neutral-600 truncate">{collector.email || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-neutral-600">{t("columns.vehicleLicense")}</dt>
                    <dd className="font-medium text-neutral-900 mt-1">
                      {vehicleTypeLabel(collector.vehicleType)}
                    </dd>
                    <dd className="text-neutral-600">
                      {collector.vehicleNumber || "-"} · {t("licenseLabel", { value: collector.licenseNumber || "-" })}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-600">{t("columns.serviceArea")}</dt>
                    <dd className="font-medium text-neutral-900 mt-1 truncate">
                      {collector.assignedArea || "-"}
                    </dd>
                    <dd className="text-neutral-600">
                      {collector.cityCorporation ?? "-"}
                      {collector.serviceAreaRadiusKm != null &&
                        ` · ${t("radiusKm", { km: nf.format(collector.serviceAreaRadiusKm) })}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-600">{t("columns.pickups")} / {t("columns.stock")}</dt>
                    <dd className="font-data tabular-nums font-bold text-neutral-900 mt-1">
                      {nf.format(collector.totalCompletedPickups)} · {nf1.format(collector.currentStock)} {t("kgUnit")}
                    </dd>
                    {handoversShared && (
                      <dd className="font-data tabular-nums text-neutral-700 mt-1">
                        {t("columns.handovers")}: {nf.format(collector.pendingHandovers ?? 0)} /{" "}
                        {nf.format(collector.acceptedHandovers ?? 0)}
                      </dd>
                    )}
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                    <th scope="col" className="px-4 py-3">{t("columns.collector")}</th>
                    <th scope="col" className="px-4 py-3">{t("columns.contact")}</th>
                    <th scope="col" className="px-4 py-3">{t("columns.vehicleLicense")}</th>
                    <th scope="col" className="px-4 py-3">{t("columns.serviceArea")}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t("columns.pickups")}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t("columns.stock")}</th>
                    {handoversShared && (
                      <th scope="col" className="px-4 py-3 text-right">
                        {t("columns.handovers")}
                        <span className="block text-caption font-normal lowercase">
                          {t("columns.handoversSub")}
                        </span>
                      </th>
                    )}
                    <th scope="col" className="px-4 py-3 text-center">{t("columns.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-body-sm">
                  {collectors.map((collector) => (
                    <tr key={collector.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-neutral-900">{collector.name || "-"}</div>
                        <div className="text-caption text-neutral-600 mt-1 font-data tabular-nums">
                          {t("nidLabel", { value: collector.nidNumber || "-" })}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="text-neutral-900">{collector.email || "-"}</div>
                        <div className="text-caption text-neutral-600 mt-1 font-data tabular-nums">
                          {collector.phone || "-"}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="text-neutral-900">{vehicleTypeLabel(collector.vehicleType)}</div>
                        <div className="text-caption text-neutral-600 mt-1">
                          {collector.vehicleNumber || "-"}
                        </div>
                        <div className="text-caption text-neutral-600">
                          {t("licenseLabel", { value: collector.licenseNumber || "-" })}
                        </div>
                      </td>

                      <td className="px-4 py-3 max-w-[200px]">
                        <span
                          className="inline-block max-w-full truncate rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 text-caption font-medium text-neutral-800"
                          title={collector.assignedArea ?? undefined}
                        >
                          {collector.assignedArea || "-"}
                        </span>
                        <div className="text-caption text-neutral-600 mt-1">
                          {collector.cityCorporation ?? "-"}
                          {collector.serviceAreaRadiusKm != null &&
                            ` · ${t("radiusKm", { km: nf.format(collector.serviceAreaRadiusKm) })}`}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right font-data tabular-nums font-bold text-neutral-900">
                        {nf.format(collector.totalCompletedPickups)}
                      </td>

                      <td className="px-4 py-3 text-right font-data tabular-nums font-bold text-warning-700">
                        {nf1.format(collector.currentStock)} {t("kgUnit")}
                      </td>

                      {handoversShared && (
                        <td className="px-4 py-3 text-right font-data tabular-nums font-bold text-neutral-700">
                          <span className="text-error-700" title={t("pendingTooltip")}>
                            {nf.format(collector.pendingHandovers ?? 0)}
                          </span>{" "}
                          /{" "}
                          <span className="text-success-700" title={t("acceptedTooltip")}>
                            {nf.format(collector.acceptedHandovers ?? 0)}
                          </span>
                        </td>
                      )}

                      <td className="px-4 py-3 text-center">
                        <StatusPill tone={collector.status === "ACTIVE" ? "success" : "error"}>
                          {t(`statuses.${collector.status}` as Parameters<typeof t>[0])}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {nextCursor && (
              <div className="flex justify-center border-t border-neutral-200 p-4 bg-neutral-50">
                <LoadMoreButton
                  hasMore={Boolean(nextCursor)}
                  isLoading={isLoadingMore}
                  onClick={() =>
                    void loadCollectors({
                      cursor: nextCursor,
                      append: true,
                      search: activeSearch,
                    })
                  }
                />
              </div>
            )}
          </div>

          {nextCursor && (
            <div className="flex justify-center md:hidden pt-2">
              <LoadMoreButton
                hasMore={Boolean(nextCursor)}
                isLoading={isLoadingMore}
                onClick={() =>
                  void loadCollectors({
                    cursor: nextCursor,
                    append: true,
                    search: activeSearch,
                  })
                }
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
