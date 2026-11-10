"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Mail,
  MapPin,
  Shield,
  Smartphone,
  User,
} from "lucide-react";
import { AvatarUpload } from "@/components/AvatarUpload";
import { ChangePasswordSection } from "@/components/ChangePasswordSection";
import { ChangePinSection } from "@/components/ChangePinSection";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { EditableField } from "@/components/EditableField";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { Input } from "@/components/Input";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { Select } from "@/components/Select";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeBdPhone, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import {
  getMyProfile,
  resolveAvatarUrl,
  updateMyProfile,
  uploadMyAvatar,
  type CityCorporation,
  type UpdateProfileInput,
} from "@/lib/api/users";
import { cn } from "@/lib/utils";

type SettingsTab = "profile" | "preferences" | "security";

interface ProfileExtras {
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  cityCorporation: CityCorporation | null;
  avatarUrl: string | null;
  emailNotificationsEnabled: boolean;
  rewardsEmailNotificationsEnabled: boolean;
}

interface FieldSaveState {
  isSaving: boolean;
  error: string | null;
}

const idleSaveState: FieldSaveState = { isSaving: false, error: null };

function normalizeTab(value: string | null): SettingsTab {
  if (value === "preferences" || value === "security") return value;
  return "profile";
}

function ProfileSkeleton({ label }: { label: string }) {
  return (
    <HouseholdMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-8 w-[192px] rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-[320px] max-w-full rounded bg-neutral-100" />
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-20 w-20 rounded-full bg-neutral-200 shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-6 w-[160px] rounded bg-neutral-200" />
            <div className="h-5 w-[224px] rounded bg-neutral-100" />
          </div>
        </div>
        <div className="h-14 rounded-2xl border border-neutral-200 bg-white" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[256px] rounded-2xl border border-neutral-200 bg-white lg:col-span-6" />
          <div className="h-[256px] rounded-2xl border border-neutral-200 bg-white lg:col-span-6" />
        </div>
      </div>
    </HouseholdMain>
  );
}

