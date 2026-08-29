"use client";

import * as React from "react";
import { User, Bell, ShieldCheck, MapPin, X, Check, Globe } from "lucide-react";
import { AvatarUpload } from "@/components/AvatarUpload";
import { AddressAutocomplete, type AddressSuggestion } from "@/components/AddressAutocomplete";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ChangePasswordSection } from "@/components/ChangePasswordSection";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { Divider } from "@/components/Divider";
import { EditableField } from "@/components/EditableField";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Icon } from "@/components/Icon";
import { FieldDisplayRow } from "@/components/FieldDisplayRow";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import { fetchAddressSuggestions, fetchPlaceDetails, PlacesConfigError } from "@/lib/api/places";
import {
  getMyProfile,
  updateMyProfile,
  uploadMyAvatar,
  resolveAvatarUrl,
  type UpdateProfileInput,
} from "@/lib/api/users";

const profileErrorKeys: Record<string, string> = {
  VALIDATION_ERROR: "errors.validationError",
  PHONE_IN_USE: "errors.phoneInUse",
  UNSUPPORTED_FILE_TYPE: "errors.unsupportedFileType",
  FILE_TOO_LARGE: "errors.fileTooLarge",
  FILE_REQUIRED: "errors.fileRequired",
  GEOCODING_NOT_CONFIGURED: "errors.geocodingNotConfigured",
  GEOCODING_FAILED: "errors.geocodingFailed",
};

function resolveProfileErrorKey(err: unknown): string | null {
  if (err instanceof AuthApiError) {
    return profileErrorKeys[err.code] ?? null;
  }
  return null;
}

const ADDRESS_DEBOUNCE_MS = 300;
const ADDRESS_MIN_QUERY_LENGTH = 3;

interface ProfileExtras {
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  avatarUrl: string | null;
  emailNotificationsEnabled: boolean;
  rewardsEmailNotificationsEnabled: boolean;
}

interface FieldSaveState {
  isSaving: boolean;
  error: string | null;
}

const idleSaveState: FieldSaveState = { isSaving: false, error: null };

