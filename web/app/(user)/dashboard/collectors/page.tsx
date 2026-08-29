"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { BadgeCheck, MapPin, Phone, Star, Truck, User } from "lucide-react";
import { VEHICLE_TYPE_LABELS, type VehicleType } from "@/lib/vehicleType";
import { getVerifiedCollectors, type CollectorDirectoryEntry, type CollectorSort } from "@/lib/api/collectors";
import { getMyProfile, resolveAvatarUrl } from "@/lib/api/users";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { LocationPickerPill, type ResolvedLocation, type SavedAddress } from "@/components/LocationPickerPill";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const RATING_OPTION_KEYS = [
  { value: "", labelKey: "ratingAny" },
  { value: "3", labelKey: "rating3" },
  { value: "4", labelKey: "rating4" },
  { value: "4.5", labelKey: "rating45" },
] as const;

const SORT_OPTION_KEYS: { value: CollectorSort; labelKey: string }[] = [
  { value: "nearest", labelKey: "sortNearest" },
  { value: "rating", labelKey: "sortTopRated" },
];

export default function CollectorsDirectoryView() {
  const t = useTranslations("collectorsSearchPage");
  const RATING_OPTIONS = RATING_OPTION_KEYS.map((o) => ({ value: o.value, label: t(o.labelKey) }));
  const SORT_OPTIONS = SORT_OPTION_KEYS.map((o) => ({ value: o.value, label: t(o.labelKey) }));
  const [savedAddress, setSavedAddress] = React.useState<SavedAddress | null>(null);
  const [location, setLocation] = React.useState<ResolvedLocation | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = React.useState(true);

  const [vehicleType, setVehicleType] = React.useState<VehicleType | "ALL">("ALL");
  const [minRating, setMinRating] = React.useState<string>("");
  const [sort, setSort] = React.useState<CollectorSort>("nearest");

  const [collectors, setCollectors] = React.useState<CollectorDirectoryEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  const MAX_SELECTED_COLLECTORS = 5;
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const selectedCollectors = collectors.filter((c) => selectedIds.includes(c.id));

  function toggleSelected(collectorId: string) {
    setSelectedIds((prev) => {
      if (prev.includes(collectorId)) return prev.filter((id) => id !== collectorId);
      if (prev.length >= MAX_SELECTED_COLLECTORS) return prev;
      return [...prev, collectorId];
    });
  }

  function buildRequestHref(ids: string[], names: string[]) {
    const idsParam = ids.join(",");
    const namesParam = names.map((n) => encodeURIComponent(n)).join(",");
    return `/dashboard/analyze?preferredCollectorIds=${idsParam}&collectorNames=${namesParam}`;
  }

  React.useEffect(() => {
    let active = true;
    getMyProfile()
      .then(({ user }) => {
        if (!active) return;
        if (user.formattedAddress && user.latitude !== null && user.longitude !== null) {
          const address: SavedAddress = {
            formattedAddress: user.formattedAddress,
            latitude: user.latitude,
            longitude: user.longitude,
          };
          setSavedAddress(address);
          setLocation({ label: address.formattedAddress, latitude: address.latitude, longitude: address.longitude });
        }
        setIsLoadingProfile(false);
      })
      .catch((err) => {
        console.error(err);
        if (active) setIsLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!location) {
      setCollectors([]);
      return;
    }

    let active = true;
    setIsLoading(true);

    getVerifiedCollectors({
      lat: location.latitude,
      lng: location.longitude,
      vehicleType: vehicleType !== "ALL" ? vehicleType : undefined,
      minRating: minRating ? Number(minRating) : undefined,
      sort,
    })
      .then((data) => {
        if (active) {
          setCollectors(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error(err);
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [location, vehicleType, minRating, sort]);

  const vehicleOptions = [
    { value: "ALL", label: t("allVehicles") },
    ...Object.entries(VEHICLE_TYPE_LABELS).map(([val, label]) => ({
      value: val,
      label,
    })),
  ];

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {t("subtitle")}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 pb-8">
        {/* Filters */}
        <div className="bg-white p-3 rounded-md border border-[#E2E8F0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <LocationPickerPill savedAddress={savedAddress} value={location} onChange={setLocation} className="w-full sm:w-[280px] shrink-0" />
          <div className="flex flex-wrap gap-2">
          <FilterPillSelect
            label={t("vehicleFilterLabel")}
            value={vehicleType}
            onChange={(v) => setVehicleType(v as VehicleType | "ALL")}
            active={vehicleType !== "ALL"}
            options={vehicleOptions}
          />
          <FilterPillSelect
            label={t("sortFilterLabel")}
            value={sort}
            onChange={(v) => setSort(v as CollectorSort)}
            active
            options={SORT_OPTIONS}
          />
        </div>
      </div>

        {/* Results */}
        {isLoadingProfile ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-200 animate-pulse rounded-md" />
            ))}
          </div>
        ) : !location ? (
          <div className="text-center py-20 bg-[#F8FAFC] rounded-md border border-dashed border-[#E2E8F0] shadow-sm">
            <div className="flex justify-center mb-4 text-emerald-600">
              <Icon icon={BadgeCheck} size="xl" />
            </div>
            <h3 className="text-[14px] font-bold text-[#0F172A] mb-1">{t("emptyLocationTitle")}</h3>
            <p className="text-[11px] font-medium text-[#64748B] max-w-sm mx-auto">{t("emptyLocationDescription")}</p>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-200 animate-pulse rounded-md" />
            ))}
          </div>
        ) : collectors.length === 0 ? (
          <div className="text-center py-20 bg-[#F8FAFC] rounded-md border border-dashed border-[#E2E8F0]">
            <div className="flex justify-center mb-4 text-[#94A3B8]">
              <Icon icon={User} size="xl" />
            </div>
            <h3 className="text-[14px] font-bold text-[#0F172A] mb-1">{t("noResultsTitle")}</h3>
            <p className="text-[11px] font-medium text-[#64748B]">{t("noResultsDescription")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collectors.map((collector) => (
            <div key={collector.id} className="flex flex-col bg-white border border-[#E2E8F0] rounded-md p-4 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-start gap-3 mb-4">
                <label
                  className={cn(
                    "flex items-center justify-center h-4 w-4 shrink-0 cursor-pointer mt-1",
                    !selectedIds.includes(collector.id) && selectedIds.length >= MAX_SELECTED_COLLECTORS && "opacity-50 cursor-not-allowed",
                  )}
                  title={t("selectCollectorLabel")}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(collector.id)}
                    disabled={!selectedIds.includes(collector.id) && selectedIds.length >= MAX_SELECTED_COLLECTORS}
                    onChange={() => toggleSelected(collector.id)}
                    className="rounded text-primary-600 focus:ring-primary-500 w-3.5 h-3.5 border-[#CBD5E1]"
                    aria-label={t("selectCollectorLabel")}
                  />
                </label>
                <div className="relative h-12 w-12 overflow-hidden rounded-full border border-[#E2E8F0] shrink-0 bg-[#F8FAFC]">
                  {collector.avatarUrl ? (
                    <Image
                      src={resolveAvatarUrl(collector.avatarUrl) as string}
                      alt={collector.fullName}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                     <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                      <Icon icon={User} size="sm" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <h3 className="font-bold text-[12px] text-[#0F172A] leading-tight line-clamp-1">{collector.fullName}</h3>
                    <Icon icon={BadgeCheck} className="text-primary-500 shrink-0" size="sm" />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                    <span className="flex items-center gap-1 font-bold">
                      <Icon icon={Star} size="sm" className="text-amber-500 w-3 h-3" />
                      <span className="text-[#0F172A]">{collector.averageRating?.toFixed(1) || t("newCollector")}</span>
                      {collector.totalRatings > 0 && <span className="font-medium">({collector.totalRatings})</span>}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 mb-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] p-2 rounded">
                  <Icon icon={Truck} size="sm" className="text-[#64748B] w-3.5 h-3.5" />
                  {VEHICLE_TYPE_LABELS[collector.vehicleType]}
                </div>
                {collector.phone && (
                  <a
                    href={`tel:${collector.phone}`}
                    className="flex items-center gap-2 text-[11px] font-bold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] p-2 rounded hover:bg-[#F1F5F9] transition-colors"
                  >
                    <Icon icon={Phone} size="sm" className="text-[#64748B] w-3.5 h-3.5" />
                    {collector.phone}
                  </a>
                )}
              </div>

              <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 line-clamp-1">
                  <Icon icon={MapPin} size="sm" className="shrink-0 w-3 h-3" />
                  {collector.distanceKm !== null ? t("distanceAway", { distance: collector.distanceKm.toFixed(1) }) : t("locationNotSet")}
                </span>
                <Link href={buildRequestHref([collector.id], [collector.fullName])}>
                  <Button variant="secondary" size="sm" className="text-[11px] h-7 px-3">
                    {t("requestButton")}
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 bg-white shadow-lg border border-[#E2E8F0] rounded-full px-4 py-2">
          <span className="text-[12px] font-bold text-[#0F172A]">
            {t("collectorsSelectedCount", { count: selectedIds.length, max: MAX_SELECTED_COLLECTORS })}
          </span>
          <Link href={buildRequestHref(selectedIds, selectedCollectors.map((c) => c.fullName))}>
            <Button size="sm" className="rounded-full text-[12px] h-8 px-4">
              {t("requestSelectedButton", { count: selectedIds.length })}
            </Button>
          </Link>
        </div>
      )}
      </div>
    </div>
    </PageContainer>
  );
}
