"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  CircleCheck,
  Cpu,
  MapPin,
  Milk,
  Newspaper,
  Package,
  Sparkles,
  Wine,
  Wrench,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { WhenPicker, whenToDate, type When } from "@/components/household/WhenPicker";
import { WastePhotoUpload } from "@/components/WastePhotoUpload";
import { useAuth } from "@/lib/auth/AuthContext";
import { getMyProfile, resolveAvatarUrl, updateMyProfile } from "@/lib/api/users";
import {
  createPickupRequest,
  getMarketPrices,
  getPreferredCollector,
  type CollectorRepeatPreview,
  type MarketPrice,
} from "@/lib/api/pickups";
import { scanWastePhotos, type WasteCategory } from "@/lib/api/wasteAnalysis";
import { AuthApiError } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { isValidBangladeshiPhoneNumber } from "@/lib/phoneNumber";

const ITEMS: { category: WasteCategory; icon: typeof Newspaper; badgeClass: string }[] = [
  { category: "PAPER", icon: Newspaper, badgeClass: "bg-category-paper-bg text-category-paper-text" },
  { category: "PLASTIC", icon: Milk, badgeClass: "bg-category-plastic-bg text-category-plastic-text" },
  { category: "METAL", icon: Wrench, badgeClass: "bg-category-metal-bg text-category-metal-text" },
  { category: "GLASS", icon: Wine, badgeClass: "bg-category-glass-bg text-category-glass-text" },
  { category: "ELECTRONIC", icon: Cpu, badgeClass: "bg-category-ewaste-bg text-category-ewaste-text" },
  { category: "OTHER", icon: Package, badgeClass: "bg-neutral-100 text-neutral-700" },
];

type Amount = "SMALL" | "MEDIUM" | "LARGE";
const AMOUNT_QTY: Record<Amount, number> = { SMALL: 1, MEDIUM: 3, LARGE: 6 };
const unitFor = (c: WasteCategory) => (c === "ELECTRONIC" ? "pieces" : "bags");
const kgRange = (c: WasteCategory, qty: number) => (c === "ELECTRONIC" ? [qty * 2, qty * 10] : [qty * 3, qty * 8]);

export default function SellPage() {
  const t = useTranslations("sell");
  return (
    <React.Suspense
      fallback={
        <HouseholdMain gapClassName="gap-6">
          <div className="space-y-4" role="status" aria-label={t("sending")}>
            <div className="h-10 w-[256px] animate-pulse rounded-lg bg-neutral-200" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-8">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-[128px] animate-pulse rounded-2xl border border-neutral-200 bg-white" />
                ))}
              </div>
              <div className="h-[256px] animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-4" />
            </div>
          </div>
        </HouseholdMain>
      }
    >
      <SellPageContent />
    </React.Suspense>
  );
}

