"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Bell, CheckCircle2, Shield, Upload, User } from "lucide-react";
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
import { useL } from "@/lib/useL";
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
import { portalType } from "@/components/portalType";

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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-[300px] rounded-3xl border border-neutral-200 bg-white" />
          <div className="h-[300px] rounded-3xl border border-neutral-200 bg-white" />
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
  const L = useL();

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

  // Paused for review only when the account really is paused (changed sensitive details).
  // A leftover update request on an approved account doesn't pause anything.
  const changesInReview = Boolean(extras?.pendingProfileUpdate) && extras?.collectorProfile?.verificationStatus === "PENDING";
  const isProfileFormDisabled = !extras || detailsSave.isSaving || changesInReview;
  const docPreviewUrl = resolveDocUrl(extras?.collectorProfile?.verificationDocumentUrl);
  const verifStatus = extras?.collectorProfile?.verificationStatus;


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
      // An approved collector's new document waits for review, and the account is paused meanwhile.
      if (res.mode === "UPDATE_REQUEST") setDetailsSuccessMessage(t("detailsSubmittedUpdateRequest"));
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
    if (!details.serviceArea.trim()) {
      setDetailsSave({
        isSaving: false,
        error: L("ম্যাপে আপনার কাজের এলাকা বেছে নিন।", "Pick your service area on the map."),
      });
      return;
    }
    setDetailsSave({ isSaving: true, error: null });
    let res: Awaited<ReturnType<typeof updateCollectorProfile>>;
    try {
      res = await updateCollectorProfile({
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
    } catch (err) {
      setDetailsSave({
        isSaving: false,
        error: resolveApiError(err, tErrors, tFields, t("errors.saveDetailsFailed")),
      });
      return;
    }
    // The save went through; a failed refresh afterwards must not read as a failed save.
    setDetailsSuccessMessage(
      res.mode === "UPDATE_REQUEST"
        ? t("detailsSubmittedUpdateRequest")
        : res.mode === "AREA_REVIEW"
          ? t("areaReviewSubmitted")
          : t("detailsSavedDirect"),
    );
    try {
      await refreshExtras();
      await refetchUser();
    } catch (err) {
      setExtrasError(resolveApiError(err, tErrors, tFields, t("errors.loadProfileFailed")));
    } finally {
      refetchProfile();
      setDetailsSave({ isSaving: false, error: null });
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
      <section className={portalType.headerCard}>
        <h1 className={portalType.pageTitle}>{t("title")}</h1>
        <p className={portalType.pageIntro}>
          {t("subtitle")}
        </p>
          <div className="mt-5 border-t border-[#CBEAD9]/70 pt-5">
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
              <h2 className="font-heading text-h4 font-bold text-neutral-900 truncate">
                {user.fullName}
              </h2>
            }
            subtitle={
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-flex items-center rounded-full border border-role-collector-500/30 bg-role-collector-50 px-2.5 py-0.5 text-caption font-semibold text-role-collector-700">
                  {t("collectorBadge")}
                </span>
                {extras?.collectorProfile && (
                  <StatusPill
                    tone={VERIFICATION_STATUS_TONE[extras.collectorProfile.verificationStatus]}
                    className="rounded-full text-caption px-2.5 py-0.5"
                  >
                    {t(`verificationStatuses.${extras.collectorProfile.verificationStatus}`)}
                  </StatusPill>
                )}
                {user.email && (
                  user.isEmailVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-success-500/30 bg-success-50 px-2.5 py-0.5 text-caption font-semibold text-success-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("badges.emailVerified")}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warning-500/40 bg-warning-50 px-2.5 py-0.5 text-caption font-semibold text-warning-700">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("badges.emailUnverified")}</span>
                    </span>
                  )
                )}
              </div>
            }
          />
          </div>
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


      {/* Segmented Settings Tabs */}
      <nav aria-label={t("title")}>
        <div
          role="tablist"
          className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-neutral-200 bg-white p-1 shadow-sm"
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
                  "flex min-h-[40px] items-center justify-center gap-2 rounded-full px-4 text-body-sm font-semibold transition-colors",
                  selected ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900",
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

          {changesInReview && extras?.pendingProfileUpdate ? (
            <div className="rounded-2xl border border-warning-500/30 bg-warning-50 px-4 py-3">
              <h3 className="text-body-sm font-bold text-warning-700">{t("pendingApprovalTitle")}</h3>
              <p className="mt-0.5 text-body-sm text-warning-700">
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
              {extras?.pendingProfileUpdate && (
                <div className="rounded-2xl border border-warning-500/30 bg-warning-50 px-4 py-3">
                  <h3 className="text-body-sm font-bold text-warning-700">{t("areaReviewTitle")}</h3>
                  <p className="mt-0.5 text-body-sm text-warning-700">
                    {t("areaReviewBody", { date: dateFmt.format(new Date(extras.pendingProfileUpdate.createdAt)) })}
                  </p>
                </div>
              )}
              <p className="rounded-2xl bg-warning-50 px-4 py-3 text-body-sm text-warning-700">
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
              <p className="rounded-2xl bg-neutral-100 px-4 py-3 text-body-sm text-neutral-700">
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

          <div>
              {/* Personal Information Card */}
              <section
                aria-labelledby="section-collector-personal"
                className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm"
              >
                <h2 id="section-collector-personal" className={`${portalType.sectionTitle} px-5 pt-5 sm:px-6 sm:pt-6`}>
                  {t("personalInfo")}
                </h2>

                <div className="mt-1 grid grid-cols-1 divide-y divide-neutral-100 px-5 sm:px-6 lg:grid-cols-3 lg:gap-8 lg:divide-y-0">
                  <div className="py-4">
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

                  <div className="py-4">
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

                  <div className="py-4">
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

          </div>

            {/* Row 2: collector details across the full width (vehicle and ID left, service area right) */}
            <section
              aria-labelledby="section-collector-operations"
              className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm"
            >
              <h2 id="section-collector-operations" className={`${portalType.sectionTitle} px-5 pt-5 sm:px-6 sm:pt-6`}>
                {t("collectorProfileTitle")}
              </h2>
              {!extras?.collectorProfile && (
                <p className="px-5 pt-1 text-body-sm text-neutral-600 sm:px-6">{extras ? t("notSetUpYet") : t("loadingEllipsis")}</p>
              )}

              <div className="flex flex-col divide-y divide-neutral-100 px-5 sm:px-6">
                {/* 1. Vehicle & ID: four fields in one row on wide screens */}
                <div className="py-5">
                  <h3 className="mb-3 text-caption font-semibold uppercase tracking-wide text-neutral-500">{t("vehicleAndId")}</h3>
                  <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Input
                      label={t("nidNumber")}
                      inputMode="numeric"
                      value={details.nidNumber}
                      placeholder={t("nidNumberPlaceholder")}
                      helperText={t("nidNumberHelper")}
                      errorText={nidError ?? undefined}
                      disabled={isProfileFormDisabled}
                      onChange={(event) => {
                        if (nidError) setNidError(null);
                        setDetails((prev) => ({ ...prev, nidNumber: event.target.value }));
                      }}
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
                </div>

                {/* 2. NID / verification document: one line, button on the right */}
                <div className="flex flex-col gap-3 py-5" aria-labelledby="section-collector-document">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      {docPreviewUrl && (
                        <a
                          href={docPreviewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 transition-opacity hover:opacity-90"
                        >
                          <Image
                            src={docPreviewUrl}
                            alt={t("verificationDoc.previewAlt")}
                            width={128}
                            height={96}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        </a>
                      )}
                      <div className="min-w-0">
                        <h3 id="section-collector-document" className="text-body-sm font-semibold text-neutral-900">
                          {t("verificationDoc.title")}
                        </h3>
                        <p className="mt-0.5 text-caption text-neutral-500">{t("verificationDoc.hint")}</p>
                      </div>
                    </div>
                    <label
                      htmlFor="collector-verif-doc-upload"
                      className={cn(
                        "inline-flex min-h-[40px] shrink-0 items-center gap-2 self-start rounded-full border px-4 text-body-sm font-semibold transition-colors sm:self-auto",
                        !extras || docUploadState.isUploading || changesInReview
                          ? "pointer-events-none border-neutral-200 bg-neutral-100 text-neutral-500"
                          : "cursor-pointer border-neutral-200 bg-white text-[#147D64] hover:border-[#147D64]",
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
                      disabled={!extras || docUploadState.isUploading || changesInReview}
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
                    <p className="rounded-xl bg-success-50 px-3 py-2 text-body-sm font-medium text-success-700">
                      {t("verificationDoc.uploaded")}
                    </p>
                  )}
                </div>

                {/* 3. Service area: city and radius side by side, then the map across the full width */}
                <div className="flex flex-col gap-4 py-5">
                  <h3 className="text-caption font-semibold uppercase tracking-wide text-neutral-500">{t("serviceArea")}</h3>
                  <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                    <Select
                      label={t("cityCorporation")}
                      value={details.cityCorporation ?? ""}
                      disabled={isProfileFormDisabled}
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
                    {serviceAreaLocation ? (
                      <div>
                        <label htmlFor="service-area-radius" className="mb-1.5 block text-body-sm font-semibold text-neutral-800">
                          {t("radius")}
                        </label>
                        <div className="flex min-h-[48px] items-center gap-3">
                          <input
                            id="service-area-radius"
                            type="range"
                            min={MIN_SERVICE_RADIUS_KM}
                            max={MAX_SERVICE_RADIUS_KM}
                            step={1}
                            value={serviceAreaRadiusKm}
                            disabled={isProfileFormDisabled}
                            onChange={(event) => setServiceAreaRadiusKm(Number(event.target.value))}
                            className="flex-1 accent-[#147D64]"
                          />
                          <span className="w-20 text-right text-body-sm font-semibold tabular-nums text-neutral-900">
                            {t("radiusValue", { value: numberFmt.format(serviceAreaRadiusKm) })}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span />
                    )}
                  </div>

                  <div>
                    <p className="mb-2 text-body-sm font-semibold text-neutral-800">{t("serviceAreaBaseLocation")}</p>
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
                        // The server caps the service-area label at 120 characters; long map addresses would fail to save.
                        if (picked) setDetails((prev) => ({ ...prev, serviceArea: picked.formattedAddress.trim().slice(0, 120) }));
                      }}
                      radiusKm={serviceAreaRadiusKm}
                    />
                  </div>
                </div>

                {detailsSave.error && (
                  <div className="py-4">
                    <ErrorBanner>{detailsSave.error}</ErrorBanner>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end border-t border-neutral-100 px-5 py-4 sm:px-6">
                <button
                  type="button"
                  disabled={
                    isProfileFormDisabled ||
                    (!detailsChanged && extras?.collectorProfile?.verificationStatus !== "REJECTED")
                  }
                  onClick={() => void handleSaveDetails()}
                  className="min-h-[44px] w-full rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550] disabled:bg-neutral-100 disabled:text-neutral-500 sm:w-auto"
                >
                  {detailsSave.isSaving ? t("saving") : t("saveCollectorDetails")}
                </button>
              </div>
            </section>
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

          {/* Device Push Alerts Card */}
          <section
            aria-labelledby="section-collector-device-notifs"
            className="lg:col-span-12 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm"
          >
            <h2 id="section-collector-device-notifs" className={`${portalType.sectionTitle} px-5 pt-5 sm:px-6 sm:pt-6`}>
              {t("deviceAlertsTitle")}
            </h2>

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
