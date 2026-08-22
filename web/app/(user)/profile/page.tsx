"use client";

import * as React from "react";
import { User, Award, Bell, ShieldCheck, MapPin, X, Check } from "lucide-react";
import { AvatarUpload } from "@/components/AvatarUpload";
import { AddressAutocomplete, type AddressSuggestion } from "@/components/AddressAutocomplete";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ChangePasswordSection } from "@/components/ChangePasswordSection";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { Divider } from "@/components/Divider";
import { EditableField } from "@/components/EditableField";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { FieldDisplayRow } from "@/components/FieldDisplayRow";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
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

const profileErrorMessages: Record<string, string> = {
  VALIDATION_ERROR: "Please check that value and try again.",
  PHONE_IN_USE: "That phone number is already linked to another account.",
  UNSUPPORTED_FILE_TYPE: "Please upload a JPEG, PNG, or WEBP image.",
  FILE_TOO_LARGE: "Image must be smaller than 10MB.",
  FILE_REQUIRED: "Please choose an image to upload.",
  GEOCODING_NOT_CONFIGURED: "Address lookup isn't available right now. Please try again later.",
  GEOCODING_FAILED: "Couldn't verify that address right now. Please try again.",
};

function resolveProfileErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof AuthApiError) {
    return profileErrorMessages[err.code] ?? fallback;
  }
  return fallback;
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
          resolveProfileErrorMessage(err, "Couldn't load your profile details. Try refreshing the page."),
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
          ? "Address search isn't available right now."
          : "Couldn't load address suggestions. Try again.",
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
        error: resolveProfileErrorMessage(err, "Couldn't save that address. Try again."),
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
        error: resolveProfileErrorMessage(err, "Couldn't save your name. Try again."),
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
        error: resolveProfileErrorMessage(err, "Couldn't save your phone number. Try again."),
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
        error: resolveProfileErrorMessage(err, "Couldn't upload that photo. Try again."),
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
      setNotificationError(resolveProfileErrorMessage(err, "Couldn't save that preference. Try again."));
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
        error: resolveProfileErrorMessage(err, "Couldn't save your email. Try again."),
      });
    }
  }

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">Loading your profile…</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <PageContainer className="py-8 lg:py-10 max-w-4xl mx-auto">
      <PageHeader 
        title="Your Profile" 
        subtitle="Manage your contact details, address, and notification preferences." 
      />

      {extrasError && (
        <ErrorBanner className="mb-8">{extrasError}</ErrorBanner>
      )}
      
      <div className="flex flex-col gap-8 mt-8">
        
        {/* PERSONAL INFO CARD */}
        <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all hover:shadow-md overflow-hidden">
          <div className="p-6 md:p-8 border-b border-neutral-100 flex items-center gap-3 bg-neutral-50/50">
            <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
              <User className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-neutral-900">Personal Information</h3>
          </div>
          
          <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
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
                <span className="text-caption text-primary-700 bg-primary-50 px-4 py-2 rounded-full font-medium flex items-center gap-2">
                  <Icon icon={User} size="sm" /> {user.accountType === "BUSINESS" ? "Business Account" : "User Account"}
                </span>
                {user.accountType === "BUSINESS" && (
                  <span className="text-caption text-amber-700 bg-amber-50 px-4 py-2 rounded-full font-medium flex items-center gap-2">
                    <Icon icon={Award} size="sm" /> Business Loyalty
                  </span>
                )}
              </div>
            </div>

            <div className="md:col-span-8 flex flex-col gap-5">
              <EditableField
                label="Full name"
                value={fullName}
                onSave={handleSaveFullName}
                isSaving={fullNameSave.isSaving}
                errorText={fullNameSave.error}
              />
              <EditableField
                label="Phone"
                value={phone}
                type="tel"
                placeholder="Not set"
                onSave={handleSavePhone}
                isSaving={phoneSave.isSaving}
                errorText={phoneSave.error}
              />
              <EditableField
                label="Email"
                value={email}
                type="email"
                placeholder="Not set"
                onSave={handleSaveEmail}
                isSaving={emailSave.isSaving}
                errorText={emailSave.error}
              />
              <div>
                {!isEditingAddress ? (
                  <FieldDisplayRow
                    label="Address"
                    value={extras?.formattedAddress ?? ""}
                    placeholder={extras ? "Not set" : "Loading…"}
                    onEdit={handleEditAddress}
                    editDisabled={!extras}
                    editButtonRef={addressEditButtonRef}
                  />
                ) : (
                  <>
                    <AddressAutocomplete
                      label="Address"
                      name="address"
                      placeholder="Start typing your address…"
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
                        Cancel
                      </Button>
                      {addressSave.isSaving && <span className="text-caption text-neutral-500">Saving…</span>}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* PREFS & SECURITY GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          
          <div className="flex flex-col gap-6">
            {/* NOTIFICATION PREFS CARD */}
            <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 transition-all hover:shadow-md overflow-hidden">
              <div className="p-5 md:p-6 border-b border-neutral-100 flex items-center gap-3 bg-neutral-50/50">
                <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
                  <Bell className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-neutral-900">Notifications</h3>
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
                    Email me about pickup updates
                  </label>
                  <label className="flex items-center gap-3 text-body-sm text-neutral-900 cursor-pointer p-2 rounded-xl hover:bg-neutral-50 transition-colors border border-transparent hover:border-neutral-200">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                      checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                      disabled={!extras}
                      onChange={(event) => void handleToggleNotification("rewardsEmail", event.target.checked)}
                    />
                    Email me about rewards &amp; referral updates
                  </label>
                </div>
                {!extras && (
                  <p className="text-caption text-neutral-500 mt-4">Loading your saved preferences…</p>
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