function SellPageContent() {
  const t = useTranslations("sell");
  const tSale = useTranslations("sale");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const searchParams = useSearchParams();
  const collectorIdParam = searchParams.get("collectorId")?.trim() || null;
  const { user } = useAuth();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [amounts, setAmounts] = React.useState<Partial<Record<WasteCategory, Amount>>>({});
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [showPhotos, setShowPhotos] = React.useState(false);
  const [aiState, setAiState] = React.useState<{
    status: "idle" | "looking" | "picked" | "none";
    item?: WasteCategory;
  }>({ status: "idle" });
  const scannedKeyRef = React.useRef("");
  const locale = useLocale();
  const [when, setWhen] = React.useState<When>({ day: null, slot: null });
  const { day, slot } = when;
  const [savedPlace, setSavedPlace] = React.useState<PickedLocation | null>(null);
  const [changingPlace, setChangingPlace] = React.useState(false);
  const [place, setPlace] = React.useState<PickedLocation | null>(null);
  const [phone, setPhone] = React.useState("");
  const [needsPhone, setNeedsPhone] = React.useState(false);
  const [prices, setPrices] = React.useState<MarketPrice[]>([]);
  const [preferredState, setPreferredState] = React.useState<{
    collectorId: string;
    collector: CollectorRepeatPreview | null;
    error: string | null;
  } | null>(null);
  const [declinedPreferredFor, setDeclinedPreferredFor] = React.useState<string | null>(null);
  const [submitUnavailableFallback, setSubmitUnavailableFallback] = React.useState(false);
  const [submittedToPreferredName, setSubmittedToPreferredName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    if (!collectorIdParam) return;
    let cancelled = false;
    getPreferredCollector(collectorIdParam)
      .then(({ collector }) => {
        if (cancelled) return;
        setPreferredState({ collectorId: collectorIdParam, collector, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setPreferredState({
          collectorId: collectorIdParam,
          collector: null,
          error: resolveApiError(err, tErrors, tFields, t("preferred.loadFailed")),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [collectorIdParam, t, tErrors, tFields]);

  React.useEffect(() => {
    getMyProfile()
      .then(({ user: p }) => {
        if (p.formattedAddress && p.latitude != null && p.longitude != null) {
          const saved = { formattedAddress: p.formattedAddress, latitude: p.latitude, longitude: p.longitude };
          setSavedPlace(saved);
          setPlace(saved);
        }
        setNeedsPhone(!p.phone);
      })
      .catch(() => setNeedsPhone(!user?.phone));
    getMarketPrices()
      .then(({ prices: list }) => setPrices(list))
      .catch(() => undefined);
  }, [user?.phone]);

  React.useEffect(() => {
    const key = photos.join("|");
    if (!key || key === scannedKeyRef.current) return;
    scannedKeyRef.current = key;
    let cancelled = false;
    setAiState({ status: "looking" });
    scanWastePhotos([], photos, undefined, locale)
      .then(({ report }) => {
        if (cancelled) return;
        const item = ITEMS.find((i) => i.category === report.suggestedCategory)?.category;
        if (!item) return setAiState({ status: "none" });
        setAmounts((prev) => (prev[item] ? prev : { ...prev, [item]: "MEDIUM" }));
        setAiState({ status: "picked", item });
      })
      .catch(() => !cancelled && setAiState({ status: "none" }));
    return () => {
      cancelled = true;
    };
  }, [photos, locale]);

  const selected = ITEMS.filter((i) => amounts[i.category]);
  const priceOf = (c: WasteCategory) => prices.find((p) => p.category === c);
  const estimate = selected.reduce(
    (acc, { category }) => {
      const p = priceOf(category);
      const [lo, hi] = kgRange(category, AMOUNT_QTY[amounts[category]!]);
      return p ? { min: acc.min + lo * p.pricePerKgMin, max: acc.max + hi * p.pricePerKgMax } : acc;
    },
    { min: 0, max: 0 },
  );
  const taka = (n: number) => `৳${Math.round(n).toLocaleString(t("numberLocale"))}`;

  const toggleItem = (c: WasteCategory) =>
    setAmounts((prev) => {
      const next = { ...prev };
      if (next[c]) delete next[c];
      else next[c] = "MEDIUM";
      return next;
    });

  const placeReady = !!place && place.formattedAddress.trim().length >= 5;
  const phoneReady = !needsPhone || isValidBangladeshiPhoneNumber(phone);
  const activePreferredState =
    collectorIdParam && preferredState?.collectorId === collectorIdParam ? preferredState : null;
  const preferredLoading = Boolean(collectorIdParam && !activePreferredState);
  const preferredCollector = activePreferredState?.collector ?? null;
  const preferredLoadError = activePreferredState?.error ?? null;
  const preferredActive = Boolean(
    preferredCollector && preferredCollector.available && declinedPreferredFor !== collectorIdParam,
  );

  function goNext() {
    setError(null);
    setSubmitUnavailableFallback(false);
    if (step === 1) {
      if (selected.length === 0) return setError(t("errors.pickItem"));
      setStep(2);
    } else if (step === 2) {
      if (day === null || slot === null) return setError(t("errors.pickTime"));
      if (!placeReady) return setError(t("errors.pickPlace"));
      if (!phoneReady) return setError(t("errors.phone"));
      setStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(forceOpen = false) {
    if (!place || day === null || slot === null) return;
    setSubmitting(true);
    setError(null);
    setSubmitUnavailableFallback(false);
    const sendPreferred = !forceOpen && preferredActive && preferredCollector ? preferredCollector : null;
    try {
      const changedPlace =
        !savedPlace || savedPlace.formattedAddress !== place.formattedAddress || savedPlace.latitude !== place.latitude;
      if (needsPhone || changedPlace) {
        await updateMyProfile({
          ...(needsPhone ? { phone: phone.replace(/[\s-]/g, "") } : {}),
          ...(changedPlace
            ? { formattedAddress: place.formattedAddress, latitude: place.latitude, longitude: place.longitude }
            : {}),
        });
      }
      await createPickupRequest({
        items: selected.map(({ category }) => ({
          category,
          quantity: AMOUNT_QTY[amounts[category]!],
          quantityUnit: unitFor(category),
        })),
        pickupDate: whenToDate(day, slot).toISOString(),
        formattedAddress: place.formattedAddress.trim(),
        latitude: place.latitude,
        longitude: place.longitude,
        photoUrls: photos,
        ...(sendPreferred ? { preferredCollectorIds: [sendPreferred.id] } : {}),
      });
      setSubmittedToPreferredName(sendPreferred ? sendPreferred.fullName : null);
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      const unavailable = err instanceof AuthApiError && err.code === "COLLECTOR_UNAVAILABLE";
      setSubmitUnavailableFallback(unavailable);
      setError(resolveApiError(err, tErrors, tFields, t("errors.generic")));
    } finally {
      setSubmitting(false);
    }
  }

  const preferredVehicleParts = [
    preferredCollector?.vehicleType ? tSale(`vehicleTypes.${preferredCollector.vehicleType}`) : null,
    preferredCollector?.vehicleNumber || null,
  ].filter(Boolean);

  const preferredBanner = preferredLoading ? (
    <div
      role="status"
      aria-label={t("preferred.loading")}
      className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 animate-pulse"
    >
      <div className="h-12 w-12 shrink-0 rounded-full bg-neutral-200" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="h-4 w-[176px] rounded bg-neutral-200" />
        <div className="h-4 w-[128px] rounded bg-neutral-100" />
      </div>
    </div>
  ) : preferredCollector && !preferredCollector.available ? (
    <p role="status" className="rounded-2xl border border-warning-500/40 bg-warning-50 p-4 text-body-sm leading-relaxed text-neutral-900">
      {t("preferred.unavailable", { name: preferredCollector.fullName })}
    </p>
  ) : preferredLoadError ? (
    <p role="status" className="rounded-2xl border border-warning-500/40 bg-warning-50 p-4 text-body-sm leading-relaxed text-neutral-900">
      {preferredLoadError}
    </p>
  ) : preferredActive && preferredCollector ? (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-primary-600 bg-primary-50 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            src={resolveAvatarUrl(preferredCollector.avatarUrl)}
            name={preferredCollector.fullName}
            size="md"
            accent="collector"
          />
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-neutral-900">
              {t("preferred.title", { name: preferredCollector.fullName })}
            </p>
            <p className="text-body-sm text-neutral-700">
              {preferredCollector.averageRating != null
                ? t("preferred.stats", {
                    rating: preferredCollector.averageRating.toFixed(1),
                    pickups: preferredCollector.completedPickups,
                  })
                : t("preferred.newStats", { pickups: preferredCollector.completedPickups })}
              {preferredVehicleParts.length > 0 ? ` · ${preferredVehicleParts.join(" · ")}` : ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDeclinedPreferredFor(collectorIdParam)}
          className="min-h-[48px] shrink-0 rounded-xl border border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-100 transition-colors"
        >
          {t("preferred.useOpen")}
        </button>
      </div>
      <p className="text-body-sm leading-relaxed text-neutral-800">{t("preferred.subtitle")}</p>
    </div>
  ) : null;

  if (done) {
    return (
      <HouseholdMain>
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-5 rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 text-primary-700">
            <Icon icon={CircleCheck} size="xl" aria-hidden />
          </div>
          <h1 className="font-heading text-h2 font-bold text-neutral-900">{t("done.title")}</h1>
          <p className="text-body leading-relaxed text-neutral-600">
            {submittedToPreferredName ? t("done.bodyPreferred", { name: submittedToPreferredName }) : t("done.body")}
          </p>
          <div className="mt-2 flex w-full flex-col gap-3 sm:flex-row">
            <Link
              href="/dashboard/pickups"
              className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white hover:bg-primary-800 transition-colors"
            >
              {t("done.see")}
            </Link>
            <Link
              href="/dashboard"
              className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              {t("done.home")}
            </Link>
          </div>
        </div>
      </HouseholdMain>
    );
  }

  return (
    <HouseholdMain gapClassName="gap-6" bottomPadClassName="pb-[128px] pt-6 lg:pb-10 lg:pt-8">
      {/* Page Header & Stepper */}
      <header className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 transition-colors"
                aria-label={t("back")}
              >
                <Icon icon={ChevronLeft} size="md" aria-hidden />
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 transition-colors"
                aria-label={t("back")}
              >
                <Icon icon={ChevronLeft} size="md" aria-hidden />
              </Link>
            )}
            <div className="min-w-0">
              <p className="text-caption font-semibold uppercase tracking-wider text-primary-700">
                {t("stepOf", { step, total: 3 })}
              </p>
              <h1 className="font-heading text-h2 font-bold text-neutral-900 leading-tight">
                {t(`title${step}`)}
              </h1>
              <p className="mt-1 hidden sm:block text-body-sm text-neutral-600">{t("subtitle")}</p>
            </div>
          </div>

          {/* 3-Step Pill Indicator */}
          <ol className="flex flex-wrap items-center gap-2 shrink-0" aria-label={t("stepOf", { step, total: 3 })}>
            {([1, 2, 3] as const).map((s) => {
              const isCompleted = step > s;
              const isCurrent = step === s;
              const canJump = s < step;
              return (
                <li key={s}>
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => canJump && setStep(s)}
                    className={cn(
                      "inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1 text-body-sm font-semibold transition-colors",
                      isCurrent
                        ? "border-primary-700 bg-primary-50 text-primary-800"
                        : isCompleted
                          ? "border-success-500/30 bg-success-50 text-success-700 hover:bg-success-50/80"
                          : "border-neutral-200 bg-neutral-50 text-neutral-500 cursor-default",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-caption font-bold",
                        isCurrent
                          ? "bg-primary-700 text-white"
                          : isCompleted
                            ? "bg-success-700 text-white"
                            : "bg-neutral-200 text-neutral-600",
                      )}
                    >
                      {isCompleted ? <Check className="h-3 w-3" aria-hidden="true" /> : s}
                    </span>
                    <span className="hidden sm:inline">{t(`stepLabels.${s}`)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </header>

      {error && (
        <div className="flex flex-col gap-3">
          <ErrorBanner>{error}</ErrorBanner>
          {submitUnavailableFallback && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setDeclinedPreferredFor(collectorIdParam);
                setSubmitUnavailableFallback(false);
                void submit(true);
              }}
              className="min-h-[48px] self-start rounded-xl border border-primary-700 bg-white px-5 text-body-sm font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-60 transition-colors"
            >
              {t("preferred.submitUnavailableAction")}
            </button>
          )}
        </div>
      )}

      {/* Main Desktop 12-Col Split: Builder (8) + Sticky Summary (4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="flex flex-col gap-5 lg:col-span-8">
          {step === 1 && (
            <>
              {preferredBanner}

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {ITEMS.map(({ category, icon: ItemIcon, badgeClass }) => {
                    const on = !!amounts[category];
                    const p = priceOf(category);
                    return (
                      <li key={category}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleItem(category)}
                          className={cn(
                            "relative flex min-h-[140px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-all",
                            on
                              ? "border-primary-700 bg-primary-50/70 shadow-sm"
                              : "border-neutral-200 bg-white hover:border-primary-300 hover:bg-neutral-50/60",
                          )}
                        >
                          {on && (
                            <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary-700 text-white">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                          )}
                          <span className={cn("flex h-12 w-12 items-center justify-center rounded-xl", badgeClass)}>
                            <ItemIcon className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <span className="text-body-sm sm:text-body font-semibold text-neutral-900">
                            {t(`items.${category}`)}
                          </span>
                          {p && (
                            <span className="font-data text-caption font-medium text-neutral-600 tabular-nums">
                              {t("pricePerKg", { min: p.pricePerKgMin, max: p.pricePerKgMax })}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {selected.length > 0 && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {selected.map(({ category }) => (
                    <fieldset
                      key={category}
                      className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
                    >
                      <legend className="px-1 text-body font-semibold text-neutral-900">
                        {t("howMuch", { item: t(`items.${category}`) })}
                      </legend>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {(["SMALL", "MEDIUM", "LARGE"] as Amount[]).map((a) => (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={amounts[category] === a}
                            onClick={() => setAmounts((prev) => ({ ...prev, [category]: a }))}
                            className={cn(
                              "flex min-h-[64px] flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-body-sm font-semibold transition-colors",
                              amounts[category] === a
                                ? "border-primary-700 bg-primary-700 text-white shadow-sm"
                                : "border-neutral-200 bg-white text-neutral-900 hover:border-primary-300",
                            )}
                          >
                            <span>{t(`amount.${a}`)}</span>
                            <span
                              className={cn(
                                "text-caption font-normal",
                                amounts[category] === a ? "text-white/90" : "text-neutral-500",
                              )}
                            >
                              {t(`amountHint.${category === "ELECTRONIC" ? "pieces" : "bags"}.${a}`)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                {showPhotos ? (
                  <WastePhotoUpload value={photos} onChange={setPhotos} />
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-body-sm text-neutral-600">{t("summaryPanel.photosHint")}</p>
                    <button
                      type="button"
                      onClick={() => setShowPhotos(true)}
                      className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-100 transition-colors"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>{t("addPhotos")}</span>
                    </button>
                  </div>
                )}
                {aiState.status !== "idle" && (
                  <p
                    role="status"
                    className="mt-3 flex items-center gap-2 rounded-xl bg-primary-50 px-4 py-3 text-body-sm font-medium text-primary-900"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-primary-700" aria-hidden="true" />
                    <span>
                      {aiState.status === "looking" && t("ai.looking")}
                      {aiState.status === "picked" && aiState.item && t("ai.picked", { item: t(`items.${aiState.item}`) })}
                      {aiState.status === "none" && t("ai.none")}
                    </span>
                  </p>
                )}
              </section>
            </>
          )}

          {step === 2 && (
            <>
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-h4 font-semibold text-neutral-900">{t("whichDay")}</h2>
                <WhenPicker value={when} onChange={setWhen} />
              </section>

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-heading text-h4 font-semibold text-neutral-900">{t("where")}</h2>
                {savedPlace && !changingPlace ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-primary-300 bg-primary-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary-700" aria-hidden="true" />
                      <p className="text-body leading-relaxed text-neutral-900">{savedPlace.formattedAddress}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChangingPlace(true)}
                      className="min-h-[48px] shrink-0 rounded-xl border border-primary-700 bg-white px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-100 transition-colors"
                    >
                      {t("otherAddress")}
                    </button>
                  </div>
                ) : (
                  <LocationPicker value={place} onChange={setPlace} />
                )}
              </section>

              {needsPhone && (
                <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <label className="flex flex-col gap-2">
                    <span className="font-heading text-h4 font-semibold text-neutral-900">{t("phone")}</span>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 text-body tracking-wide focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                    />
                    <span className="text-caption text-neutral-600">{t("phoneHint")}</span>
                  </label>
                </section>
              )}
            </>
          )}

          {step === 3 && day !== null && slot !== null && place && (
            <>
              {preferredActive && preferredBanner}
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                <dl className="flex flex-col divide-y divide-neutral-200">
                  <SummaryRow label={t("summary.items")}>
                    {selected.map(({ category }) => `${t(`items.${category}`)} (${t(`amount.${amounts[category]!}`)})`).join(", ")}
                  </SummaryRow>
                  <SummaryRow label={t("summary.when")}>
                    {t(`day.${day}`)}, {t(`slot.${slot}`)}
                  </SummaryRow>
                  <SummaryRow label={t("summary.where")}>{place.formattedAddress}</SummaryRow>
                </dl>
                <p className="mt-4 rounded-xl bg-neutral-50 p-4 text-body-sm leading-relaxed text-neutral-700">
                  {t("summary.next")}
                </p>
              </section>
            </>
          )}
        </div>

        {/* Sticky Desktop Live Estimate & Action Card */}
        <aside className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:sticky lg:top-24 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-4">
            <h2 className="font-heading text-h4 font-semibold text-neutral-900">
              {t("summaryPanel.title")}
            </h2>
            {selected.length > 0 && (
              <span className="rounded-full bg-primary-50 px-3 py-1 font-data text-caption font-semibold text-primary-800 border border-primary-200">
                {selected.length}
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-4">
            {selected.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 p-4 text-body-sm text-neutral-600 leading-relaxed">
                {t("summaryPanel.empty")}
              </p>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-caption font-semibold uppercase tracking-wider text-neutral-500">
                    {t("summaryPanel.selectedItems")}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {selected.map(({ category }) => (
                      <li
                        key={category}
                        className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-body-sm"
                      >
                        <span className="font-medium text-neutral-900">{t(`items.${category}`)}</span>
                        <span className="text-caption font-semibold text-primary-800">
                          {t(`amount.${amounts[category]!}`)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {photos.length > 0 && (
                  <p className="text-caption font-medium text-primary-700">
                    {t("summaryPanel.photosAdded", { count: photos.length })}
                  </p>
                )}

                <div className="flex flex-col gap-2 border-t border-neutral-200 pt-3 text-body-sm">
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-1 h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-caption text-neutral-500">{t("summaryPanel.schedule")}</p>
                      <p className="font-medium text-neutral-900">
                        {day !== null && slot !== null
                          ? `${t(`day.${day}`)}, ${t(`slot.${slot}`)}`
                          : t("summaryPanel.notSelectedYet")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-1 h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-caption text-neutral-500">{t("summaryPanel.address")}</p>
                      <p className="font-medium text-neutral-900 break-words">
                        {placeReady && place ? place.formattedAddress : t("summaryPanel.notSelectedYet")}
                      </p>
                    </div>
                  </div>
                </div>

                {estimate.max > 0 && (
                  <div className="rounded-xl border border-primary-200 bg-primary-50 p-4">
                    <p className="text-caption font-semibold text-neutral-700">{t("summary.estimate")}</p>
                    <p className="mt-1 font-data text-data-xl font-bold tabular-nums text-primary-800">
                      {taka(estimate.min)} – {taka(estimate.max)}
                    </p>
                    <p className="mt-1 text-caption text-neutral-600">{t("summary.estimateNote")}</p>
                  </div>
                )}
              </>
            )}

            {/* Desktop Primary CTA inside Sticky Card */}
            <div className="hidden lg:block pt-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="min-h-[52px] w-full rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-sm hover:bg-primary-800 transition-colors"
                >
                  {t("next")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={submitting}
                  className="min-h-[52px] w-full rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-sm hover:bg-primary-800 disabled:opacity-60 transition-colors"
                >
                  {submitting ? t("sending") : t("submit")}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile & Tablet Thumb-Friendly Floating Action Bar */}
      <div className="fixed inset-x-0 bottom-[88px] z-30 px-4 lg:hidden">
        <div className="mx-auto max-w-xl">
          {step < 3 ? (
            <button
              type="button"
              onClick={goNext}
              className="min-h-[52px] w-full rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-lg hover:bg-primary-800 transition-colors"
            >
              {t("next")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void submit()}
              disabled={submitting}
              className="min-h-[52px] w-full rounded-xl bg-primary-700 px-5 text-body font-semibold text-white shadow-lg hover:bg-primary-800 disabled:opacity-60 transition-colors"
            >
              {submitting ? t("sending") : t("submit")}
            </button>
          )}
        </div>
      </div>
    </HouseholdMain>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <dt className="text-body-sm font-medium text-neutral-500 shrink-0">{label}</dt>
      <dd className="text-body font-semibold leading-relaxed text-neutral-900 sm:text-right">{children}</dd>
    </div>
  );
}