export default function ProfileView() {
  const { user, isLoading, refetchUser } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const t = useTranslations("profilePage");

  const [fullName, setFullName] = React.useState(user?.fullName ?? "");
  const [phone, setPhone] = React.useState(user?.phone ?? "");

  React.useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone ?? "");
    }
  }, [user]);

  const [extras, setExtras] = React.useState<ProfileExtras | null>(null);
  const [extrasError, setExtrasError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    setExtrasError(null);
    getMyProfile()
      .then(({ user: profile }) => {
        if (cancelled) return;
        setExtras({
          formattedAddress: profile.formattedAddress,
          latitude: profile.latitude,
          longitude: profile.longitude,
          placeId: profile.placeId,
          avatarUrl: resolveAvatarUrl(profile.avatarUrl),
          emailNotificationsEnabled: profile.emailNotificationsEnabled,
          rewardsEmailNotificationsEnabled: profile.rewardsEmailNotificationsEnabled,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setExtrasError(
          resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.loadProfileFailed"),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const [fullNameSave, setFullNameSave] = React.useState<FieldSaveState>(idleSaveState);
  const [phoneSave, setPhoneSave] = React.useState<FieldSaveState>(idleSaveState);

  const [isEditingAddress, setIsEditingAddress] = React.useState(false);
  const [addressQuery, setAddressQuery] = React.useState("");
  const [addressSuggestions, setAddressSuggestions] = React.useState<AddressSuggestion[]>([]);
  const [isLoadingAddressSuggestions, setIsLoadingAddressSuggestions] = React.useState(false);
  const [addressSuggestionsError, setAddressSuggestionsError] = React.useState<string | null>(null);
  const [addressSave, setAddressSave] = React.useState<FieldSaveState>(idleSaveState);

  const addressSessionTokenRef = React.useRef<string | null>(null);
  const addressDebounceTimerRef = React.useRef<number | null>(null);
  const addressRequestSeqRef = React.useRef(0);
  const addressEditButtonRef = React.useRef<HTMLButtonElement>(null);
  const wasEditingAddressRef = React.useRef(false);

  React.useEffect(() => {
    return () => {
      if (addressDebounceTimerRef.current !== null) {
        window.clearTimeout(addressDebounceTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    if (isEditingAddress) {
      wasEditingAddressRef.current = true;
      return;
    }
    if (wasEditingAddressRef.current) {
      wasEditingAddressRef.current = false;
      addressEditButtonRef.current?.focus();
    }
  }, [isEditingAddress]);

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
          ? t("errors.addressSearchFailed")
          : t("errors.addressSuggestionsFailed"),
      );
    }
  }

  function handleAddressQueryChange(nextQuery: string) {
    setAddressQuery(nextQuery);
    setAddressSave(idleSaveState);
    clearPendingAddressDebounce();

    const trimmed = nextQuery.trim();
    if (trimmed.length < ADDRESS_MIN_QUERY_LENGTH) {
      addressRequestSeqRef.current += 1;
      setAddressSuggestions([]);
      setIsLoadingAddressSuggestions(false);
      setAddressSuggestionsError(null);
      return;
    }

    addressDebounceTimerRef.current = window.setTimeout(() => {
      void runAddressSuggestionsFetch(trimmed);
    }, ADDRESS_DEBOUNCE_MS);
  }

  function handleEditAddress() {
    ensureAddressSessionToken();
    setAddressQuery(extras?.formattedAddress ?? "");
    setAddressSuggestions([]);
    setAddressSuggestionsError(null);
    setAddressSave(idleSaveState);
    setIsEditingAddress(true);
  }

  function handleCancelAddress() {
    clearPendingAddressDebounce();
    addressRequestSeqRef.current += 1;
    rotateAddressSessionToken();
    setAddressSuggestions([]);
    setIsLoadingAddressSuggestions(false);
    setAddressSuggestionsError(null);
    setAddressSave(idleSaveState);
    setIsEditingAddress(false);
  }

  async function handleSelectAddressSuggestion(suggestion: AddressSuggestion) {
    clearPendingAddressDebounce();
    addressRequestSeqRef.current += 1;
    rotateAddressSessionToken();
    setAddressQuery(suggestion.description);
    setAddressSuggestions([]);
    setIsLoadingAddressSuggestions(false);
    setAddressSuggestionsError(null);
    setAddressSave({ isSaving: true, error: null });
    try {
      const details = await fetchPlaceDetails(suggestion.placeId);
      const { user: updated } = await updateMyProfile({
        placeId: details.placeId,
        formattedAddress: details.formattedAddress,
        latitude: details.latitude,
        longitude: details.longitude,
      });
      setExtras((prev) =>
        prev
          ? {
              ...prev,
              formattedAddress: updated.formattedAddress,
              latitude: updated.latitude,
              longitude: updated.longitude,
              placeId: updated.placeId,
            }
          : prev,
      );
      setAddressSave({ isSaving: false, error: null });
      setIsEditingAddress(false);
    } catch (err) {
      setAddressSave({
        isSaving: false,
        error: resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.saveAddressFailed"),
      });
    }
  }

  const [avatarUploadState, setAvatarUploadState] = React.useState<{
    isUploading: boolean;
    error: string | null;
  }>({ isUploading: false, error: null });
  const [notificationError, setNotificationError] = React.useState<string | null>(null);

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
        error: resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.saveNameFailed"),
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
        error: resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.savePhoneFailed"),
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
        error: resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.uploadPhotoFailed"),
      });
    }
  }

  const notificationPreferenceKeys = {
    email: "emailNotificationsEnabled",
    rewardsEmail: "rewardsEmailNotificationsEnabled",
  } as const;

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
      setNotificationError(resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.savePreferenceFailed"));
    }
  }


  const [emailSave, setEmailSave] = React.useState<FieldSaveState>({ isSaving: false, error: null });
  const [email, setEmail] = React.useState(user?.email ?? "");

  React.useEffect(() => {
    if (user) setEmail(user.email);
  }, [user]);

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
        error: resolveProfileErrorKey(err) ? t(resolveProfileErrorKey(err) as any) : t("errors.saveEmailFailed"),
      });
    }
  }

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("fields.loading")}</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <PageContainer>
    <div className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -mx-4 md:-mx-6 lg:-mx-8 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm mb-2">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A] tracking-tight">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
        </div>
        <div className="flex items-center p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md self-start sm:self-auto">
          <LanguageSwitcher className="text-neutral-700 hover:text-neutral-900 hover:bg-white transition-colors" />
        </div>
      </div>

      {extrasError && (
        <ErrorBanner>{extrasError}</ErrorBanner>
      )}

      <div className="flex flex-col gap-4">

        {/* PERSONAL INFO CARD */}
        <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] transition-all overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
              <User className="h-4 w-4" />
            </div>
            <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("personalInformation")}</h3>
          </div>

          <div className="p-4 md:p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 flex flex-col items-center text-center">
              <AvatarUpload
                name={user.fullName}
                currentSrc={extras?.avatarUrl ?? null}
                accent="user"
                size="lg"
                isUploading={avatarUploadState.isUploading}
                error={avatarUploadState.error}
                onFileSelected={handleAvatarFileSelected}
                className="items-center text-center"
              />
              <div className="mt-4 w-full flex flex-col items-center justify-center gap-2">
                <span className="text-[10px] font-bold text-primary-700 bg-primary-50 border border-primary-100 px-2 py-1 rounded uppercase tracking-wider flex items-center gap-1.5">
                  <Icon icon={User} size="sm" /> {t("userAccount")}
                </span>
              </div>
            </div>

            <div className="md:col-span-8 flex flex-col gap-5">
              <EditableField
                label={t("fields.fullName")}
                value={fullName}
                onSave={handleSaveFullName}
                isSaving={fullNameSave.isSaving}
                errorText={fullNameSave.error}
              />
              <EditableField
                label={t("fields.phone")}
                value={phone}
                type="tel"
                placeholder={t("fields.notSet")}
                onSave={handleSavePhone}
                isSaving={phoneSave.isSaving}
                errorText={phoneSave.error}
              />
              <EditableField
                label={t("fields.email")}
                value={email}
                type="email"
                placeholder={t("fields.notSet")}
                onSave={handleSaveEmail}
                isSaving={emailSave.isSaving}
                errorText={emailSave.error}
              />
              <div>
                {!isEditingAddress ? (
                  <FieldDisplayRow
                    label={t("fields.address")}
                    value={extras?.formattedAddress ?? ""}
                    placeholder={extras ? t("fields.notSet") : t("fields.loading")}
                    onEdit={handleEditAddress}
                    editDisabled={!extras}
                    editButtonRef={addressEditButtonRef}
                  />
                ) : (
                  <>
                    <AddressAutocomplete
                      label={t("fields.address")}
                      name="address"
                      placeholder={t("address.placeholder")}
                      value={addressQuery}
                      onChange={handleAddressQueryChange}
                      suggestions={addressSuggestions}
                      onSelectSuggestion={(suggestion) => void handleSelectAddressSuggestion(suggestion)}
                      isLoading={isLoadingAddressSuggestions}
                      error={addressSuggestionsError ?? addressSave.error}
                      disabled={addressSave.isSaving}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <Button variant="ghost" size="sm" disabled={addressSave.isSaving} onClick={handleCancelAddress}>
                        {t("address.cancel")}
                      </Button>
                      {addressSave.isSaving && <span className="text-caption text-neutral-500">{t("address.saving")}</span>}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* PREFS & SECURITY GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">

          <div className="flex flex-col gap-4">
            {/* NOTIFICATION PREFS CARD */}
            <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] transition-all overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
                  <Bell className="h-4 w-4" />
                </div>
                <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">{t("notifications.title")}</h3>
              </div>

              <div className="p-4 md:p-5">
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 text-[12px] font-medium text-[#0F172A] cursor-pointer p-2 rounded-md hover:bg-[#F8FAFC] transition-colors border border-transparent hover:border-[#E2E8F0]">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                      checked={extras?.emailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("email", event.target.checked)}
                    />
                    {t("notifications.emailPickupUpdates")}
                  </label>
                  <label className="flex items-center gap-3 text-[12px] font-medium text-[#0F172A] cursor-pointer p-2 rounded-md hover:bg-[#F8FAFC] transition-colors border border-transparent hover:border-[#E2E8F0]">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                      checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("rewardsEmail", event.target.checked)}
                    />
                    {t("notifications.emailRewardsUpdates")}
                  </label>
                </div>
                {!extras && (
                  <p className="text-[11px] text-[#64748B] mt-4">{t("notifications.loadingPreferences")}</p>
                )}
                {notificationError && <ErrorBanner className="mt-4">{notificationError}</ErrorBanner>}
              </div>
            </Card>
            <DeleteAccountSection hasPassword={user.hasPassword} hideDetails={true} variant="user" />
          </div>

          <div className="flex flex-col gap-4">
            <ChangePasswordSection hasPassword={user.hasPassword} variant="user" />
          </div>
        </div>

      </div>
    </div>
    </PageContainer>
  );
}
