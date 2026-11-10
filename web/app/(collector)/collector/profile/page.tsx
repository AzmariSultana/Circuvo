"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileCheck2,
  Mail,
  MapPin,
  Shield,
  Smartphone,
  Truck,
  Upload,
  User,
} from "lucide-react";
import { AvatarUpload } from "@/components/AvatarUpload";
import { ChangePasswordSection } from "@/components/ChangePasswordSection";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { EditableField } from "@/components/EditableField";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { LocationPicker } from "@/components/LocationPicker";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { Select } from "@/components/Select";
import { StatusPill } from "@/components/StatusPill";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCollectorProfile } from "@/lib/collector/CollectorProfileContext";
import { resolveApiError } from "@/lib/apiError";
import { publicEnv } from "@/lib/env";
import { normalizeBdPhone, normalizeDigits } from "@/lib/phoneNumber";
import { cn } from "@/lib/utils";
import { type VehicleType } from "@/lib/vehicleType";
import { VERIFICATION_STATUS_TONE } from "@/lib/verificationStatus";
import {
  getMyProfile,
  resolveAvatarUrl,
  updateCollectorProfile,
  updateMyProfile,
  uploadMyAvatar,
  uploadVerificationDocument,
  type CityCorporation,
  type CollectorProfileSummary,
  type ProfileUpdateRequestSummary,
  type UpdateProfileInput,
} from "@/lib/api/users";

type CollectorSettingsTab = "profile" | "preferences" | "security";

const VEHICLE_TYPE_KEYS: VehicleType[] = ["BICYCLE_VAN", "MOTORCYCLE_VAN", "PICKUP_TRUCK", "TRUCK"];
const DEFAULT_VEHICLE_TYPE: VehicleType = "MOTORCYCLE_VAN";

const BD_NID_REGEX = /^(\d{10}|\d{13}|\d{17})$/;
const MAX_VERIF_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"]);

const DEFAULT_SERVICE_RADIUS_KM = 5;
const MIN_SERVICE_RADIUS_KM = 1;
const MAX_SERVICE_RADIUS_KM = 100;

interface ProfileExtras {
  avatarUrl: string | null;
  collectorProfile: CollectorProfileSummary | null;
  emailNotificationsEnabled: boolean;
  rewardsEmailNotificationsEnabled: boolean;
  cityCorporation: CityCorporation | null;
  pendingProfileUpdate: ProfileUpdateRequestSummary | null;
  latestRejectedProfileUpdate: ProfileUpdateRequestSummary | null;
}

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
  cityCorporation: CityCorporation | null;
}

interface ServiceAreaLocation {
  placeId: string;
  lat: number;
  lng: number;
}

function normalizeTab(value: string | null): CollectorSettingsTab {
  if (value === "preferences" || value === "security") return value;
  return "profile";
}

function resolveDocUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "")}${url}`;
}

function draftFromProfile(
  profile: CollectorProfileSummary | null,
  cityCorporation: CityCorporation | null = null,
): CollectorDetailsDraft {
  return {
    vehicleType: profile?.vehicleType ?? DEFAULT_VEHICLE_TYPE,
    vehicleNumber: profile?.vehicleNumber ?? "",
    licenseNumber: profile?.licenseNumber ?? "",
    nidNumber: profile?.nidNumber ?? "",
    serviceArea: profile?.serviceArea ?? "",
    cityCorporation: cityCorporation ?? null,
  };
}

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

function extrasFromProfile(profile: Awaited<ReturnType<typeof getMyProfile>>["user"]): ProfileExtras {
  return {
    avatarUrl: resolveAvatarUrl(profile.avatarUrl),
    collectorProfile: profile.collectorProfile,
    emailNotificationsEnabled: profile.emailNotificationsEnabled,
    rewardsEmailNotificationsEnabled: profile.rewardsEmailNotificationsEnabled,
    cityCorporation: profile.cityCorporation ?? null,
    pendingProfileUpdate: profile.pendingProfileUpdate,
    latestRejectedProfileUpdate: profile.latestRejectedProfileUpdate ?? null,
  };
}

const notificationPreferenceKeys = {
  email: "emailNotificationsEnabled",
  rewardsEmail: "rewardsEmailNotificationsEnabled",
} as const;

function CollectorProfileSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-8 w-[220px] rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-[320px] max-w-full rounded bg-neutral-100" />
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-20 w-20 rounded-full bg-neutral-200 shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-6 w-[180px] rounded bg-neutral-200" />
            <div className="h-5 w-[240px] rounded bg-neutral-100" />
          </div>
        </div>
        <div className="h-14 rounded-2xl border border-neutral-200 bg-white" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[340px] rounded-2xl border border-neutral-200 bg-white lg:col-span-5" />
          <div className="h-[340px] rounded-2xl border border-neutral-200 bg-white lg:col-span-7" />
        </div>
      </div>
    </CollectorMain>
  );
}

function CollectorProfileInner() {
  const t = useTranslations("collectorProfile");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, refetchUser } = useRequireRole(["COLLECTOR"]);
  const { refetchProfile } = useCollectorProfile();

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "medium",
        timeZone: "Asia/Dhaka",
      }),
    [intlLocale],
  );
  const numberFmt = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);

  const urlTab = normalizeTab(searchParams.get("tab"));
  const [pendingTab, setPendingTab] = React.useState<{
    forUrl: CollectorSettingsTab;
    value: CollectorSettingsTab;
  } | null>(null);
  const activeTab = pendingTab && pendingTab.forUrl === urlTab ? pendingTab.value : urlTab;

  const selectTab = (tab: CollectorSettingsTab) => {
    setPendingTab({ forUrl: urlTab, value: tab });
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "profile") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const qs = params.toString();
    router.replace(qs ? `/collector/profile?${qs}` : "/collector/profile", { scroll: false });
  };

  const vehicleTypeOptions = React.useMemo(
    () =>
      VEHICLE_TYPE_KEYS.map((value) => ({
        value,
        label: t(`vehicleTypes.${value}`),
      })),
    [t],
  );

  const [fullNameOverride, setFullNameOverride] = React.useState<string | null>(null);
  const [emailOverride, setEmailOverride] = React.useState<string | null>(null);
  const [phoneOverride, setPhoneOverride] = React.useState<string | null>(null);

  const fullName = fullNameOverride ?? user?.fullName ?? "";
  const email = emailOverride ?? user?.email ?? "";
  const phone = phoneOverride ?? user?.phone ?? "";

  const [extras, setExtras] = React.useState<ProfileExtras | null>(null);
  const [extrasError, setExtrasError] = React.useState<string | null>(null);
  const [extrasRetryKey, setExtrasRetryKey] = React.useState(0);

  const [details, setDetails] = React.useState<CollectorDetailsDraft>(draftFromProfile(null));
  const [serviceAreaLocation, setServiceAreaLocation] = React.useState<ServiceAreaLocation | null>(null);
  const [serviceAreaRadiusKm, setServiceAreaRadiusKm] = React.useState<number>(DEFAULT_SERVICE_RADIUS_KM);

  function applyLoadedProfile(profile: Awaited<ReturnType<typeof getMyProfile>>["user"]) {
    setExtrasError(null);
    setExtras(extrasFromProfile(profile));
    setDetails(draftFromProfile(profile.collectorProfile, profile.cityCorporation ?? null));
    setServiceAreaLocation(serviceAreaLocationFromProfile(profile.collectorProfile));
    setServiceAreaRadiusKm(profile.collectorProfile?.serviceAreaRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM);
  }

  async function refreshExtras() {
    setExtrasError(null);
    const { user: profile } = await getMyProfile();
    applyLoadedProfile(profile);
  }

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    getMyProfile()
      .then(({ user: profile }) => {
        if (cancelled) return;
        setExtrasError(null);
        setExtras(extrasFromProfile(profile));
        setDetails(draftFromProfile(profile.collectorProfile, profile.cityCorporation ?? null));
        setServiceAreaLocation(serviceAreaLocationFromProfile(profile.collectorProfile));
        setServiceAreaRadiusKm(profile.collectorProfile?.serviceAreaRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setExtrasError(resolveApiError(err, tErrors, tFields, t("errors.loadProfileFailed")));
      });

    return () => {
      cancelled = true;
    };
  }, [user, extrasRetryKey, t, tErrors, tFields]);

  const [fullNameSave, setFullNameSave] = React.useState<FieldSaveState>(idleSaveState);
  const [emailSave, setEmailSave] = React.useState<FieldSaveState>(idleSaveState);
  const [phoneSave, setPhoneSave] = React.useState<FieldSaveState>(idleSaveState);
  const [pendingPhoneChange, setPendingPhoneChange] = React.useState<{ nextPhone: string } | null>(null);
  const [phoneConfirmPassword, setPhoneConfirmPassword] = React.useState("");
  const [notificationError, setNotificationError] = React.useState<string | null>(null);
  const [avatarUploadState, setAvatarUploadState] = React.useState<{
    isUploading: boolean;
    error: string | null;
  }>({ isUploading: false, error: null });
  const [docUploadState, setDocUploadState] = React.useState<{
    isUploading: boolean;
    error: string | null;
    success: boolean;
  }>({ isUploading: false, error: null, success: false });

  const [detailsSave, setDetailsSave] = React.useState<FieldSaveState>(idleSaveState);
  const [nidError, setNidError] = React.useState<string | null>(null);
  const [detailsSuccessMessage, setDetailsSuccessMessage] = React.useState<string | null>(null);

  if (isLoading) {
    return <CollectorProfileSkeleton label={t("loadingProfile")} />;
  }

  if (!user) {
    return null;
  }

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

  const isProfileFormDisabled = !extras || detailsSave.isSaving || !!extras?.pendingProfileUpdate;
  const docPreviewUrl = resolveDocUrl(extras?.collectorProfile?.verificationDocumentUrl);
  const verifStatus = extras?.collectorProfile?.verificationStatus;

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
      setNotificationError(resolveApiError(err, tErrors, tFields, t("errors.notificationSaveFailed")));
    }
  }

  async function handleSaveFullName(newValue: string) {
    setFullNameSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ fullName: newValue });
      setFullNameOverride(updated.fullName);
      setFullNameSave({ isSaving: false, error: null });
      void refetchUser();
      refetchProfile();
    } catch (err) {
      setFullNameSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveNameFailed")),
      });
    }
  }

  async function handleSaveEmail(newValue: string) {
    setEmailSave({ isSaving: true, error: null });
    try {
      const trimmed = newValue.trim();
      const { user: updated } = await updateMyProfile({ email: trimmed === "" ? null : trimmed });
      setEmailOverride(updated.email ?? "");
      setEmailSave({ isSaving: false, error: null });
      void refetchUser();
      refetchProfile();
    } catch (err) {
      setEmailSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveEmailFailed")),
      });
    }
  }

  async function handleSavePhone(newValue: string) {
    const trimmed = newValue.trim();
    const normalized =
      trimmed === ""
        ? ""
        : (normalizeBdPhone(trimmed) ?? normalizeDigits(trimmed).replace(/[\s()-]/g, ""));
    const existingNormalized = user?.phone ? (normalizeBdPhone(user.phone) ?? user.phone) : null;

    if (normalized === (existingNormalized ?? "")) {
      setPhoneSave(idleSaveState);
      return;
    }

    if (user?.phone && user.hasPassword) {
      setPendingPhoneChange({ nextPhone: normalized });
      setPhoneConfirmPassword("");
      setPhoneSave(idleSaveState);
      return;
    }

    setPhoneSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({ phone: normalized || null });
      setPhoneOverride(updated.phone ?? "");
      setPhoneSave({ isSaving: false, error: null });
      void refetchUser();
      refetchProfile();
    } catch (err) {
      setPhoneSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.savePhoneFailed")),
      });
    }
  }

  async function handleConfirmPhoneChange(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingPhoneChange) return;

    setPhoneSave({ isSaving: true, error: null });
    try {
      const { user: updated } = await updateMyProfile({
        phone: pendingPhoneChange.nextPhone || null,
        currentPassword: phoneConfirmPassword,
      });
      setPhoneOverride(updated.phone ?? "");
      setPendingPhoneChange(null);
      setPhoneConfirmPassword("");
      setPhoneSave({ isSaving: false, error: null });
      void refetchUser();
      refetchProfile();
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
      setExtras((prev) => (prev ? { ...prev, avatarUrl: resolveAvatarUrl(updated.avatarUrl) } : prev));
      setAvatarUploadState({ isUploading: false, error: null });
      void refetchUser();
      refetchProfile();
    } catch (err) {
      setAvatarUploadState({
        isUploading: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.uploadPhotoFailed")),
      });
    }
  }

  async function handleDocFileSelected(file: File) {
    if (file.size > MAX_VERIF_DOC_BYTES) {
      setDocUploadState({ isUploading: false, error: t("errors.docTooLarge"), success: false });
      return;
    }
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = /\.(jpe?g|png|webp|heic|heif)$/.test(lowerName);
    if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase()) && !hasAllowedExt) {
      setDocUploadState({ isUploading: false, error: t("errors.UNSUPPORTED_FILE_TYPE"), success: false });
      return;
    }

    setDocUploadState({ isUploading: true, error: null, success: false });
    try {
      const res = await uploadVerificationDocument(file);
      setExtras((prev) => (prev ? { ...prev, collectorProfile: res.collectorProfile } : prev));
      setDocUploadState({ isUploading: false, error: null, success: true });
      refetchProfile();
    } catch (err) {
      setDocUploadState({
        isUploading: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.uploadDocFailed")),
        success: false,
      });
    }
  }

  async function handleSaveDetails() {
    const normalizedNid = normalizeDigits(details.nidNumber).trim();
    if (!BD_NID_REGEX.test(normalizedNid)) {
      setNidError(t("errors.invalidNid"));
      return;
    }
    setNidError(null);
    setDetailsSuccessMessage(null);
    setDetailsSave({ isSaving: true, error: null });
    try {
      const res = await updateCollectorProfile({
        vehicleType: details.vehicleType,
        vehicleNumber: details.vehicleNumber.trim(),
        licenseNumber: details.licenseNumber.trim(),
        nidNumber: normalizedNid,
        serviceArea: details.serviceArea.trim(),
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
      await refreshExtras();
      await refetchUser();
      refetchProfile();
      setDetailsSuccessMessage(
        res.mode === "UPDATE_REQUEST" ? t("detailsSubmittedUpdateRequest") : t("detailsSavedDirect"),
      );
      setDetailsSave({ isSaving: false, error: null });
    } catch (err) {
      setDetailsSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveDetailsFailed")),
      });
    }
  }

  const tabs: { id: CollectorSettingsTab; label: string; icon: typeof User }[] = [
    { id: "profile", label: t("tabs.profile"), icon: User },
    { id: "preferences", label: t("tabs.preferences"), icon: Bell },
    { id: "security", label: t("tabs.security"), icon: Shield },
  ];

  return (
    <CollectorMain>
      {/* Page Header Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-neutral-900 tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-body-sm sm:text-body text-neutral-600 max-w-2xl">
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
            className="min-h-[48px] shrink-0 self-start rounded-xl border-2 border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 hover:bg-role-collector-50 transition-colors sm:self-auto"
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
          accent="collector"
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
              <span className="inline-flex items-center rounded-full border border-role-collector-500/30 bg-role-collector-50 px-3 py-1 text-caption font-semibold text-role-collector-700">
                {t("collectorBadge")}
              </span>
              {extras?.collectorProfile && (
                <StatusPill
                  tone={VERIFICATION_STATUS_TONE[extras.collectorProfile.verificationStatus]}
                  className="rounded-full text-caption px-3 py-1"
                >
                  {t(`verificationStatuses.${extras.collectorProfile.verificationStatus}`)}
                </StatusPill>
              )}
              {user.email && (
                user.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success-500/30 bg-success-50 px-3 py-1 text-caption font-semibold text-success-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("badges.emailVerified")}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-warning-500/40 bg-warning-50 px-3 py-1 text-caption font-semibold text-warning-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                id={`collector-settings-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`collector-settings-panel-${tab.id}`}
                onClick={() => selectTab(tab.id)}
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-body-sm font-semibold transition-all",
                  selected
                    ? "bg-role-collector-700 text-white shadow-sm"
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

      {/* Tab 1: Profile & Operations */}
      {activeTab === "profile" && (
        <div
          role="tabpanel"
          id="collector-settings-panel-profile"
          aria-labelledby="collector-settings-tab-profile"
          className="flex flex-col gap-6"
        >
          {/* Verification Status & Save Feedback Banners */}
          {detailsSuccessMessage && (
            <div className="rounded-2xl border border-success-500/30 bg-success-50 px-5 py-4 text-body-sm font-semibold text-success-700 shadow-sm">
              {detailsSuccessMessage}
            </div>
          )}

          {extras?.pendingProfileUpdate ? (
            <div className="rounded-2xl border border-role-collector-500/30 bg-role-collector-50/70 p-5 shadow-sm">
              <h3 className="text-body font-bold text-role-collector-900">{t("pendingApprovalTitle")}</h3>
              <p className="mt-1 text-body-sm font-medium text-role-collector-700">
                {t("pendingApprovalBody", {
                  date: dateFmt.format(new Date(extras.pendingProfileUpdate.createdAt)),
                })}
              </p>
            </div>
          ) : extras && !extras.collectorProfile ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-body-sm font-medium text-neutral-700 shadow-sm">
              {t("setupIntro")}
            </div>
          ) : verifStatus === "APPROVED" ? (
            <div className="flex flex-col gap-3">
              <p className="rounded-2xl border border-warning-500/30 bg-warning-50 p-5 text-body-sm font-medium text-warning-700 shadow-sm">
                {t.rich("reverifyNote", { strong: (chunks) => <strong className="font-bold">{chunks}</strong> })}
              </p>
              {extras?.latestRejectedProfileUpdate && (
                <div className="rounded-2xl border border-error-500/30 bg-error-50 p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <h3 className="text-body-sm font-bold text-error-700">{t("updateRejectedTitle")}</h3>
                    <span className="text-caption font-medium text-error-700">
                      {dateFmt.format(
                        new Date(
                          extras.latestRejectedProfileUpdate.reviewedAt ?? extras.latestRejectedProfileUpdate.createdAt,
                        ),
                      )}
                    </span>
                  </div>
                  <p className="text-body-sm font-medium text-error-700">
                    {extras.latestRejectedProfileUpdate.rejectionReason || t("updateRejectedFallback")}
                  </p>
                </div>
              )}
            </div>
          ) : extras ? (
            <div className="flex flex-col gap-3">
              <p className="rounded-2xl border border-neutral-200 bg-white p-5 text-body-sm font-medium text-neutral-700 shadow-sm">
                {verifStatus === "REJECTED" ? t("reapplyIntro") : t("pendingInitialNote")}
              </p>
              {verifStatus === "REJECTED" && extras.collectorProfile?.verificationRejectionReason && (
                <div className="rounded-2xl border border-error-500/30 bg-error-50 p-5 shadow-sm">
                  <h3 className="text-body-sm font-bold text-error-700 mb-1">{t("verificationRejectedTitle")}</h3>
                  <p className="text-body-sm font-medium text-error-700">
                    {extras.collectorProfile.verificationRejectionReason}
                  </p>
                </div>
              )}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Left Column: Personal Info & Verification Document */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              {/* Personal Information Card */}
              <section
                aria-labelledby="section-collector-personal"
                className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
              >
                <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                    <User className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 id="section-collector-personal" className="font-heading text-h4 font-bold text-neutral-900">
                    {t("personalInfo")}
                  </h2>
                </div>

                <div className="flex flex-col divide-y divide-neutral-200">
                  <div className="p-5 sm:px-6">
                    <EditableField
                      label={t("fullName")}
                      value={fullName}
                      onSave={handleSaveFullName}
                      isSaving={fullNameSave.isSaving}
                      errorText={fullNameSave.error}
                      comfortable
                      accent="collector"
                    />
                  </div>

                  <div className="p-5 sm:px-6">
                    {pendingPhoneChange ? (
                      <form
                        onSubmit={(event) => void handleConfirmPhoneChange(event)}
                        className="flex flex-col gap-3 rounded-xl border border-role-collector-500/30 bg-role-collector-50/40 p-4"
                      >
                        <p className="text-body-sm font-semibold text-neutral-900">
                          {t("phoneConfirm.title", { phone: pendingPhoneChange.nextPhone || t("notSet") })}
                        </p>
                        <Input
                          type="password"
                          label={t("phoneConfirm.passwordLabel")}
                          autoComplete="current-password"
                          value={phoneConfirmPassword}
                          onChange={(event) => setPhoneConfirmPassword(event.target.value)}
                          errorText={phoneSave.error ?? undefined}
                          disabled={phoneSave.isSaving}
                          comfortable
                          required
                        />
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={phoneSave.isSaving || phoneConfirmPassword.length === 0}
                            className="min-h-[48px] rounded-xl bg-role-collector-700 px-5 text-body-sm font-semibold text-white hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                          >
                            {phoneSave.isSaving ? t("phoneConfirm.saving") : t("phoneConfirm.confirm")}
                          </button>
                          <button
                            type="button"
                            disabled={phoneSave.isSaving}
                            onClick={() => {
                              setPendingPhoneChange(null);
                              setPhoneConfirmPassword("");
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
                        label={t("phone")}
                        value={phone}
                        type="tel"
                        placeholder={t("notSet")}
                        onSave={handleSavePhone}
                        isSaving={phoneSave.isSaving}
                        errorText={phoneSave.error}
                        comfortable
                        accent="collector"
                      />
                    )}
                  </div>

                  <div className="p-5 sm:px-6">
                    <EditableField
                      label={t("email")}
                      value={email}
                      type="email"
                      placeholder={t("notSet")}
                      onSave={handleSaveEmail}
                      isSaving={emailSave.isSaving}
                      errorText={emailSave.error}
                      comfortable
                      accent="collector"
                    />
                    {user.email && !user.isEmailVerified && (
                      <p className="mt-2 text-body-sm text-neutral-600">
                        {t("emailUnverifiedHint")}{" "}
                        <Link
                          href="/verify-email?redirect=/collector/profile"
                          className="inline-flex min-h-[48px] items-center px-1 font-semibold text-role-collector-700 underline"
                        >
                          {t("verifyEmailLink")}
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* NID / Verification Document Card */}
              <section
                aria-labelledby="section-collector-document"
                className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
              >
                <div className="flex items-start gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                    <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="section-collector-document" className="font-heading text-h4 font-bold text-neutral-900">
                      {t("verificationDoc.title")}
                    </h2>
                    <p className="mt-1 text-caption text-neutral-600">{t("verificationDoc.hint")}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-4 p-5 sm:p-6">
                  {docPreviewUrl && (
                    <a
                      href={docPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full max-w-[280px] overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 hover:opacity-90 transition-opacity"
                    >
                      <Image
                        src={docPreviewUrl}
                        alt={t("verificationDoc.previewAlt")}
                        width={560}
                        height={340}
                        unoptimized
                        className="h-40 w-full object-cover"
                      />
                    </a>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="collector-verif-doc-upload"
                      className={cn(
                        "inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-body-sm font-semibold transition-colors",
                        !extras || docUploadState.isUploading || !!extras?.pendingProfileUpdate
                          ? "pointer-events-none border-neutral-200 bg-neutral-100 text-neutral-500"
                          : "cursor-pointer border-role-collector-500/40 bg-white text-role-collector-700 hover:bg-role-collector-50",
                      )}
                    >
                      <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {docUploadState.isUploading
                          ? t("verificationDoc.uploading")
                          : docPreviewUrl
                            ? t("verificationDoc.replace")
                            : t("verificationDoc.upload")}
                      </span>
                    </label>
                    <input
                      id="collector-verif-doc-upload"
                      type="file"
                      accept="image/*"
                      disabled={!extras || docUploadState.isUploading || !!extras?.pendingProfileUpdate}
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void handleDocFileSelected(file);
                      }}
                    />
                  </div>

                  {docUploadState.error && <ErrorBanner>{docUploadState.error}</ErrorBanner>}
                  {docUploadState.success && (
                    <p className="rounded-xl border border-success-500/30 bg-success-50 p-3 text-body-sm font-semibold text-success-700">
                      {t("verificationDoc.uploaded")}
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Vehicle, ID & Service Operations Card */}
            <section
              aria-labelledby="section-collector-operations"
              className="lg:col-span-7 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 id="section-collector-operations" className="font-heading text-h4 font-bold text-neutral-900">
                    {t("collectorProfileTitle")}
                  </h2>
                </div>

                {extras?.collectorProfile ? (
                  <StatusPill
                    tone={VERIFICATION_STATUS_TONE[extras.collectorProfile.verificationStatus]}
                    className="rounded-full text-caption px-3 py-1"
                  >
                    {t(`verificationStatuses.${extras.collectorProfile.verificationStatus}`)}
                  </StatusPill>
                ) : (
                  <span className="text-body-sm font-medium text-neutral-600">
                    {extras ? t("notSetUpYet") : t("loadingEllipsis")}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-6 p-5 sm:p-6">
                {/* Vehicle & ID Group */}
                <div>
                  <div className="mb-4 flex items-center gap-2 text-neutral-900">
                    <Truck className="h-4 w-4 text-role-collector-700" aria-hidden="true" />
                    <h3 className="font-heading text-body font-bold text-neutral-900">
                      {t("vehicleAndId")}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label={t("nidNumber")}
                      inputMode="numeric"
                      value={details.nidNumber}
                      placeholder={t("nidNumberPlaceholder")}
                      helperText={t("nidNumberHelper")}
                      errorText={nidError ?? undefined}
                      disabled={isProfileFormDisabled}
                      comfortable
                      onChange={(event) => {
                        if (nidError) setNidError(null);
                        setDetails((prev) => ({ ...prev, nidNumber: event.target.value }));
                      }}
                    />

                    <Select
                      label={t("vehicleType")}
                      value={details.vehicleType}
                      disabled={isProfileFormDisabled}
                      comfortable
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
                      comfortable
                      onChange={(event) => setDetails((prev) => ({ ...prev, vehicleNumber: event.target.value }))}
                    />

                    <Input
                      label={t("licenseNumber")}
                      value={details.licenseNumber}
                      placeholder={t("licenseNumberPlaceholder")}
                      helperText={t("licenseNumberHelper")}
                      disabled={isProfileFormDisabled}
                      comfortable
                      onChange={(event) => setDetails((prev) => ({ ...prev, licenseNumber: event.target.value }))}
                    />
                  </div>
                </div>

                <hr className="border-neutral-200" />

                {/* Service Area Group */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-neutral-900">
                    <MapPin className="h-4 w-4 text-role-collector-700" aria-hidden="true" />
                    <h3 className="font-heading text-body font-bold text-neutral-900">
                      {t("serviceArea")}
                    </h3>
                  </div>

                  <Select
                    label={t("cityCorporation")}
                    value={details.cityCorporation ?? ""}
                    disabled={isProfileFormDisabled}
                    comfortable
                    onChange={(event) =>
                      setDetails((prev) => ({
                        ...prev,
                        cityCorporation: (event.target.value as CityCorporation) || null,
                      }))
                    }
                    options={[
                      { value: "", label: t("cityNotSet") },
                      { value: "DNCC", label: t("cityDncc") },
                      { value: "DSCC", label: t("cityDscc") },
                    ]}
                  />

                  <div>
                    <p className="mb-2 text-[16px] font-semibold text-neutral-800">
                      {t("serviceAreaBaseLocation")}
                    </p>
                    <LocationPicker
                      key={extras ? "loaded" : "loading"}
                      accent="collector"
                      disabled={isProfileFormDisabled}
                      value={
                        serviceAreaLocation
                          ? {
                              latitude: serviceAreaLocation.lat,
                              longitude: serviceAreaLocation.lng,
                              formattedAddress: details.serviceArea,
                            }
                          : null
                      }
                      onChange={(picked) => {
                        if (isProfileFormDisabled) return;
                        setServiceAreaLocation(
                          picked
                            ? {
                                placeId: `geo:${picked.latitude.toFixed(6)},${picked.longitude.toFixed(6)}`,
                                lat: picked.latitude,
                                lng: picked.longitude,
                              }
                            : null,
                        );
                        if (picked) setDetails((prev) => ({ ...prev, serviceArea: picked.formattedAddress }));
                      }}
                      radiusKm={serviceAreaRadiusKm}
                    />

                    {serviceAreaLocation && (
                      <div className="mt-4 flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-2">
                        <label
                          htmlFor="service-area-radius"
                          className="text-body-sm font-semibold text-neutral-800 whitespace-nowrap"
                        >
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
                          className="flex-1 accent-role-collector-700 min-h-[48px]"
                        />
                        <span className="w-24 text-right text-body-sm font-bold text-neutral-900 tabular-nums">
                          {t("radiusValue", { value: numberFmt.format(serviceAreaRadiusKm) })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {detailsSave.error && <ErrorBanner>{detailsSave.error}</ErrorBanner>}
              </div>

              <div className="flex items-center justify-end border-t border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
                <button
                  type="button"
                  disabled={
                    isProfileFormDisabled ||
                    (!detailsChanged && extras?.collectorProfile?.verificationStatus !== "REJECTED")
                  }
                  onClick={() => void handleSaveDetails()}
                  className="min-h-[48px] w-full sm:w-auto rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                >
                  {detailsSave.isSaving ? t("saving") : t("saveCollectorDetails")}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 2: Notifications & Preferences */}
      {activeTab === "preferences" && (
        <div
          role="tabpanel"
          id="collector-settings-panel-preferences"
          aria-labelledby="collector-settings-tab-preferences"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
        >
          {/* Email Notifications Card */}
          <section
            aria-labelledby="section-collector-email-notifs"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="section-collector-email-notifs" className="font-heading text-h4 font-bold text-neutral-900">
                {t("emailUpdatesTitle")}
              </h2>
            </div>

            <div className="flex flex-col divide-y divide-neutral-200">
              <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-neutral-50 sm:px-6">
                <span className="text-body-sm sm:text-body font-medium text-neutral-900">
                  {t("emailJobOffers")}
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded accent-role-collector-700"
                  checked={extras?.emailNotificationsEnabled ?? false}
                  disabled={!extras}
                  onChange={(event) => void handleToggleNotification("email", event.target.checked)}
                />
              </label>

              <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-neutral-50 sm:px-6">
                <span className="text-body-sm sm:text-body font-medium text-neutral-900">
                  {t("emailRatings")}
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded accent-role-collector-700"
                  checked={extras?.rewardsEmailNotificationsEnabled ?? false}
                  disabled={!extras}
                  onChange={(event) => void handleToggleNotification("rewardsEmail", event.target.checked)}
                />
              </label>
            </div>

            {!extras && !extrasError && (
              <div
                role="status"
                aria-label={t("loadingPreferences")}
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
            aria-labelledby="section-collector-device-notifs"
            className="lg:col-span-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          >
            <div className="flex items-center gap-3 border-b border-neutral-200 bg-neutral-50/70 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="section-collector-device-notifs" className="font-heading text-h4 font-bold text-neutral-900">
                {t("deviceAlertsTitle")}
              </h2>
            </div>

            <PushNotificationToggle variant="collector" />
          </section>
        </div>
      )}

      {/* Tab 3: Security & Account */}
      {activeTab === "security" && (
        <div
          role="tabpanel"
          id="collector-settings-panel-security"
          aria-labelledby="collector-settings-tab-security"
          className="flex flex-col gap-6"
        >
          <ChangePasswordSection
            hasPassword={user.hasPassword}
            variant="collector"
            onChanged={() => void refetchUser()}
          />
          <DeleteAccountSection hasPassword={user.hasPassword} hideDetails variant="collector" />
        </div>
      )}
    </CollectorMain>
  );
}

export default function CollectorProfileView() {
  const t = useTranslations("collectorProfile");
  return (
    <React.Suspense fallback={<CollectorProfileSkeleton label={t("loadingProfile")} />}>
      <CollectorProfileInner />
    </React.Suspense>
  );
}
