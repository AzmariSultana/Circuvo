"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Truck, Package, Clock, MapPin, Home, Navigation, Search, Camera, Sparkles, X } from "lucide-react";
import { AddressAutocomplete, type AddressSuggestion } from "@/components/AddressAutocomplete";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { WastePhotoUpload } from "@/components/WastePhotoUpload";
import { getWasteScanById, type WasteAnalysisReport } from "@/lib/api/wasteAnalysis";

import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { PageContainer } from "@/components/PageContainer";
import { Select } from "@/components/Select";
import { StepProgress } from "@/components/StepProgress";
import { getVerifiedCollectors, type CollectorDirectoryEntry } from "@/lib/api/collectors";
import { SummaryPanel, SummaryRow } from "@/components/SummaryPanel";
import { DatePicker } from "@/components/DatePicker";

import { WasteCategorySelector, type WasteCategory } from "@/components/WasteCategorySelector";
import { AuthApiError } from "@/lib/api/auth";
import { fetchAddressSuggestions, fetchPlaceDetails, PlacesConfigError, fetchReverseGeocode, type PlaceDetails } from "@/lib/api/places";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { cn } from "@/lib/utils";
import { createPickupRequest } from "@/lib/api/pickups";
import { publicEnv } from "@/lib/env";
import { useTranslations } from "next-intl";

// Flattened form: all steps are now displayed simultaneously.

function resolveSubmitPickupErrorMessage(err: unknown, t: ReturnType<typeof useTranslations>): string {
  if (err instanceof AuthApiError) {
    const messages: Record<string, string> = {
      VALIDATION_ERROR: t("errors.VALIDATION_ERROR"),
      GEOCODING_NOT_CONFIGURED: t("errors.GEOCODING_NOT_CONFIGURED"),
      GEOCODING_FAILED: t("errors.GEOCODING_FAILED"),
      FORBIDDEN: t("errors.FORBIDDEN"),
    };
    return messages[err.code] ?? t("errors.UNKNOWN");
  }
  return t("errors.UNKNOWN");
}



const ADDRESS_DEBOUNCE_MS = 300;
const ADDRESS_MIN_QUERY_LENGTH = 3;

function earliestAvailableDateIso(): string {
  const now = new Date();
  
  // Operational Cut-off: If it's 11:00 PM or later, same-day pickup is no longer possible.
  // TEMPORARY CHANGE: Changed from 16 (4 PM) to 23 (11 PM) for testing
  if (now.getHours() >= 23) {
    now.setDate(now.getDate() + 1); // Shift to tomorrow
  }
  
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildTimeSlotIso(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0).toISOString();
}

