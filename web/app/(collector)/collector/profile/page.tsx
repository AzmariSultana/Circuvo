"use client";

import * as React from "react";
import { AvatarUpload } from "@/components/AvatarUpload";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ChangePasswordSection } from "@/components/ChangePasswordSection";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { Divider } from "@/components/Divider";
import { EditableField } from "@/components/EditableField";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FieldDisplayRow } from "@/components/FieldDisplayRow";
import { Icon } from "@/components/Icon";
import { Input } from "@/components/Input";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PillRadioGroup } from "@/components/PillRadioGroup";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AddressAutocomplete, type AddressSuggestion } from "@/components/AddressAutocomplete";
import { Map } from "@/components/Map";
import { fetchAddressSuggestions, fetchPlaceDetails, fetchReverseGeocode, PlacesConfigError } from "@/lib/api/places";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import { User, ShieldCheck, Truck, MapPin, Bell, X, Check, Globe } from "lucide-react";
import {
  getMyProfile,
  updateMyProfile,
  updateCollectorProfile,
  uploadMyAvatar,
  resolveAvatarUrl,
  type CollectorProfileSummary,
  type UpdateProfileInput,
  type CityCorporation,
} from "@/lib/api/users";
import { VEHICLE_TYPE_LABELS, type VehicleType } from "@/lib/vehicleType";
import { VERIFICATION_STATUS_TONE, VERIFICATION_STATUS_LABEL } from "@/lib/verificationStatus";
import { ALL_SERVICE_AREAS } from "@/lib/areas";
import { useTranslations } from "next-intl";

function resolveProfileErrorMessage(
  err: unknown,
  fallback: string,
  t: ReturnType<typeof useTranslations>,
): string {
  if (err instanceof AuthApiError) {
    const knownCodes = ["VALIDATION_ERROR", "PHONE_IN_USE", "UNSUPPORTED_FILE_TYPE", "FILE_TOO_LARGE", "FILE_REQUIRED"];
    if (knownCodes.includes(err.code)) {
      return t(`errors.${err.code}` as "errors.VALIDATION_ERROR");
    }
    return fallback;
  }
  return fallback;
}

const vehicleTypeOptions = (Object.keys(VEHICLE_TYPE_LABELS) as VehicleType[]).map((value) => ({
  value,
  label: VEHICLE_TYPE_LABELS[value],
}));

const DEFAULT_VEHICLE_TYPE: VehicleType = "MOTORCYCLE_VAN";

interface ProfileExtras {
  avatarUrl: string | null;
  collectorProfile: CollectorProfileSummary | null;
  emailNotificationsEnabled: boolean;
  rewardsEmailNotificationsEnabled: boolean;
  cityCorporation: CityCorporation | null;
  pendingProfileUpdate: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    requestedChanges: Record<string, any>;
    createdAt: string;
  } | null;
}

const notificationPreferenceKeys = {
  email: "emailNotificationsEnabled",
  rewardsEmail: "rewardsEmailNotificationsEnabled",
} as const;

interface FieldSaveState {
  isSaving: boolean;
  error: string | null;
}

const idleSaveState: FieldSaveState = { isSaving: false, error: null };

interface CollectorDetailsDraft {
  vehicleType: VehicleType;
  vehicleNumber: string;
  licenseNumber: string;
  nidNumber: string;
  serviceArea: string;
  cityCorporation?: CityCorporation | null;
}

function draftFromProfile(profile: CollectorProfileSummary | null, cityCorporation: CityCorporation | null = null): CollectorDetailsDraft {
  return {
    vehicleType: profile?.vehicleType ?? DEFAULT_VEHICLE_TYPE,
    vehicleNumber: profile?.vehicleNumber ?? "",
    licenseNumber: profile?.licenseNumber ?? "",
    nidNumber: profile?.nidNumber ?? "",
    serviceArea: profile?.serviceArea ?? "",
    cityCorporation: cityCorporation ?? null,
  };
}