function ProfileViewInner() {
  const { user, isLoading, refetchUser } = useRequireRole(["USER"], {
    allowedAccountTypes: ["HOUSEHOLD"],
  });
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("profilePage");
  const tEditable = useTranslations("editableField");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const urlTab = normalizeTab(searchParams.get("tab"));
  const [pendingTab, setPendingTab] = React.useState<{
    forUrl: SettingsTab;
    value: SettingsTab;
  } | null>(null);
  const activeTab = pendingTab && pendingTab.forUrl === urlTab ? pendingTab.value : urlTab;

  const selectTab = (tab: SettingsTab) => {
    setPendingTab({ forUrl: urlTab, value: tab });
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "profile") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const qs = params.toString();
    router.replace(qs ? `/profile?${qs}` : "/profile", { scroll: false });
  };

  const [fullNameOverride, setFullNameOverride] = React.useState<string | null>(null);
  const [phoneOverride, setPhoneOverride] = React.useState<string | null>(null);
  const [emailOverride, setEmailOverride] = React.useState<string | null>(null);

  const fullName = fullNameOverride ?? user?.fullName ?? "";
  const phone = phoneOverride ?? user?.phone ?? "";
  const email = emailOverride ?? user?.email ?? "";

  const [extras, setExtras] = React.useState<ProfileExtras | null>(null);
  const [extrasError, setExtrasError] = React.useState<string | null>(null);
  const [extrasRetryKey, setExtrasRetryKey] = React.useState(0);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    getMyProfile()
      .then(({ user: profile }) => {
        if (!active) return;
        setExtrasError(null);
        setExtras({
          formattedAddress: profile.formattedAddress,
          latitude: profile.latitude,
          longitude: profile.longitude,
          placeId: profile.placeId,
          cityCorporation: profile.cityCorporation ?? null,
          avatarUrl: resolveAvatarUrl(profile.avatarUrl),
          emailNotificationsEnabled: profile.emailNotificationsEnabled,
          rewardsEmailNotificationsEnabled: profile.rewardsEmailNotificationsEnabled,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setExtrasError(resolveApiError(err, tErrors, tFields, t("errors.loadProfileFailed")));
      });
    return () => {
      active = false;
    };
  }, [user, extrasRetryKey, t, tErrors, tFields]);

  const [fullNameSave, setFullNameSave] = React.useState<FieldSaveState>(idleSaveState);
  const [phoneSave, setPhoneSave] = React.useState<FieldSaveState>(idleSaveState);
  const [pendingPhoneChange, setPendingPhoneChange] = React.useState<{ nextPhone: string | null } | null>(
    null,
  );
  const [phoneConfirmSecret, setPhoneConfirmSecret] = React.useState("");

  const [isEditingAddress, setIsEditingAddress] = React.useState(false);
  const [addressDraft, setAddressDraft] = React.useState<PickedLocation | null>(null);
  const [addressSave, setAddressSave] = React.useState<FieldSaveState>(idleSaveState);
  const [citySave, setCitySave] = React.useState<FieldSaveState>(idleSaveState);

  const addressEditButtonRef = React.useRef<HTMLButtonElement>(null);
  const wasEditingAddressRef = React.useRef(false);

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

  function handleEditAddress() {
    setAddressDraft(
      extras?.formattedAddress && extras.latitude != null && extras.longitude != null
        ? {
            formattedAddress: extras.formattedAddress,
            latitude: extras.latitude,
            longitude: extras.longitude,
          }
        : null,
    );
    setAddressSave(idleSaveState);
    setIsEditingAddress(true);
  }

  function handleCancelAddress() {
    setAddressSave(idleSaveState);
    setIsEditingAddress(false);
  }

  // Free: GPS / map pin + typed address (no paid address search).
  async function handleSaveAddress() {
    if (!addressDraft || addressDraft.formattedAddress.trim().length < 5) {
      setAddressSave({ isSaving: false, error: t("address.incomplete") });
      return;
    }
    setAddressSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({
        formattedAddress: addressDraft.formattedAddress.trim(),
        latitude: addressDraft.latitude,
        longitude: addressDraft.longitude,
      });
      setExtras((prev) =>
        prev
          ? {
              ...prev,
              formattedAddress: updated.formattedAddress,
              latitude: updated.latitude,
              longitude: updated.longitude,
              placeId: updated.placeId,
              cityCorporation: updated.cityCorporation ?? prev.cityCorporation,
            }
          : prev,
      );
      setAddressSave({ isSaving: false, error: null });
      setIsEditingAddress(false);
    } catch (err) {
      setAddressSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveAddressFailed")),
      });
    }
  }

  async function handleCityCorporationChange(nextCity: CityCorporation | null) {
    if (!extras) return;
    const previous = extras.cityCorporation;
    setCitySave({ isSaving: true, error: null });
    setExtras((prev) => (prev ? { ...prev, cityCorporation: nextCity } : prev));
    try {
      const { user: updated } = await updateMyProfile({ cityCorporation: nextCity });
      setExtras((prev) =>
        prev ? { ...prev, cityCorporation: updated.cityCorporation ?? null } : prev,
      );
      setCitySave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setExtras((prev) => (prev ? { ...prev, cityCorporation: previous } : prev));
      setCitySave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveCityFailed")),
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
      setFullNameOverride(updated.fullName);
      setFullNameSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setFullNameSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveNameFailed")),
      });
    }
  }

  async function handleSavePhone(newValue: string) {
    const trimmed = newValue.trim();
    const normalized =
      trimmed === ""
        ? null
        : (normalizeBdPhone(trimmed) ?? normalizeDigits(trimmed).replace(/[\s()-]/g, ""));
    const existingNormalized = user?.phone ? (normalizeBdPhone(user.phone) ?? user.phone) : null;

    if (normalized === existingNormalized) {
      setPhoneSave(idleSaveState);
      return;
    }

    if (user?.phone && (user.hasPin || user.hasPassword)) {
      setPendingPhoneChange({ nextPhone: normalized });
      setPhoneConfirmSecret("");
      setPhoneSave(idleSaveState);
      return;
    }

    setPhoneSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ phone: normalized });
      setPhoneOverride(updated.phone ?? "");
      setPhoneSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setPhoneSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.savePhoneFailed")),
      });
    }
  }

  async function handleConfirmPhoneChange(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingPhoneChange || !user) return;

    if (user.hasPin) {
      const cleanPin = normalizePin(phoneConfirmSecret);
      if (!isValidPin(cleanPin)) {
        setPhoneSave({ isSaving: false, error: t("errors.invalidPinConfirm") });
        return;
      }
      setPhoneSave({ isSaving: true, error: null });
      try {
        const { user: updated } = await updateMyProfile({
          phone: pendingPhoneChange.nextPhone,
          currentPin: cleanPin,
        });
        setPhoneOverride(updated.phone ?? "");
        setPendingPhoneChange(null);
        setPhoneConfirmSecret("");
        setPhoneSave({ isSaving: false, error: null });
        void refetchUser();
      } catch (err) {
        setPhoneSave({
          isSaving: false,
          error: resolveApiError(err, tErrors, tFields, t("errors.savePhoneFailed")),
        });
      }
      return;
    }

    setPhoneSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({
        phone: pendingPhoneChange.nextPhone,
        currentPassword: phoneConfirmSecret,
      });
      setPhoneOverride(updated.phone ?? "");
      setPendingPhoneChange(null);
      setPhoneConfirmSecret("");
      setPhoneSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setPhoneSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.savePhoneFailed")),
      });
    }
  }

  async function handleAvatarFileSelected(file: File) {
    setAvatarUploadState({ isUploading: true, error: null });
    try {
      const { user: updated } = await uploadMyAvatar(file);
      setExtras((prev) =>
        prev ? { ...prev, avatarUrl: resolveAvatarUrl(updated.avatarUrl) } : prev,
      );
      setAvatarUploadState({ isUploading: false, error: null });
      void refetchUser();
    } catch (err) {
      setAvatarUploadState({
        isUploading: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.uploadPhotoFailed")),
      });
    }
  }

  const notificationPreferenceKeys = {
    email: "emailNotificationsEnabled",
    rewardsEmail: "rewardsEmailNotificationsEnabled",
  } as const;

  async function handleToggleNotification(
    kind: keyof typeof notificationPreferenceKeys,
    checked: boolean,
  ) {
    if (!extras) return;
    const previous = extras;
    const key = notificationPreferenceKeys[kind];
    setNotificationError(null);
    setExtras({ ...extras, [key]: checked });
    try {
      await updateMyProfile({ [key]: checked } as UpdateProfileInput);
    } catch (err) {
      setExtras(previous);
      setNotificationError(
        resolveApiError(err, tErrors, tFields, t("errors.savePreferenceFailed")),
      );
    }
  }

  const [emailSave, setEmailSave] = React.useState<FieldSaveState>({
    isSaving: false,
    error: null,
  });

  async function handleSaveEmail(newValue: string) {
    setEmailSave({ isSaving: true, error: null });
    try {
      const trimmed = newValue.trim();
      const { user: updated } = await updateMyProfile({
        email: trimmed === "" ? null : trimmed,
      });
      setEmailOverride(updated.email ?? "");
      setEmailSave({ isSaving: false, error: null });
      void refetchUser();
    } catch (err) {
      setEmailSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveEmailFailed")),
      });
    }
  }

  if (isLoading) {
    return <ProfileSkeleton label={t("fields.loading")} />;
  }

  if (!user) {
    return null;
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: "profile", label: t("tabs.profile"), icon: User },
    { id: "preferences", label: t("tabs.preferences"), icon: Bell },
    { id: "security", label: t("tabs.security"), icon: Shield },
  ];

  return (
    <HouseholdMain>
      {/* Page Header Card */}
      <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#D7F0E3] p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-[#152822] tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-body-sm sm:text-body text-[#526B62] max-w-2xl">
          {t("subtitle")}
        </p>
      </section>

      {extrasError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <ErrorBanner>{extrasError}</ErrorBanner>
          <button
            type="button"
            onClick={() => {
              setExtrasError(null);
              setExtrasRetryKey((k) => k + 1);
            }}
            className="min-h-[48px] shrink-0 self-start rounded-xl border-2 border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors sm:self-auto"
          >
            {tCommon("retry")}
          </button>
        </div>
      )}

      {/* Horizontal Avatar & Identity Hero */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <AvatarUpload
          name={user.fullName}
          currentSrc={extras?.avatarUrl ?? null}
          accent="user"
          size="lg"
          layout="horizontal"
          isUploading={avatarUploadState.isUploading}
          error={avatarUploadState.error}
          onFileSelected={handleAvatarFileSelected}
          comfortable
          title={
            <h2 className="font-heading text-h3 font-bold text-neutral-900 truncate">
              {user.fullName}
            </h2>
          }
          subtitle={
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="inline-flex items-center rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-caption font-semibold text-primary-800">
                {t("badges.household")}
              </span>
              {user.email && (
                user.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success-500/30 bg-success-50 px-3 py-1 text-caption font-semibold text-success-700">
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t("badges.emailVerified")}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning-500/40 bg-warning-50 px-3 py-1 text-caption font-semibold text-warning-700">
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t("badges.emailUnverified")}</span>
                  </span>
                )
              )}
            </div>
          }
        />
      </section>

      {/* Segmented Settings Tabs */}
      <nav aria-label={t("title")}>
        <div
          role="tablist"
          className="grid grid-cols-1 gap-2 rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm sm:grid-cols-3"
        >
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`settings-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`settings-panel-${tab.id}`}
                onClick={() => selectTab(tab.id)}
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-body-sm font-semibold transition-all",
                  selected
                    ? "bg-primary-700 text-white shadow-sm"
                    : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900",
                )}
              >
                <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Tab 1: Profile & Address */}
      {activeTab === "profile" && (
        <div
          role="tabpanel"
          id="settings-panel-profile"
          aria-labelledby="settings-tab-profile"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          {/* Personal Information Card */}
          <section
            aria-labelledby="section-personal"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700">
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="section-personal" className="font-heading text-h4 font-bold text-neutral-900">
                {t("personalInformation")}
              </h2>
            </div>

            <div className="flex flex-col divide-y divide-neutral-200">
              <div className="p-5 sm:px-6">
                <EditableField
                  label={t("fields.fullName")}
                  value={fullName}
                  onSave={handleSaveFullName}
                  isSaving={fullNameSave.isSaving}
                  errorText={fullNameSave.error}
                  comfortable
                />
              </div>

              <div className="p-5 sm:px-6">
                {pendingPhoneChange ? (
                  <form
                    onSubmit={(event) => void handleConfirmPhoneChange(event)}
                    className="flex flex-col gap-3 rounded-xl border border-primary-200 bg-primary-50/40 p-4"
                  >
                    <p className="text-body-sm font-semibold text-neutral-900">
                      {t("phoneConfirm.title", {
                        phone: pendingPhoneChange.nextPhone ?? t("fields.notSet"),
                      })}
                    </p>
                    {user.hasPin ? (
                      <Input
                        key="phone-confirm-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        label={t("phoneConfirm.pinLabel")}
                        autoComplete="current-password"
                        value={phoneConfirmSecret}
                        onChange={(event) =>
                          setPhoneConfirmSecret(
                            normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4),
                          )
                        }
                        errorText={phoneSave.error ?? undefined}
                        disabled={phoneSave.isSaving}
                        comfortable
                        required
                      />
                    ) : (
                      <Input
                        key="phone-confirm-password"
                        type="password"
                        label={t("phoneConfirm.passwordLabel")}
                        autoComplete="current-password"
                        value={phoneConfirmSecret}
                        onChange={(event) => setPhoneConfirmSecret(event.target.value)}
                        errorText={phoneSave.error ?? undefined}
                        disabled={phoneSave.isSaving}
                        comfortable
                        required
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={
                          phoneSave.isSaving ||
                          (user.hasPin
                            ? !isValidPin(phoneConfirmSecret)
                            : phoneConfirmSecret.length === 0)
                        }
                        className="min-h-[48px] rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white hover:bg-primary-800 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                      >
                        {phoneSave.isSaving ? t("phoneConfirm.saving") : t("phoneConfirm.confirm")}
                      </button>
                      <button
                        type="button"
                        disabled={phoneSave.isSaving}
                        onClick={() => {
                          setPendingPhoneChange(null);
                          setPhoneConfirmSecret("");
                          setPhoneSave(idleSaveState);
                        }}
                        className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
                      >
                        {t("phoneConfirm.cancel")}
                      </button>
                    </div>
                  </form>
                ) : (
                  <EditableField
                    label={t("fields.phone")}
                    value={phone}
                    type="tel"
                    placeholder={t("fields.notSet")}
                    onSave={handleSavePhone}
                    isSaving={phoneSave.isSaving}
                    errorText={phoneSave.error}
                    comfortable
                  />
                )}
              </div>

              <div className="p-5 sm:px-6">
                <EditableField
                  label={t("fields.email")}
                  value={email}
                  type="email"
                  placeholder={t("fields.notSet")}
                  onSave={handleSaveEmail}
                  isSaving={emailSave.isSaving}
                  errorText={emailSave.error}
                  comfortable
                />
                {!user.email && (
                  <p className="mt-2 text-body-sm text-neutral-600">
                    {t("emailOptionalHint")}
                  </p>
                )}
                {user.email && !user.isEmailVerified && (
                  <p className="mt-2 text-body-sm text-neutral-600">
                    {t("emailUnverifiedHint")}{" "}
                    <Link
                      href="/verify-email?redirect=/profile"
                      className="inline-flex min-h-[48px] items-center px-1 font-semibold text-primary-700 underline"
                    >
                      {t("verifyEmailLink")}
                    </Link>
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Saved Pickup Address Card */}
          <section
            aria-labelledby="section-address"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-start gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="section-address" className="font-heading text-h4 font-bold text-neutral-900">
                  {t("fields.address")}
                </h2>
                <p className="text-caption text-neutral-600 mt-1">{t("addressSubtitle")}</p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {!isEditingAddress ? (
                <div className="flex items-start justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
                  <p className="min-w-0 flex-1 text-[17px] font-medium text-neutral-900 break-words leading-relaxed">
                    {extras?.formattedAddress || (
                      <span className="text-neutral-600">
                        {extras ? t("fields.notSet") : t("fields.loading")}
                      </span>
                    )}
                  </p>
                  <button
                    ref={addressEditButtonRef}
                    type="button"
                    aria-label={`${tEditable("edit")} ${t("fields.address")}`}
                    disabled={!extras}
                    onClick={handleEditAddress}
                    className="min-h-[48px] shrink-0 rounded-lg px-4 text-[16px] font-semibold text-primary-700 hover:bg-primary-50 disabled:text-neutral-500 transition-colors"
                  >
                    {tEditable("edit")}
                  </button>
                </div>
              ) : (
                <>
                  <LocationPicker value={addressDraft} onChange={setAddressDraft} />
                  {addressSave.error && <ErrorBanner className="mt-3">{addressSave.error}</ErrorBanner>}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={addressSave.isSaving}
                      onClick={() => void handleSaveAddress()}
                      className="min-h-[48px] rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white hover:bg-primary-800 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                    >
                      {addressSave.isSaving ? t("address.saving") : t("address.save")}
                    </button>
                    <button
                      type="button"
                      disabled={addressSave.isSaving}
                      onClick={handleCancelAddress}
                      className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
                    >
                      {t("address.cancel")}
                    </button>
                  </div>
                </>
              )}

              <div className="mt-5 pt-5 border-t border-neutral-200">
                <Select
                  label={t("cityCorporation")}
                  value={extras?.cityCorporation ?? ""}
                  disabled={!extras || citySave.isSaving}
                  errorText={citySave.error ?? undefined}
                  helperText={citySave.isSaving ? t("savingCity") : undefined}
                  comfortable
                  onChange={(event) =>
                    void handleCityCorporationChange((event.target.value as CityCorporation) || null)
                  }
                  options={[
                    { value: "", label: t("cityNotSet") },
                    { value: "DNCC", label: t("cityDncc") },
                    { value: "DSCC", label: t("cityDscc") },
                  ]}
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Notifications */}
      {activeTab === "preferences" && (
        <div
          role="tabpanel"
          id="settings-panel-preferences"
          aria-labelledby="settings-tab-preferences"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          {/* Email Notifications Card */}
          <section
            aria-labelledby="section-email-notifs"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="section-email-notifs" className="font-heading text-h4 font-bold text-neutral-900">
                {t("notifications.emailTitle")}
              </h2>
            </div>

            <div className="flex flex-col divide-y divide-neutral-200">
              <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-neutral-50 sm:px-6">
                <span className="text-body-sm sm:text-body font-medium text-neutral-900">
                  {t("notifications.emailPickupUpdates")}
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded accent-primary-700"
                  checked={extras?.emailNotificationsEnabled ?? false}
                  disabled={!extras}
                  onChange={(event) => void handleToggleNotification("email", event.target.checked)}
                />
              </label>

              <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-neutral-50 sm:px-6">
                <span className="text-body-sm sm:text-body font-medium text-neutral-900">
                  {t("notifications.emailRewardsUpdates")}
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded accent-primary-700"
                  checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                  disabled={!extras}
                  onChange={(event) =>
                    void handleToggleNotification("rewardsEmail", event.target.checked)
                  }
                />
              </label>
            </div>

            {!extras && !extrasError && (
              <div
                role="status"
                aria-label={t("notifications.loadingPreferences")}
                className="border-t border-neutral-200 px-5 py-4 animate-pulse sm:px-6"
              >
                <div className="h-4 w-[192px] rounded bg-neutral-200" />
              </div>
            )}

            {notificationError && (
              <div className="p-5 pt-2 sm:px-6">
                <ErrorBanner>{notificationError}</ErrorBanner>
              </div>
            )}
          </section>

          {/* Device Push Alerts Card */}
          <section
            aria-labelledby="section-device-notifs"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="section-device-notifs" className="font-heading text-h4 font-bold text-neutral-900">
                {t("notifications.deviceTitle")}
              </h2>
            </div>

            <PushNotificationToggle variant="user" />
          </section>
        </div>
      )}

      {/* Tab 3: Security & Account */}
      {activeTab === "security" && (
        <div
          role="tabpanel"
          id="settings-panel-security"
          aria-labelledby="settings-tab-security"
          className="flex flex-col gap-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
            <ChangePinSection
              hasPin={Boolean(user.hasPin)}
              hasPassword={user.hasPassword}
              variant="user"
              onChanged={() => void refetchUser()}
            />
            <ChangePasswordSection
              hasPassword={user.hasPassword}
              variant="user"
              onChanged={() => void refetchUser()}
            />
          </div>

          <DeleteAccountSection
            hasPassword={user.hasPassword}
            hasPin={Boolean(user.hasPin)}
            hideDetails
            variant="user"
          />
        </div>
      )}
    </HouseholdMain>
  );
}

export default function ProfileView() {
  const t = useTranslations("profilePage");
  return (
    <React.Suspense fallback={<ProfileSkeleton label={t("fields.loading")} />}>
      <ProfileViewInner />
    </React.Suspense>
  );
}
