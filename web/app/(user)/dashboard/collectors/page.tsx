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
    <PageContainer className="py-8 max-w-6xl">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {/* Filters */}
      <div className="bg-white p-2 rounded-xl border border-neutral-200 shadow-sm mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-neutral-100 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : !location ? (
        <div className="text-center py-20 bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm">
          <div className="flex justify-center mb-4 text-green-600">
            <Icon icon={BadgeCheck} size="xl" />
          </div>
          <h3 className="text-h4 text-neutral-900 font-medium mb-2">{t("emptyLocationTitle")}</h3>
          <p className="text-neutral-500 max-w-sm mx-auto">{t("emptyLocationDescription")}</p>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-neutral-100 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : collectors.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-2xl border border-neutral-100">
          <div className="flex justify-center mb-4 text-neutral-400">
            <Icon icon={User} size="xl" />
          </div>
          <h3 className="text-h4 text-neutral-900 font-medium mb-2">{t("noResultsTitle")}</h3>
          <p className="text-neutral-500">{t("noResultsDescription")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {collectors.map((collector) => (
            <Card key={collector.id} className="flex flex-col p-6 shadow-sm hover:border-green-300 transition-colors bg-white">
              <div className="flex items-start gap-4 mb-4">
                <label
                  className={cn(
                    "flex items-center justify-center h-5 w-5 shrink-0 cursor-pointer",
                    !selectedIds.includes(collector.id) && selectedIds.length >= MAX_SELECTED_COLLECTORS && "opacity-50 cursor-not-allowed",
                  )}
                  title={t("selectCollectorLabel")}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(collector.id)}
                    disabled={!selectedIds.includes(collector.id) && selectedIds.length >= MAX_SELECTED_COLLECTORS}
                    onChange={() => toggleSelected(collector.id)}
                    className="rounded text-green-600 focus:ring-green-500 w-4 h-4"
                    aria-label={t("selectCollectorLabel")}
                  />
                </label>
                <div className="relative h-16 w-16 overflow-hidden rounded-full border border-neutral-200 shrink-0">
                  {collector.avatarUrl ? (
                    <Image
                      src={resolveAvatarUrl(collector.avatarUrl) as string}
                      alt={collector.fullName}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-neutral-100 text-neutral-400">
                      <Icon icon={User} size="lg" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <h3 className="font-bold text-neutral-900 leading-tight line-clamp-1">{collector.fullName}</h3>
                    <Icon icon={BadgeCheck} className="text-green-500 shrink-0" size="sm" />
                  </div>
                  <div className="flex items-center gap-2 text-caption text-neutral-600">
                    <span className="flex items-center gap-1">
                      <Icon icon={Star} size="sm" className="text-yellow-500" />
                      <span className="font-medium text-neutral-900">{collector.averageRating?.toFixed(1) || t("newCollector")}</span>
                      {collector.totalRatings > 0 && <span>({collector.totalRatings})</span>}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 mb-6">
                <div className="flex items-center gap-2 text-body-sm text-neutral-700 bg-neutral-50 p-2 rounded-lg">
                  <Icon icon={Truck} size="sm" className="text-neutral-400" />
                  {VEHICLE_TYPE_LABELS[collector.vehicleType]}
                </div>
                {collector.phone && (
                  <a
                    href={`tel:${collector.phone}`}
                    className="flex items-center gap-2 text-body-sm text-neutral-700 bg-neutral-50 p-2 rounded-lg hover:bg-neutral-100 transition-colors"
                  >
                    <Icon icon={Phone} size="sm" className="text-neutral-400" />
                    {collector.phone}
                  </a>
                )}
              </div>

              <div className="mt-auto pt-4 border-t border-neutral-100 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-caption font-medium text-green-700 bg-green-50 px-2 py-1 rounded-md line-clamp-1">
                  <Icon icon={MapPin} size="sm" className="shrink-0" />
                  {collector.distanceKm !== null ? t("distanceAway", { distance: collector.distanceKm.toFixed(1) }) : t("locationNotSet")}
                </span>
                <Link href={buildRequestHref([collector.id], [collector.fullName])}>
                  <Button variant="secondary" size="sm" className="text-green-800">
                    {t("requestButton")}
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 bg-white shadow-lg border border-neutral-200 rounded-full px-5 py-3">
          <span className="text-body-sm font-medium text-neutral-800">
            {t("collectorsSelectedCount", { count: selectedIds.length, max: MAX_SELECTED_COLLECTORS })}
          </span>
          <Link href={buildRequestHref(selectedIds, selectedCollectors.map((c) => c.fullName))}>
            <Button size="sm" className="rounded-full">
              {t("requestSelectedButton", { count: selectedIds.length })}
            </Button>
          </Link>
        </div>
      )}
    </PageContainer>
  );
}