interface ServiceAreaLocation {
  placeId: string;
  lat: number;
  lng: number;
}

const DEFAULT_SERVICE_RADIUS_KM = 5;
const MIN_SERVICE_RADIUS_KM = 1;
const MAX_SERVICE_RADIUS_KM = 100;

function serviceAreaLocationFromProfile(profile: CollectorProfileSummary | null): ServiceAreaLocation | null {
  if (
    !profile?.serviceAreaPlaceId ||
    profile.serviceAreaLatitude === null ||
    profile.serviceAreaLongitude === null
  ) {
    return null;
  }
  return {
    placeId: profile.serviceAreaPlaceId,
    lat: profile.serviceAreaLatitude,
    lng: profile.serviceAreaLongitude,
  };
}

export default function CollectorProfileView() {
  const t = useTranslations("collectorProfile");
  const { user, isLoading, refetchUser } = useRequireRole(["COLLECTOR"]);

  const [fullName, setFullName] = React.useState(user?.fullName ?? "");
  const [email, setEmail] = React.useState(user?.email ?? "");
  const [phone, setPhone] = React.useState(user?.phone ?? "");

  React.useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setPhone(user.phone ?? "");
    }
  }, [user]);

  const [extras, setExtras] = React.useState<ProfileExtras | null>(null);
  const [extrasError, setExtrasError] = React.useState<string | null>(null);

  const [details, setDetails] = React.useState<CollectorDetailsDraft>(draftFromProfile(null));
  const [serviceAreaLocation, setServiceAreaLocation] = React.useState<ServiceAreaLocation | null>(null);
  const [serviceAreaRadiusKm, setServiceAreaRadiusKm] = React.useState<number>(DEFAULT_SERVICE_RADIUS_KM);
  const [isLocatingServiceArea, setIsLocatingServiceArea] = React.useState(false);
  const [serviceAreaLocateError, setServiceAreaLocateError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    setExtrasError(null);
    getMyProfile()
      .then(({ user: profile }) => {
        if (cancelled) return;
        setExtras({
          avatarUrl: resolveAvatarUrl(profile.avatarUrl),
          collectorProfile: profile.collectorProfile,
          emailNotificationsEnabled: profile.emailNotificationsEnabled,
          rewardsEmailNotificationsEnabled: profile.rewardsEmailNotificationsEnabled,
          cityCorporation: profile.cityCorporation ?? null,
          pendingProfileUpdate: profile.pendingProfileUpdate,
        });
        setDetails(draftFromProfile(profile.collectorProfile, profile.cityCorporation ?? null));
        const savedLocation = serviceAreaLocationFromProfile(profile.collectorProfile);
        setServiceAreaLocation(savedLocation);
        setServiceAreaRadiusKm(profile.collectorProfile?.serviceAreaRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setExtrasError(
          resolveProfileErrorMessage(err, t("errors.loadProfileFailed"), t),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const [fullNameSave, setFullNameSave] = React.useState<FieldSaveState>(idleSaveState);
  const [emailSave, setEmailSave] = React.useState<FieldSaveState>(idleSaveState);
  const [phoneSave, setPhoneSave] = React.useState<FieldSaveState>(idleSaveState);
  const [notificationError, setNotificationError] = React.useState<string | null>(null);
  const [avatarUploadState, setAvatarUploadState] = React.useState<{
    isUploading: boolean;
    error: string | null;
  }>({ isUploading: false, error: null });

  const [addressSuggestions, setAddressSuggestions] = React.useState<AddressSuggestion[]>([]);
  const [isLoadingAddressSuggestions, setIsLoadingAddressSuggestions] = React.useState(false);
  const [addressSuggestionsError, setAddressSuggestionsError] = React.useState<string | null>(null);
  const addressSessionTokenRef = React.useRef<string | null>(null);
  const addressDebounceTimerRef = React.useRef<number | null>(null);
  const addressRequestSeqRef = React.useRef(0);

  React.useEffect(() => {
    return () => {
      if (addressDebounceTimerRef.current !== null) {
        window.clearTimeout(addressDebounceTimerRef.current);
      }
    };
  }, []);

  function ensureAddressSessionToken(): string {
    if (!addressSessionTokenRef.current) {
      addressSessionTokenRef.current = crypto.randomUUID();
    }
    return addressSessionTokenRef.current;
  }

  function rotateAddressSessionToken() {
    addressSessionTokenRef.current = crypto.randomUUID();
  }

  function clearPendingAddressDebounce() {
    if (addressDebounceTimerRef.current !== null) {
      window.clearTimeout(addressDebounceTimerRef.current);
      addressDebounceTimerRef.current = null;
    }
  }

  async function runAddressSuggestionsFetch(query: string) {
    const seq = ++addressRequestSeqRef.current;
    setIsLoadingAddressSuggestions(true);
    setAddressSuggestionsError(null);
    try {
      const token = ensureAddressSessionToken();
      const results = await fetchAddressSuggestions(query, token);
      if (seq !== addressRequestSeqRef.current) return;
      setAddressSuggestions(results);
      setIsLoadingAddressSuggestions(false);
    } catch (err) {
      if (seq !== addressRequestSeqRef.current) return;
      setAddressSuggestions([]);
      setIsLoadingAddressSuggestions(false);
      setAddressSuggestionsError(
        err instanceof PlacesConfigError
          ? t("errors.addressSearchUnavailable")
          : t("errors.addressSuggestionsFailed"),
      );
    }
  }

  function handleAddressQueryChange(nextQuery: string) {
    setDetails((prev) => ({ ...prev, serviceArea: nextQuery }));
    clearPendingAddressDebounce();

    const trimmed = nextQuery.trim();
    if (trimmed.length < 3) {
      addressRequestSeqRef.current += 1;
      setAddressSuggestions([]);
      setIsLoadingAddressSuggestions(false);
      setAddressSuggestionsError(null);
      return;
    }

    addressDebounceTimerRef.current = window.setTimeout(() => {
      void runAddressSuggestionsFetch(trimmed);
    }, 400);
  }

  async function handleSelectAddressSuggestion(suggestion: AddressSuggestion) {
    clearPendingAddressDebounce();
    addressRequestSeqRef.current += 1;
    rotateAddressSessionToken();
    setDetails((prev) => ({ ...prev, serviceArea: suggestion.description }));
    setAddressSuggestions([]);
    setIsLoadingAddressSuggestions(false);
    setAddressSuggestionsError(null);
    setServiceAreaLocateError(null);

    try {
      const details = await fetchPlaceDetails(suggestion.placeId);
      if (details.latitude && details.longitude) {
        setServiceAreaLocation({
          placeId: details.placeId,
          lat: details.latitude,
          lng: details.longitude,
        });
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function handleServiceAreaMapClick(position: { lat: number; lng: number }) {
    // Optimistically move the marker, then resolve a real address for it —
    // this is what makes the map draggable/clickable rather than fixed to
    // whatever the last text search returned.
    setServiceAreaLocation((prev) => (prev ? { ...prev, lat: position.lat, lng: position.lng } : prev));
    setIsLocatingServiceArea(true);
    setServiceAreaLocateError(null);
    try {
      const resolved = await fetchReverseGeocode(position.lat, position.lng);
      setServiceAreaLocation({
        placeId: resolved.placeId,
        lat: resolved.latitude,
        lng: resolved.longitude,
      });
      setDetails((prev) => ({ ...prev, serviceArea: resolved.formattedAddress }));
      setIsLocatingServiceArea(false);
    } catch (err) {
      console.error(err);
      setIsLocatingServiceArea(false);
      setServiceAreaLocateError(t("errors.mapLookupFailed"));
    }
  }

  const [detailsSave, setDetailsSave] = React.useState<FieldSaveState>(idleSaveState);
  const savedDetails = draftFromProfile(extras?.collectorProfile ?? null, extras?.cityCorporation ?? null);
  const savedServiceAreaLocation = serviceAreaLocationFromProfile(extras?.collectorProfile ?? null);
  const savedServiceAreaRadiusKm = extras?.collectorProfile?.serviceAreaRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM;
  const detailsChanged =
    details.cityCorporation !== savedDetails.cityCorporation ||
    details.vehicleType !== savedDetails.vehicleType ||
    details.vehicleNumber !== savedDetails.vehicleNumber ||
    details.licenseNumber !== savedDetails.licenseNumber ||
    details.nidNumber !== savedDetails.nidNumber ||
    details.serviceArea !== savedDetails.serviceArea ||
    serviceAreaLocation?.placeId !== savedServiceAreaLocation?.placeId ||
    (serviceAreaLocation !== null && serviceAreaRadiusKm !== savedServiceAreaRadiusKm);

  const BD_VEHICLE_NUMBER_REGEX = /^[a-zA-Z\s]+[-\s]*\d{2}[-\s]*\d{4}$/;
  const BD_LICENSE_NUMBER_REGEX = /^[a-zA-Z]{2}[a-zA-Z0-9\s/-]{8,18}$/;

  const hasRequiredDetails =
    details.cityCorporation != null &&
    BD_VEHICLE_NUMBER_REGEX.test(details.vehicleNumber.trim()) &&
    BD_LICENSE_NUMBER_REGEX.test(details.licenseNumber.trim()) &&
    details.nidNumber.trim().length >= 10 &&
    details.serviceArea.trim().length > 0;

  async function handleToggleNotification(kind: keyof typeof notificationPreferenceKeys, checked: boolean) {
    if (!extras) return;
    const previous = extras;
    const key = notificationPreferenceKeys[kind];
    setNotificationError(null);
    setExtras({ ...extras, [key]: checked });
    try {
      await updateMyProfile({ [key]: checked } as UpdateProfileInput);
    } catch (err) {
      setExtras(previous);
      setNotificationError(resolveProfileErrorMessage(err, t("errors.notificationSaveFailed"), t));
    }
  }

  async function handleSaveFullName(newValue: string) {
    setFullNameSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ fullName: newValue });
      setFullName(updated.fullName);
      setFullNameSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setFullNameSave({
        isSaving: false,
        error: resolveProfileErrorMessage(err, t("errors.saveNameFailed"), t),
      });
    }
  }

  async function handleSaveEmail(newValue: string) {
    setEmailSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ email: newValue });
      setEmail(updated.email);
      setEmailSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setEmailSave({
        isSaving: false,
        error: resolveProfileErrorMessage(err, t("errors.saveEmailFailed"), t),
      });
    }
  }

  async function handleSavePhone(newValue: string) {
    setPhoneSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ phone: newValue });
      setPhone(updated.phone ?? "");
      setPhoneSave({ isSaving: false, error: null });
    } catch (err) {
      setPhoneSave({
        isSaving: false,
        error: resolveProfileErrorMessage(err, t("errors.savePhoneFailed"), t),
      });
    }
  }

  async function handleAvatarFileSelected(file: File) {
    setAvatarUploadState({ isUploading: true, error: null });
    try {
      const { user: updated } = await uploadMyAvatar(file);
      setExtras((prev) => (prev ? { ...prev, avatarUrl: resolveAvatarUrl(updated.avatarUrl) } : prev));
      setAvatarUploadState({ isUploading: false, error: null });
    } catch (err) {
      setAvatarUploadState({
        isUploading: false,
        error: resolveProfileErrorMessage(err, t("errors.uploadPhotoFailed"), t),
      });
    }
  }

  async function handleSaveDetails() {
    setDetailsSave({ isSaving: true, error: null });
    try {
      await updateCollectorProfile({
        vehicleType: details.vehicleType,
        vehicleNumber: details.vehicleNumber,
        licenseNumber: details.licenseNumber,
        nidNumber: details.nidNumber,
        serviceArea: details.serviceArea,
        ...(details.cityCorporation ? { cityCorporation: details.cityCorporation } : {}),
        ...(serviceAreaLocation
          ? {
            serviceAreaPlaceId: serviceAreaLocation.placeId,
            serviceAreaLatitude: serviceAreaLocation.lat,
            serviceAreaLongitude: serviceAreaLocation.lng,
            serviceAreaRadiusKm,
          }
          : {}),
      });
      // Instead of updating the local form state with the "updated" profile, we refetch to get the pending request
      await refetchUser();
      setDetailsSave({ isSaving: false, error: null });
    } catch (err) {
      setDetailsSave({
        isSaving: false,
        error: resolveProfileErrorMessage(err, t("errors.saveDetailsFailed"), t),
      });
    }
  }

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loadingProfile")}</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  const isProfileFormDisabled = !extras || detailsSave.isSaving || !!extras?.pendingProfileUpdate;

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
        </div>
        <div className="flex items-center p-1 bg-white border border-[#E2E8F0] rounded-md shadow-sm self-start sm:self-auto shrink-0">
          <LanguageSwitcher className="text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 transition-colors" />
        </div>
      </div>


      <div className="flex flex-col gap-4 mt-2">

        {/* PERSONAL INFO CARD */}
        <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center gap-3 bg-[#F1F5F9]">
            <div className="h-9 w-9 flex items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
              <User className="h-4 w-4" />
            </div>
            <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("personalInfo")}</h2>
          </div>

          <div className="p-4 md:p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 flex flex-col items-center text-center">
              <AvatarUpload
                name={user.fullName}
                currentSrc={extras?.avatarUrl ?? null}
                accent="collector"
                isUploading={avatarUploadState.isUploading}
                error={avatarUploadState.error}
                onFileSelected={handleAvatarFileSelected}
                className="items-center text-center"
              />
              <span className="mt-3 text-[10px] font-bold uppercase tracking-wide text-neutral-700 bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded">{t("collectorBadge")}</span>
            </div>

            <div className="md:col-span-8 flex flex-col gap-5">
              <EditableField
                label={t("fullName")}
                value={fullName}
                onSave={handleSaveFullName}
                isSaving={fullNameSave.isSaving}
                errorText={fullNameSave.error}
              />
              <EditableField
                label={t("phone")}
                value={phone}
                type="tel"
                placeholder={t("notSet")}
                onSave={handleSavePhone}
                isSaving={phoneSave.isSaving}
                errorText={phoneSave.error}
              />
              <EditableField
                label={t("email")}
                value={email}
                type="email"
                placeholder={t("notSet")}
                onSave={handleSaveEmail}
                isSaving={emailSave.isSaving}
                errorText={emailSave.error}
              />
            </div>
          </div>
        </Card>

        {extrasError && <ErrorBanner className="w-full">{extrasError}</ErrorBanner>}
        {detailsSave.error && <ErrorBanner className="w-full">{detailsSave.error}</ErrorBanner>}

        {/* COLLECTOR DETAILS CARD */}
        <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">

          <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F1F5F9]">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 flex items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("collectorProfileTitle")}</h2>
            </div>

            {extras?.collectorProfile ? (
              <StatusPill tone={VERIFICATION_STATUS_TONE[extras.collectorProfile.verificationStatus]} className="rounded text-[10px] px-2 py-0.5">
                {VERIFICATION_STATUS_LABEL[extras.collectorProfile.verificationStatus]}
              </StatusPill>
            ) : (
              <span className="text-[11px] font-medium text-[#64748B]">
                {extras ? t("notSetUpYet") : t("loadingEllipsis")}
              </span>
            )}
          </div>

          <div className="p-4 md:p-5 border-b border-[#E2E8F0]">
            {extras?.pendingProfileUpdate ? (
              <div className="mb-4 p-4 bg-role-collector-50 border border-role-collector-500/20 rounded-md">
                <h4 className="text-[12px] font-bold text-role-collector-900 mb-1">Pending Admin Approval</h4>
                <p className="text-[11px] font-medium text-role-collector-700">
                  Your profile update request was submitted on {new Date(extras.pendingProfileUpdate.createdAt).toLocaleDateString()} and is waiting for admin approval. You cannot make further changes until it is reviewed. The form below shows your currently approved profile.
                </p>
              </div>
            ) : extras && !extras.collectorProfile ? (
              <p className="text-[12px] font-medium text-[#475569] mb-4 bg-[#F8FAFC] p-4 rounded-md border border-[#E2E8F0]">
                {t("setupIntro")}
              </p>
            ) : (
              <div className="mb-4">
                <p className="text-[11px] font-medium text-warning-700 bg-warning-50 p-4 rounded-md border border-warning-200">
                  {t.rich("reverifyNote", { strong: (chunks) => <strong className="font-bold">{chunks}</strong> })}
                </p>
                {extras?.collectorProfile?.verificationStatus === "REJECTED" && extras.collectorProfile.verificationRejectionReason && (
                  <div className="mt-3 p-4 bg-error-50 border border-error-200 rounded-md">
                    <h4 className="text-[12px] font-bold text-error-800 mb-1">{t("verificationRejectedTitle")}</h4>
                    <p className="text-[11px] font-medium text-error-700">{extras.collectorProfile.verificationRejectionReason}</p>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">

              {/* VEHICLE & ID */}
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-2 mb-2 text-neutral-800">
                  <Truck className="h-4 w-4" />
                  <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("vehicleAndId")}</h3>
                </div>
                <Input
                  label={t("nidNumber")}
                  value={details.nidNumber}
                  placeholder={t("nidNumberPlaceholder")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, nidNumber: event.target.value }))}
                />
                <Select
                  label={t("vehicleType")}
                  value={details.vehicleType}
                  disabled={isProfileFormDisabled}
                  onChange={(event) =>
                    setDetails((prev) => ({ ...prev, vehicleType: event.target.value as VehicleType }))
                  }
                  options={vehicleTypeOptions}
                />
                <Input
                  label={t("vehicleNumber")}
                  value={details.vehicleNumber}
                  placeholder={t("vehicleNumberPlaceholder")}
                  helperText={t("vehicleNumberHelper")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, vehicleNumber: event.target.value }))}
                />
                <Input
                  label={t("licenseNumber")}
                  value={details.licenseNumber}
                  placeholder={t("licenseNumberPlaceholder")}
                  helperText={t("licenseNumberHelper")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, licenseNumber: event.target.value }))}
                />
              </div>

              {/* ADDRESS & MAP */}
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-2 mb-2 text-neutral-800">
                  <MapPin className="h-4 w-4" />
                  <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("serviceArea")}</h3>
                </div>
                <Select
                  label="City Corporation"
                  value={details.cityCorporation ?? ""}
                  disabled={isProfileFormDisabled}
                  onChange={(event) =>
                    setDetails((prev) => ({ ...prev, cityCorporation: (event.target.value as CityCorporation) || null }))
                  }
                  options={[
                    { value: "", label: "Not Set" },
                    { value: "DNCC", label: "Dhaka North City Corporation (DNCC)" },
                    { value: "DSCC", label: "Dhaka South City Corporation (DSCC)" },
                  ]}
                />

                <div className="pt-2">
                  <AddressAutocomplete
                    label={t("serviceAreaBaseLocation")}
                    value={details.serviceArea}
                    disabled={isProfileFormDisabled}
                    onChange={handleAddressQueryChange}
                    suggestions={addressSuggestions}
                    onSelectSuggestion={(suggestion) => void handleSelectAddressSuggestion(suggestion)}
                    isLoading={isLoadingAddressSuggestions}
                    error={addressSuggestionsError}
                  />

                  {serviceAreaLocation && (
                    <div className="mt-3 space-y-3">
                      <div className="relative h-48 w-full overflow-hidden rounded-md border border-[#E2E8F0] shadow-inner">
                        <Map
                          center={{ lat: serviceAreaLocation.lat, lng: serviceAreaLocation.lng }}
                          zoom={12}
                          marker={{ lat: serviceAreaLocation.lat, lng: serviceAreaLocation.lng }}
                          circleRadiusMeters={serviceAreaRadiusKm * 1000}
                          onMapClick={handleServiceAreaMapClick}
                        />
                        {isLocatingServiceArea && (
                          <div className="absolute right-3 top-3 rounded-md bg-neutral-0/90 px-3 py-1.5 text-[11px] font-bold text-neutral-700 shadow-sm">
                            {t("locating")}
                          </div>
                        )}
                      </div>
                      {serviceAreaLocateError && (
                        <p className="text-[11px] font-medium text-error-700">{serviceAreaLocateError}</p>
                      )}

                      <div className="flex items-center gap-3 bg-[#F8FAFC] p-3 rounded-md border border-[#E2E8F0]">
                        <label htmlFor="service-area-radius" className="text-[11px] font-bold text-neutral-800 whitespace-nowrap">
                          {t("radius")}
                        </label>
                        <input
                          id="service-area-radius"
                          type="range"
                          min={MIN_SERVICE_RADIUS_KM}
                          max={MAX_SERVICE_RADIUS_KM}
                          step={1}
                          value={serviceAreaRadiusKm}
                          disabled={isProfileFormDisabled}
                          onChange={(event) => setServiceAreaRadiusKm(Number(event.target.value))}
                          className="flex-1 accent-role-collector-500"
                        />
                        <span className="w-16 text-right text-[11px] font-bold text-neutral-900">
                          {t("radiusValue", { value: serviceAreaRadiusKm })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* SAVE ACTION BAR */}
          <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end items-center">
            <Button
              size="md"
              className="bg-role-collector-500 hover:bg-role-collector-700 text-white border-0"
              disabled={
                isProfileFormDisabled ||
                (!detailsChanged && extras?.collectorProfile?.verificationStatus !== "REJECTED")
              }
              onClick={() => void handleSaveDetails()}
            >
              {detailsSave.isSaving ? t("saving") : t("saveCollectorDetails")}
            </Button>
          </div>
        </Card>

        {/* PREFS & SECURITY GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">

          {/* LEFT COLUMN: PREFS & DETAILS */}
          <div className="flex flex-col gap-4">
            {/* NOTIFICATION PREFS CARD */}
            <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center gap-3 bg-[#F1F5F9]">
                <div className="h-9 w-9 flex items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
                  <Bell className="h-4 w-4" />
                </div>
                <h2 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("notifications")}</h2>
              </div>

              <div className="p-4">
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 text-[12px] font-medium text-neutral-900 cursor-pointer p-2 rounded-md hover:bg-[#F8FAFC] transition-colors border border-transparent hover:border-[#E2E8F0]">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-role-collector-500 rounded shrink-0"
                      checked={extras?.emailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("email", event.target.checked)}
                    />
                    {t("emailJobOffers")}
                  </label>
                  <label className="flex items-center gap-3 text-[12px] font-medium text-neutral-900 cursor-pointer p-2 rounded-md hover:bg-[#F8FAFC] transition-colors border border-transparent hover:border-[#E2E8F0]">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-role-collector-500 rounded shrink-0"
                      checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("rewardsEmail", event.target.checked)}
                    />
                    {t("emailRatings")}
                  </label>
                </div>
                {!extras && (
                  <p className="text-[10px] font-medium text-neutral-500 mt-3">{t("loadingPreferences")}</p>
                )}
                {notificationError && <ErrorBanner className="mt-4">{notificationError}</ErrorBanner>}
              </div>
            </Card>
            <DeleteAccountSection hasPassword={user.hasPassword} hideDetails={true} />
          </div>

          <div className="flex flex-col gap-4">
            <ChangePasswordSection hasPassword={user.hasPassword} />
          </div>
        </div>

      </div>
    </PageContainer>
  );
}
