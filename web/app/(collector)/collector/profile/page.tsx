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
  presentAddress: string;
  permanentAddress: string;
  serviceArea: string;
  cityCorporation?: CityCorporation | null;
}

function draftFromProfile(profile: CollectorProfileSummary | null, cityCorporation: CityCorporation | null = null): CollectorDetailsDraft {
  return {
    vehicleType: profile?.vehicleType ?? DEFAULT_VEHICLE_TYPE,
    vehicleNumber: profile?.vehicleNumber ?? "",
    licenseNumber: profile?.licenseNumber ?? "",
    nidNumber: profile?.nidNumber ?? "",
    presentAddress: profile?.presentAddress ?? "",
    permanentAddress: profile?.permanentAddress ?? "",
    serviceArea: profile?.serviceArea ?? "",
    cityCorporation: cityCorporation ?? null,
  };
}

interface ServiceAreaLocation {
  placeId: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

const DEFAULT_SERVICE_RADIUS_KM = 5;
const MIN_SERVICE_RADIUS_KM = 1;
const MAX_SERVICE_RADIUS_KM = 100;

function serviceAreaLocationFromProfile(profile: CollectorProfileSummary | null): ServiceAreaLocation | null {
  if (
    !profile?.serviceAreaPlaceId ||
    !profile.serviceAreaFormattedAddress ||
    profile.serviceAreaLatitude === null ||
    profile.serviceAreaLongitude === null
  ) {
    return null;
  }
  return {
    placeId: profile.serviceAreaPlaceId,
    formattedAddress: profile.serviceAreaFormattedAddress,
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
          formattedAddress: details.formattedAddress,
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
        formattedAddress: resolved.formattedAddress,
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
    details.presentAddress !== savedDetails.presentAddress ||
    details.permanentAddress !== savedDetails.permanentAddress ||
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
    details.presentAddress.trim().length >= 5 &&
    details.permanentAddress.trim().length >= 5 &&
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
        presentAddress: details.presentAddress,
        permanentAddress: details.permanentAddress,
        serviceArea: details.serviceArea,
        ...(details.cityCorporation ? { cityCorporation: details.cityCorporation } : {}),
        ...(serviceAreaLocation
          ? {
              serviceAreaPlaceId: serviceAreaLocation.placeId,
              serviceAreaFormattedAddress: serviceAreaLocation.formattedAddress,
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
    <PageContainer className="py-8 lg:py-10 max-w-4xl mx-auto">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader 
          title={t("title")} 
          subtitle={t("subtitle")} 
          className="mb-0"
        />
        <div className="flex items-center p-1 bg-white border border-neutral-200 rounded-full shadow-sm self-start sm:self-auto">
          <LanguageSwitcher className="text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 transition-colors" />
        </div>
      </div>


      <div className="flex flex-col gap-8 mt-8">
        
        {/* PERSONAL INFO CARD */}
        <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all hover:shadow-md overflow-hidden">
          <div className="p-6 md:p-8 border-b border-neutral-100 flex items-center gap-3 bg-neutral-50/50">
            <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
              <User className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-neutral-900">{t("personalInfo")}</h3>
          </div>

          <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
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
              <span className="mt-3 text-label text-neutral-800 bg-neutral-100 px-3 py-1 rounded-full">{t("collectorBadge")}</span>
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
        <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all overflow-hidden hover:shadow-md">
          
          <div className="p-6 md:p-8 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-neutral-50/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900">{t("collectorProfileTitle")}</h3>
            </div>

            {extras?.collectorProfile ? (
              <StatusPill tone={VERIFICATION_STATUS_TONE[extras.collectorProfile.verificationStatus]}>
                {VERIFICATION_STATUS_LABEL[extras.collectorProfile.verificationStatus]}
              </StatusPill>
            ) : (
              <span className="text-body-sm text-neutral-500">
                {extras ? t("notSetUpYet") : t("loadingEllipsis")}
              </span>
            )}
          </div>

          <div className="p-6 md:p-8 border-b border-neutral-100">
            {extras?.pendingProfileUpdate ? (
              <div className="mb-8 p-4 bg-primary-50 border border-primary-200 rounded-xl">
                <h4 className="text-body font-bold text-primary-800 mb-1">Pending Admin Approval</h4>
                <p className="text-body-sm text-primary-700">
                  Your profile update request was submitted on {new Date(extras.pendingProfileUpdate.createdAt).toLocaleDateString()} and is waiting for admin approval. You cannot make further changes until it is reviewed. The form below shows your currently approved profile.
                </p>
              </div>
            ) : extras && !extras.collectorProfile ? (
              <p className="text-body text-neutral-600 mb-6 bg-neutral-50 p-4 rounded-xl">
                {t("setupIntro")}
              </p>
            ) : (
              <div className="mb-8">
                <p className="text-body-sm text-warning-700 bg-warning-50 p-4 rounded-xl border border-warning-200">
                  {t.rich("reverifyNote", { strong: (chunks) => <strong className="font-bold">{chunks}</strong> })}
                </p>
                {extras?.collectorProfile?.verificationStatus === "REJECTED" && extras.collectorProfile.verificationRejectionReason && (
                  <div className="mt-4 p-4 bg-error-50 border border-error-200 rounded-xl">
                    <h4 className="text-body font-bold text-error-800 mb-1">{t("verificationRejectedTitle")}</h4>
                    <p className="text-body-sm text-error-700">{extras.collectorProfile.verificationRejectionReason}</p>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">

              {/* VEHICLE & ID */}
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-2 mb-2 text-neutral-800">
                  <Truck className="h-4 w-4" />
                  <h4 className="font-bold">{t("vehicleAndId")}</h4>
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
                <Input
                  label={t("nidNumber")}
                  value={details.nidNumber}
                  placeholder={t("nidNumberPlaceholder")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, nidNumber: event.target.value }))}
                />
              </div>

              {/* ADDRESS & MAP */}
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-2 mb-2 text-neutral-800">
                  <MapPin className="h-4 w-4" />
                  <h4 className="font-bold">{t("serviceArea")}</h4>
                </div>
                <Input
                  label={t("presentAddress")}
                  value={details.presentAddress}
                  placeholder={t("presentAddressPlaceholder")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, presentAddress: event.target.value }))}
                />
                <Input
                  label={t("permanentAddress")}
                  value={details.permanentAddress}
                  placeholder={t("permanentAddressPlaceholder")}
                  disabled={isProfileFormDisabled}
                  onChange={(event) => setDetails((prev) => ({ ...prev, permanentAddress: event.target.value }))}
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
                    <div className="mt-4 space-y-4">
                      <div className="relative h-48 w-full overflow-hidden rounded-xl border border-neutral-200 shadow-inner">
                        <Map
                          center={{ lat: serviceAreaLocation.lat, lng: serviceAreaLocation.lng }}
                          zoom={12}
                          marker={{ lat: serviceAreaLocation.lat, lng: serviceAreaLocation.lng }}
                          circleRadiusMeters={serviceAreaRadiusKm * 1000}
                          onMapClick={handleServiceAreaMapClick}
                        />
                        {isLocatingServiceArea && (
                          <div className="absolute right-3 top-3 rounded-md bg-neutral-0/90 px-3 py-1.5 text-label text-neutral-700 shadow-sm">
                            {t("locating")}
                          </div>
                        )}
                      </div>
                      {serviceAreaLocateError && (
                        <p className="text-body-sm text-error-700">{serviceAreaLocateError}</p>
                      )}

                      <div className="flex items-center gap-3 bg-neutral-50 p-3 rounded-xl border border-neutral-100">
                        <label htmlFor="service-area-radius" className="text-body-sm font-bold text-neutral-800 whitespace-nowrap">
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
                          className="flex-1 accent-primary-600"
                        />
                        <span className="w-16 text-right text-body-sm font-bold text-neutral-900">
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
          <div className="p-6 bg-neutral-50 flex justify-end items-center">
            <Button
              size="md"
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          
          {/* LEFT COLUMN: PREFS & DETAILS */}
          <div className="flex flex-col gap-6">
            {/* NOTIFICATION PREFS CARD */}
            <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all hover:shadow-md overflow-hidden">
              <div className="p-5 md:p-6 border-b border-neutral-100 flex items-center gap-3 bg-neutral-50/50">
                <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                  <Bell className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-neutral-900">{t("notifications")}</h3>
              </div>

              <div className="p-5 md:p-6">
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 text-body-sm text-neutral-900 cursor-pointer p-2 rounded-xl hover:bg-neutral-50 transition-colors border border-transparent hover:border-neutral-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                      checked={extras?.emailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("email", event.target.checked)}
                    />
                    {t("emailJobOffers")}
                  </label>
                  <label className="flex items-center gap-3 text-body-sm text-neutral-900 cursor-pointer p-2 rounded-xl hover:bg-neutral-50 transition-colors border border-transparent hover:border-neutral-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                      checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("rewardsEmail", event.target.checked)}
                    />
                    {t("emailRatings")}
                  </label>
                </div>
                {!extras && (
                  <p className="text-caption text-neutral-500 mt-4">{t("loadingPreferences")}</p>
                )}
                {notificationError && <ErrorBanner className="mt-4">{notificationError}</ErrorBanner>}
              </div>
            </Card>
            <DeleteAccountSection hasPassword={user.hasPassword} hideDetails={true} />
          </div>

          <div className="flex flex-col gap-6">
            <ChangePasswordSection hasPassword={user.hasPassword} />
          </div>
        </div>
        
      </div>
    </PageContainer>
  );
}