function formatWindowSummary(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function NewPickupRequestView() {
  const t = useTranslations("pickupNewPage");
  const router = useRouter();
  const searchParams = useSearchParams();
  const preferredCollectorIdsParam = searchParams.get("preferredCollectorIds");
  const preferredCollectorNamesParam = searchParams.get("collectorNames");
  const deepLinkedCollectorIds = React.useMemo(
    () => (preferredCollectorIdsParam ? preferredCollectorIdsParam.split(",").filter(Boolean) : []),
    [preferredCollectorIdsParam],
  );
  const deepLinkedCollectorNames = React.useMemo(() => {
    const names = preferredCollectorNamesParam
      ? preferredCollectorNamesParam.split(",").map((n) => decodeURIComponent(n))
      : [];
    const map: Record<string, string> = {};
    deepLinkedCollectorIds.forEach((id, i) => {
      if (names[i]) map[id] = names[i];
    });
    return map;
  }, [preferredCollectorNamesParam, deepLinkedCollectorIds]);
  const analysisIdParam = searchParams.get("analysisId");
  const analysisIdsParam = searchParams.get("analysisIds");
  const analysisIds = React.useMemo(() => {
    if (analysisIdsParam) return analysisIdsParam.split(",").filter(Boolean);
    if (analysisIdParam) return [analysisIdParam];
    return [];
  }, [analysisIdParam, analysisIdsParam]);

  const MAX_PREFERRED_COLLECTORS = 5;

  const [validationMessage, setValidationMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const [analysisReports, setAnalysisReports] = React.useState<WasteAnalysisReport[]>([]);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = React.useState(analysisIds.length > 0);
  const [analysisLoadError, setAnalysisLoadError] = React.useState<string | null>(null);

  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [estimatedTotalWeight, setEstimatedTotalWeight] = React.useState<number | "">("");
  const [categoryQuantities, setCategoryQuantities] = React.useState<Record<string, { value: string; unit: string }>>({});
  const [date, setDate] = React.useState("");
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [wasteDescription, setWasteDescription] = React.useState("");


  const [localCollectors, setLocalCollectors] = React.useState<CollectorDirectoryEntry[]>([]);
  const [selectedCollectorIds, setSelectedCollectorIds] = React.useState<string[]>(deepLinkedCollectorIds);
  const [collectorSearchQuery, setCollectorSearchQuery] = React.useState("");
  const [isCollectorSearchFocused, setIsCollectorSearchFocused] = React.useState(false);

  function selectCollector(collectorId: string) {
    setSelectedCollectorIds((prev) => {
      if (prev.includes(collectorId) || prev.length >= MAX_PREFERRED_COLLECTORS) return prev;
      return [...prev, collectorId];
    });
    setCollectorSearchQuery("");
  }

  function removeCollector(collectorId: string) {
    setSelectedCollectorIds((prev) => prev.filter((id) => id !== collectorId));
  }

  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [profileError, setProfileError] = React.useState<string | null>(null);

  const [addressMode, setAddressMode] = React.useState<"saved" | "custom" | "current">("saved");
  const [addressModeTouched, setAddressModeTouched] = React.useState(false);
  const [customAddressQuery, setCustomAddressQuery] = React.useState("");
  const [customAddressSuggestions, setCustomAddressSuggestions] = React.useState<AddressSuggestion[]>([]);
  const [isLoadingAddressSuggestions, setIsLoadingAddressSuggestions] = React.useState(false);
  const [addressSuggestionsError, setAddressSuggestionsError] = React.useState<string | null>(null);
  const [selectedCustomPlace, setSelectedCustomPlace] = React.useState<AddressSuggestion | null>(null);
  const [selectedCustomPlaceDetails, setSelectedCustomPlaceDetails] = React.useState<PlaceDetails | null>(null);

  const [currentLocationPlace, setCurrentLocationPlace] = React.useState<PlaceDetails | null>(null);
  const [isLoadingCurrentLocation, setIsLoadingCurrentLocation] = React.useState(false);
  const [currentLocationError, setCurrentLocationError] = React.useState<string | null>(null);

  const addressSessionTokenRef = React.useRef<string | null>(null);
  const addressDebounceTimerRef = React.useRef<number | null>(null);
  const addressRequestSeqRef = React.useRef(0);

  React.useEffect(() => {
    let cancelled = false;
    getMyProfile()
      .then(({ user }) => {
        if (cancelled) return;
        setProfile(user);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof AuthApiError
            ? t("profileLoadErrorAuth")
            : t("profileLoadErrorGeneric");
        setProfileError(message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    if (analysisIds.length > 0) {
      Promise.allSettled(analysisIds.map((id) => getWasteScanById(id).then((r) => r.scan)))
        .then((settled) => {
          if (cancelled) return;
          const scans = settled
            .filter((r): r is PromiseFulfilledResult<WasteAnalysisReport> => r.status === "fulfilled")
            .map((r) => r.value);
          const failedCount = settled.length - scans.length;
          if (failedCount > 0) {
            settled
              .filter((r): r is PromiseRejectedResult => r.status === "rejected")
              .forEach((r) => console.error("Failed to load waste analysis report", r.reason));
            setAnalysisLoadError(t("analysisLoadError", { count: failedCount }));
          }
          if (scans.length === 0) return;
          setAnalysisReports(scans);

          // Group the detected items by category (a pickup request's quantity UI is
          // per-category, not per-item) and default each group's quantity to a piece
          // count — the user confirms the real weight/quantity before submitting.
          const categoriesInOrder: WasteCategory[] = [];
          const countByCategory: Record<string, number> = {};
          for (const scan of scans) {
            if (!scan.suggestedCategory) continue;
            if (!countByCategory[scan.suggestedCategory]) {
              countByCategory[scan.suggestedCategory] = 0;
              categoriesInOrder.push(scan.suggestedCategory);
            }
            countByCategory[scan.suggestedCategory] += 1;
          }
          if (categoriesInOrder.length > 0) {
            setCategories(categoriesInOrder);
            setCategoryQuantities(
              categoriesInOrder.reduce((acc, category) => {
                acc[category] = { value: String(countByCategory[category]), unit: "pieces" };
                return acc;
              }, {} as Record<string, { value: string; unit: string }>),
            );
          }

          const mergedPhotoUrls = Array.from(new Set(scans.flatMap((scan) => scan.photoUrls || []))).slice(0, 4);
          if (mergedPhotoUrls.length > 0) {
            setPhotoUrls(mergedPhotoUrls);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsLoadingAnalysis(false);
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [analysisIds]);

  React.useEffect(() => {
    if (!addressModeTouched && profile && !profile.placeId) {
      setAddressMode("custom");
    }
  }, [profile, addressModeTouched]);

  React.useEffect(() => {
    return () => {
      if (addressDebounceTimerRef.current !== null) window.clearTimeout(addressDebounceTimerRef.current);
    };
  }, []);

  const resolvedLocation = React.useMemo<PlaceDetails | null>(() => {
    if (
      addressMode === "saved" &&
      profile?.placeId &&
      profile.formattedAddress &&
      profile.latitude !== null &&
      profile.longitude !== null
    ) {
      return {
        placeId: profile.placeId,
        formattedAddress: profile.formattedAddress,
        latitude: profile.latitude,
        longitude: profile.longitude,
      };
    }
    if (addressMode === "current" && currentLocationPlace) return currentLocationPlace;
    if (addressMode === "custom" && selectedCustomPlaceDetails) return selectedCustomPlaceDetails;
    return null;
  }, [addressMode, profile, currentLocationPlace, selectedCustomPlaceDetails]);

  React.useEffect(() => {
    if (resolvedLocation) {
      getVerifiedCollectors({ lat: resolvedLocation.latitude, lng: resolvedLocation.longitude })
        .then(setLocalCollectors)
        .catch(console.error);
    } else {
      setLocalCollectors([]);
    }
  }, [resolvedLocation]);



  function ensureAddressSessionToken(): string {
    if (!addressSessionTokenRef.current) {
      addressSessionTokenRef.current = crypto.randomUUID();
    }
    return addressSessionTokenRef.current;
  }

  async function runAddressSuggestionsFetch(query: string) {
    const seq = ++addressRequestSeqRef.current;
    setIsLoadingAddressSuggestions(true);
    setAddressSuggestionsError(null);
    try {
      const token = ensureAddressSessionToken();
      const results = await fetchAddressSuggestions(query, token);
      if (seq !== addressRequestSeqRef.current) return;
      setCustomAddressSuggestions(results);
      setIsLoadingAddressSuggestions(false);
    } catch (err) {
      if (seq !== addressRequestSeqRef.current) return;
      setCustomAddressSuggestions([]);
      setIsLoadingAddressSuggestions(false);
      setAddressSuggestionsError(
        err instanceof PlacesConfigError
          ? t("addressSearchUnavailable")
          : t("addressSuggestionsError"),
      );
    }
  }

  function handleAddressModeChange(id: string) {
    setAddressModeTouched(true);
    setAddressMode(id as "saved" | "custom" | "current");
  }

  const handleDetectLocation = React.useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setCurrentLocationError(t("geolocationUnsupported"));
      return;
    }
    setIsLoadingCurrentLocation(true);
    setCurrentLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        fetchReverseGeocode(position.coords.latitude, position.coords.longitude)
          .then((place) => {
            setCurrentLocationPlace(place);
            setIsLoadingCurrentLocation(false);
          })
          .catch((err: unknown) => {
            setCurrentLocationError(err instanceof Error ? err.message : t("couldntDetectAddress"));
            setIsLoadingCurrentLocation(false);
          });
      },
      (err) => {
        setCurrentLocationError(t("couldntGetLocation", { message: err.message }));
        setIsLoadingCurrentLocation(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }, []);

  React.useEffect(() => {
    if (addressMode === "current" && !currentLocationPlace && !isLoadingCurrentLocation && !currentLocationError) {
      handleDetectLocation();
    }
  }, [addressMode, currentLocationPlace, isLoadingCurrentLocation, currentLocationError, handleDetectLocation]);

  function handleCustomAddressQueryChange(nextQuery: string) {
    setCustomAddressQuery(nextQuery);
    setSelectedCustomPlace(null); // any manual edit invalidates a previously-picked suggestion
    setSelectedCustomPlaceDetails(null);

    if (addressDebounceTimerRef.current !== null) window.clearTimeout(addressDebounceTimerRef.current);

    const trimmed = nextQuery.trim();
    if (trimmed.length < ADDRESS_MIN_QUERY_LENGTH) {
      addressRequestSeqRef.current += 1;
      setCustomAddressSuggestions([]);
      setIsLoadingAddressSuggestions(false);
      setAddressSuggestionsError(null);
      return;
    }

    addressDebounceTimerRef.current = window.setTimeout(() => {
      void runAddressSuggestionsFetch(trimmed);
    }, ADDRESS_DEBOUNCE_MS);
  }

  function handleSelectCustomAddress(suggestion: AddressSuggestion) {
    if (addressDebounceTimerRef.current !== null) window.clearTimeout(addressDebounceTimerRef.current);
    addressRequestSeqRef.current += 1;
    addressSessionTokenRef.current = null; // the Autocomplete "session" ends once a pick is made
    setSelectedCustomPlace(suggestion);
    setCustomAddressQuery(suggestion.description);
    setCustomAddressSuggestions([]);
    setIsLoadingAddressSuggestions(false);
    setAddressSuggestionsError(null);
    setSelectedCustomPlaceDetails(null);
    fetchPlaceDetails(suggestion.placeId)
      .then(setSelectedCustomPlaceDetails)
      .catch(() => setAddressSuggestionsError(t("couldntResolveAddress")));
  }

  const pickupDateIso = date ? buildTimeSlotIso(date) : null;
  const isSlotInPast = pickupDateIso !== null && new Date(pickupDateIso) < new Date(new Date().setHours(0,0,0,0));

  const resolvedPlaceId = resolvedLocation?.placeId ?? null;
  const resolvedAddressLabel = resolvedLocation?.formattedAddress ?? null;

  const computedTotalWeight = React.useMemo(() => {
    let total = 0;
    for (const cat of categories) {
      if (categoryQuantities[cat]?.unit === "kg") {
        const weight = parseFloat(categoryQuantities[cat]?.value || "0");
        if (!isNaN(weight)) total += weight;
      }
    }
    return total;
  }, [categories, categoryQuantities]);

  // Full searchable pool: nearby collectors plus any deep-linked picks the
  // household arrived with (even if those fall outside the nearby fetch).
  const collectorSearchPool = React.useMemo(() => {
    const options = localCollectors.map((col) => ({
      id: col.id,
      fullName: col.fullName,
      averageRating: col.averageRating,
    }));
    const knownIds = new Set(options.map((o) => o.id));
    for (const id of deepLinkedCollectorIds) {
      if (!knownIds.has(id)) {
        options.push({ id, fullName: deepLinkedCollectorNames[id] ?? "Collector", averageRating: null });
      }
    }
    return options;
  }, [localCollectors, deepLinkedCollectorIds, deepLinkedCollectorNames]);

  const selectedCollectorDetails = selectedCollectorIds
    .map((id) => collectorSearchPool.find((c) => c.id === id))
    .filter((c): c is (typeof collectorSearchPool)[number] => !!c);

  // With no query, list every unselected nearby collector (scrollable) so
  // the household can browse just like the old single-select dropdown;
  // typing narrows it down by name.
  const collectorSearchResults = React.useMemo(() => {
    const query = collectorSearchQuery.trim().toLowerCase();
    return collectorSearchPool.filter(
      (c) => !selectedCollectorIds.includes(c.id) && (!query || c.fullName.toLowerCase().includes(query)),
    );
  }, [collectorSearchPool, collectorSearchQuery, selectedCollectorIds]);

  const allCategoriesHaveQuantity = categories.every(cat => parseFloat(categoryQuantities[cat]?.value || "0") > 0);

  const canSubmit =
    !isSubmitting &&
    categories.length > 0 &&
    allCategoriesHaveQuantity &&
    date !== "" &&
    !isSlotInPast &&
    resolvedPlaceId !== null &&
    photoUrls.length > 0 &&
    photoUrls.length <= 4;

  function handleCategoriesChange(nextCategories: WasteCategory[]) {
    setCategories(nextCategories);
    setCategoryQuantities(prev => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (!nextCategories.includes(key as WasteCategory)) {
          delete next[key];
        }
      }
      return next;
    });
  }



  async function handleSubmitPickupRequest() {
    if (!date || !resolvedPlaceId || categories.length === 0 || !allCategoriesHaveQuantity) return;
    if (photoUrls.length === 0 || photoUrls.length > 4) return;

    if (computedTotalWeight >= 50) {
      setSubmitError(t("bulkWeightError"));
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const payload = {
        items: categories.map((category) => {
          const qty = categoryQuantities[category];
          const val = qty?.value ? parseFloat(qty.value) : 0;
          return {
            category,
            exactWeightKg: qty?.unit === "kg" ? val : undefined,
            quantity: qty?.unit !== "kg" ? val : undefined,
            quantityUnit: qty?.unit !== "kg" ? qty?.unit : undefined,
          };
        }),
        pickupDate: buildTimeSlotIso(date),
        placeId: resolvedPlaceId,
        formattedAddress: resolvedLocation?.formattedAddress,
        latitude: resolvedLocation?.latitude,
        longitude: resolvedLocation?.longitude,
        ...(selectedCollectorIds.length > 0 ? { preferredCollectorIds: selectedCollectorIds } : {}),
        wasteAnalysisIds: analysisIds.length > 0 ? analysisIds : undefined,
        photoUrls,
        wasteDescription: wasteDescription.trim() ? wasteDescription.trim() : undefined,
      };

      await createPickupRequest(payload);
      router.push("/dashboard/active-pickups");
    } catch (err) {
      setSubmitError(resolveSubmitPickupErrorMessage(err, t));
      setIsSubmitting(false);
    }
  }

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">
      {/* Header (Compact) */}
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

      {profileError && <ErrorBanner>{profileError}</ErrorBanner>}
      {analysisLoadError && <ErrorBanner>{analysisLoadError}</ErrorBanner>}

      <form onSubmit={(e) => { e.preventDefault(); void handleSubmitPickupRequest(); }} className="flex flex-col gap-4">

      {isLoadingAnalysis && (
        <div className="flex justify-center py-8">
          <p className="text-body-sm text-neutral-500">{t("loadingAnalysis")}</p>
        </div>
      )}

      {!isLoadingAnalysis && (
      <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          {/* Section 1: Categories */}
          <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                <Icon icon={Package} size="lg" />
              </div>
              <div>
                <h2 className="text-[13px] font-bold text-neutral-900">{t("whatAreYouSelling")}</h2>
                <p className="mt-0.5 text-[11px] text-neutral-500">{t("whatAreYouSellingSub")}</p>
              </div>
            </div>
            <WasteCategorySelector
              value={categories}
              onChange={handleCategoriesChange}
              aria-label={t("whatAreYouSelling")}
              className="mt-5"
            />
          </Card>

          {analysisIds.length > 0 ? (
            <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                  <Icon icon={Camera} size="lg" />
                </div>
                <div>
                  <h2 className="text-[13px] font-bold text-neutral-900">{t("photosTitle")}</h2>
                  <p className="mt-0.5 text-[11px] text-neutral-500">{t("smartPickupPhotosSub")}</p>
                </div>
              </div>
              {photoUrls.length > 0 && (
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                  {photoUrls.map((url, i) => (
                    <div key={i} className="w-24 h-24 flex-shrink-0 rounded-md overflow-hidden border border-neutral-200">
                      <img
                        src={url.startsWith("http") ? url : `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`}
                        alt={t("aiPreview.wasteItemAlt")}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
              {analysisReports.length > 0 && (
                <div className="mt-6 flex flex-col gap-3">
                  {analysisReports.map((report) => (
                    (report.visualCondition || report.visibleDamage || report.aiSummary) && (
                      <div key={report.id} className="bg-primary-50/50 border border-primary-100 rounded-md p-5 shadow-sm">
                        <div className="flex items-center gap-2 mb-3">
                          <Icon icon={Sparkles} size="sm" className="text-primary-600" />
                          <h3 className="text-xs font-semibold text-primary-700 uppercase tracking-wider">
                            {report.objectType ? `${t("aiPreview.title")} — ${report.objectType}` : t("aiPreview.title")}
                          </h3>
                        </div>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div className="bg-white p-3 rounded-md border border-primary-50 shadow-sm">
                            <p className="text-[10px] text-neutral-500 uppercase font-semibold mb-1">{t("aiPreview.visualCondition")}</p>
                            <p className="text-sm font-medium text-neutral-900">{report.visualCondition || t("aiPreview.unknown")}</p>
                          </div>
                          <div className="bg-white p-3 rounded-md border border-primary-50 shadow-sm">
                            <p className="text-[10px] text-neutral-500 uppercase font-semibold mb-1">{t("aiPreview.visibleDamage")}</p>
                            <p className="text-sm font-medium text-red-600 line-clamp-2">{report.visibleDamage || t("aiPreview.noneVisible")}</p>
                          </div>
                        </div>
                        {report.aiSummary && (
                          <p className="text-xs text-neutral-600 leading-relaxed italic border-l-2 border-primary-300 pl-3">
                            &quot;{report.aiSummary}&quot;
                          </p>
                        )}
                      </div>
                    )
                  ))}
                </div>
              )}
            </Card>
          ) : (
            <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                  <Icon icon={Camera} size="lg" />
                </div>
                <div>
                  <h2 className="text-[13px] font-bold text-neutral-900">{t("photosTitle")}</h2>
                  <p className="mt-0.5 text-[11px] text-neutral-500">{t("photosSub")}</p>
                </div>
              </div>
              <WastePhotoUpload value={photoUrls} onChange={setPhotoUrls} disabled={isSubmitting} />
              {photoUrls.length === 0 && (
                <p className="mt-2 text-body-sm text-red-600">{t("photosRequired")}</p>
              )}
              <div className="mt-8">
                <label className="text-sm font-semibold tracking-wide text-neutral-700 mb-2.5 block uppercase">{t("descriptionLabel")}</label>
                <textarea
                  className="w-full rounded-md border border-neutral-200 bg-neutral-50/50 px-5 py-4 text-body text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 transition-all resize-none shadow-sm"
                  rows={3}
                  placeholder={t("descriptionPlaceholder")}
                  value={wasteDescription}
                  onChange={(e) => setWasteDescription(e.target.value)}
                  disabled={isSubmitting}
                  maxLength={1000}
                />
              </div>
            </Card>
          )}

        </div>

        <div className="flex flex-col gap-4">
          {/* Section 2: Quantity & Time */}
          <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                  <Icon icon={Clock} size="md" />
                </div>
                <div>
                  <h2 className="text-[13px] font-bold text-neutral-900">{t("quantitiesAndTime")}</h2>
                  <p className="mt-0.5 text-[11px] text-neutral-500">{t("quantitiesAndTimeSub")}</p>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-end">
                    <p className="text-body-sm font-semibold text-neutral-900">{t("estimatedWeight")}</p>
                    {computedTotalWeight > 0 && (
                      <span className="text-label font-semibold text-primary-600 bg-primary-50 px-2 py-0.5 rounded">
                        {t("totalWeight", { weight: computedTotalWeight })}
                      </span>
                    )}
                  </div>

                  {categories.length === 0 ? (
                    <div className="rounded-md border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center">
                      <p className="text-body-sm text-neutral-500">{t("selectMaterialsMsg")}</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-neutral-50/50 p-3">
                      {categories.map((cat) => (
                        <div key={cat} className="flex items-center justify-between gap-4">
                          <label className="text-body-sm font-medium text-neutral-700 capitalize">
                            {cat.toLowerCase().replace(/_/g, " ")}
                          </label>
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              min="0.1"
                              step="0.1"
                              placeholder="e.g. 5"
                              value={categoryQuantities[cat]?.value || ""}
                              onChange={(e) => setCategoryQuantities(prev => ({ ...prev, [cat]: { ...prev[cat], value: e.target.value, unit: prev[cat]?.unit || "kg" } }))}
                              className="bg-white w-24"
                            />
                            <Select
                              value={categoryQuantities[cat]?.unit || "kg"}
                              onChange={(e) => setCategoryQuantities(prev => ({ ...prev, [cat]: { ...prev[cat], unit: e.target.value } }))}
                              className="w-28 bg-white"
                              options={[
                                { value: "kg", label: t("units.kg") },
                                { value: "pieces", label: t("units.pieces") },
                                { value: "bags", label: t("units.bags") },
                                { value: "boxes", label: t("units.boxes") }
                              ]}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="h-px w-full bg-neutral-100" />

                <div className="grid grid-cols-1 gap-4 bg-neutral-50/50 border border-neutral-200 rounded-md p-4">
                  <DatePicker
                    label={t("pickupDate")}
                    min={earliestAvailableDateIso()}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </div>
              </div>
            </Card>

          {/* Section 3: Address */}
          <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                <Icon icon={MapPin} size="md" />
              </div>
              <div>
                <h2 className="text-[13px] font-bold text-neutral-900 leading-tight">{t("pickupAddress")}</h2>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {/* Option: Saved Address */}
              <button
                type="button"
                disabled={Boolean(profile) && !profile?.placeId}
                onClick={() => handleAddressModeChange("saved")}
                className={cn(
                  "flex items-center gap-4 w-full p-4 rounded-md border text-left transition-all",
                  "focus-visible:outline-none focus-visible:shadow-focus",
                  Boolean(profile) && !profile?.placeId
                    ? "opacity-50 cursor-not-allowed border-neutral-200 bg-neutral-50"
                    : addressMode === "saved"
                    ? "border-primary-500 bg-primary-50/50 shadow-sm"
                    : "border-neutral-200 bg-white hover:border-primary-300 hover:bg-primary-50/20"
                )}
              >
                <div className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-full",
                  addressMode === "saved" ? "bg-primary-100 text-primary-600" : "bg-neutral-100 text-neutral-500"
                )}>
                  <Icon icon={Home} size="sm" />
                </div>
                <div>
                  <p className={cn("text-body font-semibold", addressMode === "saved" ? "text-primary-900" : "text-neutral-900")}>
                    {t("savedAddress")}
                  </p>
                  <p className="text-label text-neutral-500">
                    {t("savedAddressSub")}
                  </p>
                </div>
              </button>

              {/* Option: Current Location */}
              <button
                type="button"
                onClick={() => handleAddressModeChange("current")}
                className={cn(
                  "flex items-center gap-4 w-full p-4 rounded-md border text-left transition-all",
                  "focus-visible:outline-none focus-visible:shadow-focus",
                  addressMode === "current"
                    ? "border-primary-500 bg-primary-50/50 shadow-sm"
                    : "border-neutral-200 bg-white hover:border-primary-300 hover:bg-primary-50/20"
                )}
              >
                <div className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-full",
                  addressMode === "current" ? "bg-primary-100 text-primary-600" : "bg-neutral-100 text-neutral-500"
                )}>
                  <Icon icon={Navigation} size="sm" />
                </div>
                <div>
                  <p className={cn("text-body font-semibold", addressMode === "current" ? "text-primary-900" : "text-neutral-900")}>
                    {t("currentLocation")}
                  </p>
                  <p className="text-label text-neutral-500">
                    {t("currentLocationSub")}
                  </p>
                </div>
              </button>

              {/* Option: Custom Address */}
              <button
                type="button"
                onClick={() => handleAddressModeChange("custom")}
                className={cn(
                  "flex items-center gap-4 w-full p-4 rounded-md border text-left transition-all",
                  "focus-visible:outline-none focus-visible:shadow-focus",
                  addressMode === "custom"
                    ? "border-primary-500 bg-primary-50/50 shadow-sm"
                    : "border-neutral-200 bg-white hover:border-primary-300 hover:bg-primary-50/20"
                )}
              >
                <div className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-full",
                  addressMode === "custom" ? "bg-primary-100 text-primary-600" : "bg-neutral-100 text-neutral-500"
                )}>
                  <Icon icon={Search} size="sm" />
                </div>
                <div>
                  <p className={cn("text-body font-semibold", addressMode === "custom" ? "text-primary-900" : "text-neutral-900")}>
                    {t("differentAddress")}
                  </p>
                  <p className="text-label text-neutral-500">
                    {t("differentAddressSub")}
                  </p>
                </div>
              </button>
            </div>

            {addressMode === "saved" && !profile && (
              <div className="mt-4 pt-4 border-t border-neutral-200">
                <p className="text-body-sm text-neutral-500">{t("loadingSavedAddress")}</p>
              </div>
            )}
            {addressMode === "saved" && profile && !profile.placeId && (
              <div className="mt-4 pt-4 border-t border-neutral-200">
                <p className="text-body-sm text-neutral-500">{t("noSavedAddress")}</p>
              </div>
            )}
            {addressMode === "current" && (
              <div className="mt-4 pt-4 border-t border-neutral-200">
                {currentLocationError && <ErrorBanner>{currentLocationError}</ErrorBanner>}
                {!currentLocationPlace && (
                  <div className="flex flex-col items-start gap-2">
                    <p className="text-body-sm text-neutral-500">{t("useGpsMsg")}</p>
                    {isLoadingCurrentLocation && (
                      <p className="text-body-sm text-neutral-500">{t("detectingLocation")}</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {addressMode === "custom" && (
              <div className="mt-4 pt-4 border-t border-neutral-200">
                <AddressAutocomplete
                  label={t("addressLabel")}
                  placeholder={t("addressPlaceholder")}
                  value={customAddressQuery}
                  onChange={handleCustomAddressQueryChange}
                  suggestions={customAddressSuggestions}
                  onSelectSuggestion={handleSelectCustomAddress}
                  isLoading={isLoadingAddressSuggestions}
                  error={addressSuggestionsError}
                />
              </div>
            )}

            {validationMessage && <ErrorBanner className="mt-4">{validationMessage}</ErrorBanner>}
          </Card>

          {(deepLinkedCollectorIds.length > 0 || (resolvedLocation && localCollectors.length > 0)) && (
            <Card className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all">
              <div className="p-4 bg-primary-50 rounded-md border border-primary-100">
                <h3 className="font-semibold text-primary-900 mb-1">{t("requestSpecificCollector")}</h3>
                <p className="text-body-sm text-primary-800 mb-4">{t("requestSpecificCollectorSub")}</p>

                {selectedCollectorDetails.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {selectedCollectorDetails.map((col) => (
                      <span
                        key={col.id}
                        className="inline-flex items-center gap-2 rounded-full bg-white border border-primary-200 pl-3 pr-2 py-1.5 text-body-sm text-neutral-800"
                      >
                        {col.fullName}
                        {col.averageRating !== null && ` - ⭐ ${col.averageRating.toFixed(1)}`}
                        <button
                          type="button"
                          onClick={() => removeCollector(col.id)}
                          aria-label={t("removeCollectorLabel", { name: col.fullName })}
                          className="flex h-4 w-4 items-center justify-center rounded-full text-primary-600 hover:bg-primary-50"
                        >
                          <Icon icon={X} size="sm" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {selectedCollectorIds.length < MAX_PREFERRED_COLLECTORS ? (
                  <div className="relative">
                    <Input
                      value={collectorSearchQuery}
                      onChange={(e) => setCollectorSearchQuery(e.target.value)}
                      onFocus={() => setIsCollectorSearchFocused(true)}
                      onBlur={() => window.setTimeout(() => setIsCollectorSearchFocused(false), 120)}
                      placeholder={t("searchCollectorsPlaceholder")}
                    />
                    {isCollectorSearchFocused && (
                      <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-0 shadow-md">
                        {collectorSearchResults.length > 0 ? (
                          <ul className="max-h-64 overflow-y-auto py-1">
                            {collectorSearchResults.map((col) => (
                              <li
                                key={col.id}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  selectCollector(col.id);
                                }}
                                className="cursor-pointer px-3 py-2 text-body-sm text-neutral-900 hover:bg-neutral-50"
                              >
                                {col.fullName}
                                {col.averageRating !== null && ` - ⭐ ${col.averageRating.toFixed(1)}`}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="px-3 py-2 text-body-sm text-neutral-500">{t("noCollectorsFound")}</p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-body-sm text-primary-800">{t("maxCollectorsReached")}</p>
                )}

                <p className="mt-3 text-caption text-primary-800">
                  {t("collectorsSelectedCount", { count: selectedCollectorIds.length, max: MAX_PREFERRED_COLLECTORS })}
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <SummaryPanel
        title={t("requestSummary")}
        className="p-4 md:p-5 bg-white rounded-md shadow-sm border border-neutral-200 transition-all"
        footer={
        <div className="flex flex-col gap-3">
          {submitError && <ErrorBanner>{submitError}</ErrorBanner>}
          <Button fullWidth disabled={!canSubmit} onClick={() => void handleSubmitPickupRequest()} className="h-12 transition-all text-body font-bold">
            {isSubmitting ? t("postingRequest") : t("postPickupRequest")}
          </Button>
        </div>
      }
      >
        <div>
          <p className="text-body-sm text-neutral-500">{t("categoriesEstimatedWeight")}</p>
          <div className="mt-2 flex flex-col gap-2">
            {categories.length > 0 ? (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  {categories.map((category) => (
                    <span key={category} className="px-3 py-1 bg-neutral-100 rounded text-body-sm font-medium text-neutral-700">
                      {category}
                    </span>
                  ))}
                </div>
                {estimatedTotalWeight !== "" && (
                  <p className="text-body-sm font-semibold text-neutral-900 mt-2">
                    {t("totalWeightSummary", { weight: estimatedTotalWeight })}
                  </p>
                )}
              </div>
            ) : (
              <span className="text-body-sm text-neutral-500">{t("notSelectedYet")}</span>
            )}
          </div>
        </div>
        <SummaryRow
          label={t("window")}
          value={date ? formatWindowSummary(date) : t("notSelectedYet")}
        />
        <SummaryRow label={t("addressLabel")} value={resolvedAddressLabel ?? t("notSelectedYet")} />
      </SummaryPanel>
      </div>
      )}
      </form>
    </div>
    </PageContainer>
  );
}
