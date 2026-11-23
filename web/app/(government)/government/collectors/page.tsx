"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import {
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
import { portalType } from "@/components/portalType";

const PAGE_LIMIT = 25;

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

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";

  return (
    <div className="space-y-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          {!isDisabled && (
            <button
              type="button"
              onClick={() => void loadCollectors({ search: activeSearch })}
              disabled={isLoading}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60 sm:self-auto"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[40px] bg-white" onClick={() => void loadCollectors({ search: activeSearch })}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isDisabled ? (
        <section className={cn(sectionCard, "flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
          <div className="flex items-start gap-3">
            <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden="true" />
            <div>
              <h2 className={portalType.sectionTitle}>{t("disabledTitle")}</h2>
              <p className={portalType.sectionIntro}>{t("disabledDescription")}</p>
            </div>
          </div>
          <Link href="/government/settings" className="inline-flex min-h-[36px] shrink-0 items-center gap-2 self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 sm:self-auto">
            <Settings className="h-4 w-4" aria-hidden="true" />
            {t("settingsLink")}
          </Link>
        </section>
      ) : (
        <section className={cn(sectionCard, "overflow-hidden")}>
          <div className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <h2 className={portalType.sectionTitle}>{L("কালেক্টর", "Collectors")}</h2>
              <p className={portalType.sectionIntro}>
                {activeSearch
                  ? L(`"${activeSearch}" খুঁজে ${nf.format(collectors.length)} জন`, `${nf.format(collectors.length)} found for "${activeSearch}"`)
                  : L(`${nf.format(collectors.length)} জন দেখানো হচ্ছে`, `Showing ${nf.format(collectors.length)}`)}
              </p>
            </div>
            <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-72" role="search">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                maxLength={200}
                placeholder={L("নাম, এলাকা বা ফোন নম্বর", "Name, area or phone")}
                aria-label={t("searchAria")}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-9 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
              />
              {(searchInput || activeSearch) && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label={t("clearSearch")}
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </form>
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />
              ))}
            </div>
          ) : collectors.length === 0 ? (
            <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
              <Truck className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
              <p className="text-body-sm text-neutral-500">
                {activeSearch ? t("empty") : L("এখনো কোনো যাচাইকৃত কালেক্টর নেই।", "No verified collectors yet.")}
              </p>
            </div>
          ) : (
            <>
              <div className="mt-3 hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_80px_96px_96px] gap-4 border-y border-neutral-100 bg-neutral-50 px-5 py-2 text-caption font-semibold text-neutral-500 sm:px-6 lg:grid">
                <span>{t("columns.collector")}</span>
                <span>{t("columns.serviceArea")}</span>
                <span className="text-right">{t("columns.pickups")}</span>
                <span className="text-right">{L("হাতে মাল", "Stock")}</span>
                {/* Rows only have a fifth cell when handovers are shared (status sits next to the name). */}
                <span className="text-right">{handoversShared ? t("columns.handoversSub") : null}</span>
              </div>
              <ul className="divide-y divide-neutral-100 border-t border-neutral-100 lg:border-t-0">
                {collectors.map((c) => {
                  const name = c.name || L("কালেক্টর", "Collector");
                  const active = c.status === "ACTIVE";
                  return (
                    <li key={c.id} className="grid grid-cols-1 gap-2 px-5 py-3 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_80px_96px_96px] lg:items-center lg:gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF7F0] text-body-sm font-bold text-[#147D64]" aria-hidden="true">
                          {name.trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-body-sm font-semibold text-neutral-900">{name}</span>
                            <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", active ? "bg-[#EAF7F0] text-[#147D64]" : "bg-error-50 text-error-700")}>
                              {t(`statuses.${c.status}` as Parameters<typeof t>[0])}
                            </span>
                          </p>
                          <p className="truncate text-caption text-neutral-500">
                            {[c.phone, vehicleTypeLabel(c.vehicleType) !== "-" ? vehicleTypeLabel(c.vehicleType) : null, c.vehicleNumber, c.licenseNumber ? t("licenseLabel", { value: c.licenseNumber }) : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </div>
                      <div className="min-w-0 pl-12 lg:pl-0">
                        <p className="truncate text-body-sm text-neutral-800" title={c.assignedArea ?? undefined}>{c.assignedArea || "–"}</p>
                        <p className="truncate text-caption text-neutral-500">
                          {[c.cityCorporation, c.serviceAreaRadiusKm != null ? t("radiusKm", { km: nf.format(c.serviceAreaRadiusKm) }) : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="flex gap-4 pl-12 text-caption text-neutral-500 lg:contents lg:pl-0">
                        <span className="text-body-sm font-semibold tabular-nums text-neutral-900 lg:text-right">
                          <span className="mr-1 font-normal text-neutral-500 lg:hidden">{t("columns.pickups")}</span>
                          {nf.format(c.totalCompletedPickups)}
                        </span>
                        <span className="text-body-sm font-semibold tabular-nums text-neutral-900 lg:text-right">
                          <span className="mr-1 font-normal text-neutral-500 lg:hidden">{L("হাতে মাল", "Stock")}</span>
                          {nf1.format(c.currentStock)} {t("kgUnit")}
                        </span>
                        {handoversShared && (
                          <span className="text-body-sm tabular-nums lg:text-right" title={`${t("pendingTooltip")} / ${t("acceptedTooltip")}`}>
                            <span className="mr-1 text-neutral-500 lg:hidden">{t("columns.handovers")}</span>
                            <span className={(c.pendingHandovers ?? 0) > 0 ? "font-semibold text-warning-700" : "text-neutral-500"}>{nf.format(c.pendingHandovers ?? 0)}</span>
                            <span className="text-neutral-400"> / </span>
                            <span className="font-semibold text-neutral-900">{nf.format(c.acceptedHandovers ?? 0)}</span>
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {nextCursor ? (
                <div className="flex justify-center border-t border-neutral-100 py-2">
                  <button
                    type="button"
                    disabled={isLoadingMore}
                    onClick={() => void loadCollectors({ cursor: nextCursor, append: true, search: activeSearch })}
                    className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
                  >
                    {isLoadingMore ? tCommon("loadingMore") : L("আরও দেখান", "Show more")}
                  </button>
                </div>
              ) : (
                <div className="h-2" />
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
