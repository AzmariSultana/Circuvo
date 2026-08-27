"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Truck, Package, Clock, MapPin, Home, Navigation, Search, Camera } from "lucide-react";
import { AddressAutocomplete, type AddressSuggestion } from "@/components/AddressAutocomplete";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { WastePhotoUpload } from "@/components/WastePhotoUpload";
import { getWasteScanById, type WasteAnalysisReport } from "@/lib/api/wasteAnalysis";

import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PillRadioGroup } from "@/components/PillRadioGroup";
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
import {
  createPickupRequest,
  type LoadSize,
} from "@/lib/api/pickups";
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
  const preferredCollectorId = searchParams.get("preferredCollectorId");
  const preferredCollectorName = searchParams.get("collectorName");
  const analysisId = searchParams.get("analysisId");

  const [validationMessage, setValidationMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isExclusiveToPreferred, setIsExclusiveToPreferred] = React.useState(true);

  const [analysisReport, setAnalysisReport] = React.useState<WasteAnalysisReport | null>(null);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = React.useState(!!analysisId);

  const [categories, setCategories] = React.useState<WasteCategory[]>([]);
  const [estimatedTotalWeight, setEstimatedTotalWeight] = React.useState<number | "">("");
  const [categoryQuantities, setCategoryQuantities] = React.useState<Record<string, { value: string; unit: string }>>({});
  const [date, setDate] = React.useState("");
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [wasteDescription, setWasteDescription] = React.useState("");


  const [localCollectors, setLocalCollectors] = React.useState<CollectorDirectoryEntry[]>([]);
  const [selectedCollectorId, setSelectedCollectorId] = React.useState<string>(preferredCollectorId || "");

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
    if (analysisId) {
      getWasteScanById(analysisId)
        .then(({ scan }) => {
          if (cancelled) return;
          setAnalysisReport(scan);
          if (scan.suggestedCategory) {
            setCategories([scan.suggestedCategory]);
            setCategoryQuantities({
              [scan.suggestedCategory]: { value: "1", unit: "kg" }
            });
          }
          if (scan.description) {
            setWasteDescription(scan.description);
          }
          if (scan.photoUrls && scan.photoUrls.length > 0) {
            setPhotoUrls(scan.photoUrls);
          }
        })
        .catch((err) => {
          console.error("Failed to load waste analysis report", err);
          // Non-fatal, just log and continue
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
  }, [analysisId]);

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

  const allCategoriesHaveQuantity = categories.every(cat => parseFloat(categoryQuantities[cat]?.value || "0") > 0);

  const canSubmit =
    !isSubmitting &&
    categories.length > 0 &&
    allCategoriesHaveQuantity &&
    date !== "" &&
    !isSlotInPast &&
    resolvedPlaceId !== null;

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
        ...(selectedCollectorId ? {
          preferredCollectorId: selectedCollectorId,
          isExclusiveToPreferred
        } : {}),
        wasteAnalysisId: analysisId ?? undefined,
        photoUrls: photoUrls.length > 0 ? photoUrls : undefined,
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
    <PageContainer className="py-8 lg:py-10 max-w-4xl">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {profileError && <ErrorBanner>{profileError}</ErrorBanner>}

      <form onSubmit={(e) => { e.preventDefault(); void handleSubmitPickupRequest(); }} className="flex flex-col gap-6">

      {isLoadingAnalysis && (
        <div className="flex justify-center py-8">
          <p className="text-body-sm text-neutral-500">{t("loadingAnalysis")}</p>
        </div>
      )}

      {!isLoadingAnalysis && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr] animate-slide-up">
        <div className="flex flex-col gap-6">
          
          {/* Section 1: Categories */}
          <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all">
            <div className="flex items-center gap-5 mb-8">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 shadow-inner">
                <Icon icon={Package} size="lg" />
              </div>
              <div>
                <h2 className="font-heading text-h3 text-neutral-900">{t("whatAreYouSelling")}</h2>
                <p className="mt-1 text-body-sm text-neutral-500">{t("whatAreYouSellingSub")}</p>
              </div>
            </div>
            <WasteCategorySelector
              value={categories}
              onChange={handleCategoriesChange}
              aria-label={t("whatAreYouSelling")}
              className="mt-5"
            />
          </Card>

          {/* Section 2: Quantity & Time */}
          <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all">
            <div className="flex items-center gap-5 mb-8">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 shadow-inner">
                <Icon icon={Clock} size="lg" />
              </div>
              <div>
                <h2 className="font-heading text-h3 text-neutral-900">{t("quantitiesAndTime")}</h2>
                <p className="mt-1 text-body-sm text-neutral-500">{t("quantitiesAndTimeSub")}</p>
              </div>
            </div>
            <div className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-end mb-2">
                  <p className="text-body font-semibold text-neutral-900">{t("estimatedWeight")}</p>
                  {computedTotalWeight > 0 && (
                    <span className="text-body-sm font-semibold text-primary-600 bg-primary-50 px-3 py-1 rounded-full">
                      {t("totalWeight", { weight: computedTotalWeight })}
                    </span>
                  )}
                </div>

                {categories.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center">
                    <p className="text-body-sm text-neutral-500">{t("selectMaterialsMsg")}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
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

              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-neutral-50/50 border border-neutral-100 rounded-xl p-5">
                  <DatePicker
                    label={t("pickupDate")}
                    min={earliestAvailableDateIso()}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </div>
              </div>
            </div>
          </Card>


        </div>

        <div className="flex flex-col gap-6 sticky top-24 h-fit">
          {/* Section 3: Address */}
          <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all">
            <div className="flex items-center gap-4 mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 shadow-inner">
                <Icon icon={MapPin} size="md" />
              </div>
              <div>
                <h2 className="font-heading text-h3 text-neutral-900 leading-tight">{t("pickupAddress")}</h2>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {/* Option: Saved Address */}
              <button
                type="button"
                disabled={Boolean(profile) && !profile?.placeId}
                onClick={() => handleAddressModeChange("saved")}
                className={cn(
                  "flex items-center gap-4 w-full p-4 rounded-xl border text-left transition-all",
                  "focus-visible:outline-none focus-visible:shadow-focus",
                  Boolean(profile) && !profile?.placeId
                    ? "opacity-50 cursor-not-allowed border-neutral-100 bg-neutral-50"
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
                  "flex items-center gap-4 w-full p-4 rounded-xl border text-left transition-all",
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
                  "flex items-center gap-4 w-full p-4 rounded-xl border text-left transition-all",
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

            <div className="mt-6 pt-6 border-t border-neutral-100">
              {addressMode === "saved" ? (
                !profile ? (
                  <p className="text-body-sm text-neutral-500">{t("loadingSavedAddress")}</p>
                ) : profile.placeId ? (
                  <p className="text-body-sm text-neutral-900">{profile.formattedAddress}</p>
                ) : (
                  <p className="text-body-sm text-neutral-500">
                    {t("noSavedAddress")}
                  </p>
                )
              ) : addressMode === "current" ? (
                <div className="flex flex-col gap-3">
                  {currentLocationError && <ErrorBanner>{currentLocationError}</ErrorBanner>}
                  {!currentLocationPlace ? (
                    <div className="flex flex-col items-start gap-2">
                      <p className="text-body-sm text-neutral-500">{t("useGpsMsg")}</p>
                      {isLoadingCurrentLocation && (
                        <p className="text-body-sm text-neutral-500">{t("detectingLocation")}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-2">
                      <p className="text-body-sm text-neutral-900">{currentLocationPlace.formattedAddress}</p>
                    </div>
                  )}
                </div>
              ) : (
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
              )}
            </div>
            
            <div className="mt-6 pt-6 border-t border-neutral-100 flex flex-col gap-4">
              {preferredCollectorId ? (
                <div className="p-4 bg-primary-50 rounded-xl border border-primary-100">
                  <h3 className="font-semibold text-primary-900 mb-1">
                    {t("requestingFrom", { name: preferredCollectorName ?? "this collector" })}
                  </h3>
                  <p className="text-body-sm text-primary-800 mb-4">
                    {t("requestingFromSub")}
                  </p>
                  <PillRadioGroup
                    aria-label="Request scope"
                    options={[
                      { id: "exclusive", label: t("onlyCollector", { name: preferredCollectorName ?? "this collector" }) },
                      { id: "broadcast", label: t("broadcastEveryone") },
                    ]}
                    value={isExclusiveToPreferred ? "exclusive" : "broadcast"}
                    onChange={(id) => setIsExclusiveToPreferred(id === "exclusive")}
                  />
                </div>
              ) : (
                resolvedLocation && localCollectors.length > 0 && (
                  <div className="p-4 bg-primary-50 rounded-xl border border-primary-100">
                    <h3 className="font-semibold text-primary-900 mb-2">{t("requestSpecificCollector")}</h3>
                    <p className="text-body-sm text-primary-800 mb-4">
                      {t("requestSpecificCollectorSub")}
                    </p>
                    <Select
                      label={t("preferredCollectorLabel")}
                      value={selectedCollectorId}
                      onChange={(e) => setSelectedCollectorId(e.target.value)}
                      options={[
                        { value: "", label: t("broadcastEveryoneDefault") },
                        ...localCollectors.map(col => ({
                          value: col.id,
                          label: `${col.fullName} - ⭐ ${col.averageRating ? col.averageRating.toFixed(1) : "New"}`
                        }))
                      ]}
                    />
                    {selectedCollectorId && (
                      <label className="flex items-center gap-2 mt-4 text-body-sm text-neutral-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isExclusiveToPreferred}
                          onChange={(e) => setIsExclusiveToPreferred(e.target.checked)}
                          className="rounded text-primary-600 focus:ring-primary-500 w-4 h-4"
                        />
                        {t("sendOnlyToSelected")}
                      </label>
                    )}
                  </div>
                )
              )}
            </div>

            {validationMessage && <ErrorBanner className="mt-4">{validationMessage}</ErrorBanner>}
          </Card>

          <SummaryPanel
            title={t("requestSummary")}
            className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all"
            footer={
            <div className="flex flex-col gap-3">
              {submitError && <ErrorBanner>{submitError}</ErrorBanner>}
              <Button fullWidth disabled={!canSubmit} onClick={() => void handleSubmitPickupRequest()} className="rounded-full h-12 shadow-md hover:shadow-lg transition-all text-body font-bold">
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
                      <span key={category} className="px-3 py-1 bg-neutral-100 rounded-full text-body-sm font-medium text-neutral-700">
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
      </div>
      )}
      </form>
    </PageContainer>
  );
}
