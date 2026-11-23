"use client";

import { getCatalog, type CatalogResponse } from "@/lib/api/launch";
import { aiPicks, AMOUNT_QTY, groupPrice, groupTiles, sellTiles, tileName, unitFor, type Amount } from "@/lib/sellTiles";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleCheck,
  MapPin,
  PhoneCall,
  Sparkles,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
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
import { portalType } from "@/components/portalType";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";

type Tile = { key: string; category: WasteCategory; label: string; price?: { pricePerKgMin: number; pricePerKgMax: number } };

const ITEMS: { category: WasteCategory }[] = [
  { category: "PAPER" },
  { category: "PLASTIC" },
  { category: "METAL" },
  { category: "GLASS" },
  { category: "ELECTRONIC" },
  { category: "OTHER" },
];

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
  const [amounts, setAmounts] = React.useState<Partial<Record<string, Amount>>>({});
  const [catalog, setCatalog] = React.useState<CatalogResponse | null>(null);
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [showPhotos, setShowPhotos] = React.useState(false);
  const [aiState, setAiState] = React.useState<{
    status: "idle" | "looking" | "picked" | "none" | "failed";
    keys?: string[];
  }>({ status: "idle" });
  const tileKeysRef = React.useRef<string[]>([]);
  // Family whose "which kind?" list is open (Metal: iron, aluminium, copper, brass).
  const [openFamily, setOpenFamily] = React.useState<string | null>(null);
  const scannedKeyRef = React.useRef("");
  const locale = useLocale();
  const [when, setWhen] = React.useState<When>({ day: null, slot: null });
  const { day, slot } = when;
  const [savedPlace, setSavedPlace] = React.useState<PickedLocation | null>(null);
  const [changingPlace, setChangingPlace] = React.useState(false);
  const [place, setPlace] = React.useState<PickedLocation | null>(null);
  const [phone, setPhone] = React.useState("");
  const [needsPhone, setNeedsPhone] = React.useState(false);
  // Asked once: which city corporation the household is in (government reports use it). Optional.
  const [needsCity, setNeedsCity] = React.useState(false);
  const [city, setCity] = React.useState<"DNCC" | "DSCC" | "UNSURE" | null>(null);
  const [sellable, setSellable] = React.useState<Set<string> | null>(null);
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
        setNeedsCity(!p.cityCorporation);
      })
      .catch(() => setNeedsPhone(!user?.phone));
    getMarketPrices()
      .then(({ prices: list }) => setPrices(list))
      .catch(() => undefined);
    // Admin can pause or restrict a material; hide it here (the server refuses it too).
    getCatalog()
      .then((c) => {
        setSellable(new Set(c.categories.filter((x) => x.isActive && !x.isRestricted).map((x) => x.category)));
        setCatalog(c);
      })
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
        const keys = aiPicks(report, tileKeysRef.current);
        if (keys.length === 0) return setAiState({ status: "none" });
        setAmounts((prev) => {
          const next = { ...prev };
          for (const k of keys) next[k] ??= "MEDIUM";
          return next;
        });
        setAiState({ status: "picked", keys });
      })
      // Server gives up after 30s; the household just picks by hand.
      .catch(() => !cancelled && setAiState({ status: "failed" }));
    return () => {
      cancelled = true;
    };
  }, [photos, locale]);

  // One tile per active, priced material (family defaults + any sub-materials the admin switched on).
  const items: Tile[] = catalog
    ? sellTiles(catalog).map((m) => ({
        key: m.key,
        category: m.category,
        label: tileName(m, (c) => t(`items.${c}`), locale === "bn"),
        price: { pricePerKgMin: m.pricePerKgMin, pricePerKgMax: m.pricePerKgMax },
      }))
    : (sellable ? ITEMS.filter((i) => sellable.has(i.category)) : ITEMS).map((i) => ({ key: i.category, category: i.category, label: t(`items.${i.category}`) }));
  tileKeysRef.current = items.map((i) => i.key);
  const groups = groupTiles(items);
  const openGroup = groups.find((g) => g.category === openFamily && g.tiles.length > 1);
  const selected = items.filter((i) => amounts[i.key]);
  const priceOf = (tile: Tile) => tile.price ?? prices.find((p) => p.category === tile.category);
  const estimate = selected.reduce(
    (acc, tile) => {
      const p = priceOf(tile);
      const [lo, hi] = kgRange(tile.category, AMOUNT_QTY[amounts[tile.key]!]);
      return p ? { min: acc.min + lo * p.pricePerKgMin, max: acc.max + hi * p.pricePerKgMax } : acc;
    },
    { min: 0, max: 0 },
  );
  const taka = (n: number) => `৳${Math.round(n).toLocaleString(t("numberLocale"))}`;

  const toggleItem = (c: string) =>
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
    // The error banner sits at the top while Next is at the bottom (or in the side card), so scroll
    // up on a validation error too; otherwise the tap seems to do nothing.
    const fail = (message: string) => {
      setError(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    if (step === 1) {
      if (selected.length === 0) return fail(t("errors.pickItem"));
      setStep(2);
    } else if (step === 2) {
      if (day === null || slot === null) return fail(t("errors.pickTime"));
      if (!placeReady) return fail(t("errors.pickPlace"));
      if (!phoneReady) return fail(t("errors.phone"));
      setStep(3);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Stops a fast double tap from sending two pickup requests before `submitting` re-renders.
  const submittingRef = React.useRef(false);

  async function submit(forceOpen = false) {
    if (!place || day === null || slot === null) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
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
        items: selected.map(({ key, category }) => ({
          category,
          ...(key !== category ? { materialKey: key } : {}),
          quantity: AMOUNT_QTY[amounts[key]!],
          quantityUnit: unitFor(category),
        })),
        pickupDate: whenToDate(day, slot).toISOString(),
        formattedAddress: place.formattedAddress.trim(),
        latitude: place.latitude,
        longitude: place.longitude,
        photoUrls: photos,
        ...(city === "DNCC" || city === "DSCC" ? { cityCorporation: city } : {}),
        ...(sendPreferred ? { preferredCollectorIds: [sendPreferred.id] } : {}),
      });
      setSubmittedToPreferredName(sendPreferred ? sendPreferred.fullName : null);
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      const unavailable = err instanceof AuthApiError && err.code === "COLLECTOR_UNAVAILABLE";
      setSubmitUnavailableFallback(unavailable);
      setError(resolveApiError(err, tErrors, tFields, t("errors.generic")));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      submittingRef.current = false;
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
          <h1 className={portalType.pageTitle}>{t("done.title")}</h1>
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
      <header className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-7 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C6E7D7] bg-white/95 text-neutral-700 hover:bg-white shadow-sm transition-colors"
                aria-label={t("back")}
              >
                <Icon icon={ChevronLeft} size="md" aria-hidden />
              </button>
            )}
            <div className="min-w-0">
              <h1 className={portalType.pageTitle}>
                {t(`title${step}`)}
              </h1>
              <p className={`${portalType.pageIntro} hidden sm:block`}>{t("subtitle")}</p>
            </div>
          </div>

          {/* 3-Step Pill Indicator */}
          <ol className="flex flex-wrap items-center gap-1.5 shrink-0" aria-label={t("stepOf", { step, total: 3 })}>
            {([1, 2, 3] as const).map((s) => {
              const isCompleted = step > s;
              const isCurrent = step === s;
              const canJump = s < step;
              return (
                <li key={s} className="flex items-center gap-1.5">
                  {s > 1 && (
                    <span
                      className={cn("hidden h-px w-4 sm:block", step >= s ? "bg-[#147D64]" : "bg-[#C6E7D7]")}
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    disabled={!canJump}
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => canJump && setStep(s)}
                    className={cn(
                      "inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-body-sm font-semibold transition-all",
                      isCurrent
                        ? "border-[#147D64] bg-[#147D64] text-white shadow-sm"
                        : isCompleted
                          ? "border-[#BEE3D2] bg-white/95 text-[#147D64] hover:bg-white"
                          : "border-white/80 bg-white/85 text-neutral-600 cursor-default",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption font-bold",
                        isCurrent
                          ? "bg-white/20 text-white"
                          : isCompleted
                            ? "bg-[#E6F6EE] text-[#147D64]"
                            : "bg-neutral-100 text-neutral-600",
                      )}
                    >
                      {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : s}
                    </span>
                    <span className="hidden sm:inline whitespace-nowrap">{t(`stepLabels.${s}`)}</span>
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

              <section className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
                <ul className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
                  {groups.map(({ category, tiles }) => {
                    const many = tiles.length > 1;
                    const on = tiles.some((x) => amounts[x.key]);
                    const open = many && openFamily === category;
                    const prices = tiles.map(priceOf).filter((x): x is NonNullable<typeof x> => !!x);
                    const p = groupPrice(prices);
                    return (
                      <li key={category} className="flex">
                        <button
                          type="button"
                          aria-pressed={many ? undefined : on}
                          aria-expanded={many ? open : undefined}
                          onClick={() => (many ? setOpenFamily(open ? null : category) : toggleItem(tiles[0].key))}
                          className={cn(
                            "relative flex min-h-[176px] w-full flex-1 flex-col items-center gap-2 rounded-2xl border-2 px-4 pb-4 pt-5 text-center transition-all",
                            on || open
                              ? "border-[#147D64] bg-gradient-to-br from-[#EAF8F2] via-[#F4FBF7] to-[#DDF1E7] shadow-sm"
                              : "border-[#DFECE5] bg-gradient-to-br from-[#FFFFFF] via-[#FAFDFB] to-[#F1F9F5] hover:-translate-y-[1px] hover:border-primary-300 hover:shadow-sm",
                          )}
                        >
                          {on && (
                            <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#147D64] text-white shadow-sm">
                              <Check className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          <MaterialCategorySticker category={category} className="mb-1 h-12 w-14" />
                          <span className="text-body-sm sm:text-body !font-semibold leading-snug text-neutral-900">
                            {many ? t(`groups.${category as WasteCategory}`) : tiles[0].label}
                          </span>
                          {p && (
                            <span className="text-caption !font-semibold leading-snug text-[#15803D] tabular-nums">
                              {t("pricePerKg", { min: p.min, max: p.max })}
                            </span>
                          )}
                          {many && (
                            <span className="mt-auto inline-flex items-center gap-1 rounded-full bg-[#EAF7F0] px-2.5 py-0.5 text-caption !font-semibold text-primary-800">
                              {t("kinds", { count: tiles.length })}
                              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {openGroup && (
                  <div className="mt-5 rounded-2xl border-2 border-[#147D64] bg-[#F4FBF7] p-4 sm:p-5">
                    <p className="text-body font-bold text-neutral-900">{t("whichKind", { item: t(`groups.${openGroup.category as WasteCategory}`) })}</p>
                    <p className="mt-1 text-body-sm text-neutral-600">{t("whichKindHint")}</p>
                    <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {openGroup.tiles.map((tile) => {
                        const kindOn = !!amounts[tile.key];
                        const kp = priceOf(tile);
                        return (
                          <li key={tile.key}>
                            <button
                              type="button"
                              aria-pressed={kindOn}
                              onClick={() => toggleItem(tile.key)}
                              className={cn(
                                "flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors",
                                kindOn ? "border-primary-700 bg-white shadow-sm" : "border-neutral-200 bg-white hover:border-primary-300",
                              )}
                            >
                              <span className="flex items-center gap-3">
                                <span
                                  className={cn(
                                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2",
                                    kindOn ? "border-primary-700 bg-primary-700 text-white" : "border-neutral-300",
                                  )}
                                >
                                  {kindOn && <Check className="h-4 w-4" aria-hidden="true" />}
                                </span>
                                <span className="text-body font-semibold text-neutral-900">{tile.label}</span>
                              </span>
                              {kp && (
                                <span className="shrink-0 text-caption font-bold tabular-nums text-[#15803D]">
                                  {t("pricePerKg", { min: kp.pricePerKgMin, max: kp.pricePerKgMax })}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>

              {selected.length > 0 && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {selected.map(({ key, category, label }) => (
                    <fieldset
                      key={key}
                      className="rounded-3xl border border-[#DFECE5] bg-gradient-to-br from-[#FFFFFF] via-[#F9FCFA] to-[#EEF8F3] p-5 shadow-sm"
                    >
                      <legend className="flex items-center gap-2 px-1 text-body font-bold text-neutral-900">
                        <MaterialCategorySticker category={category} className="h-8 w-9" />
                        <span>{t("howMuch", { item: label })}</span>
                      </legend>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {(["SMALL", "MEDIUM", "LARGE"] as Amount[]).map((a) => (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={amounts[key] === a}
                            onClick={() => setAmounts((prev) => ({ ...prev, [key]: a }))}
                            className={cn(
                              "flex min-h-[64px] flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-body-sm font-semibold transition-colors",
                              amounts[key] === a
                                ? "border-primary-700 bg-primary-700 text-white shadow-sm"
                                : "border-neutral-200 bg-white text-neutral-900 hover:border-primary-300",
                            )}
                          >
                            <span>{t(`amount.${a}`)}</span>
                            <span
                              className={cn(
                                "text-caption font-normal",
                                amounts[key] === a ? "text-white/90" : "text-neutral-500",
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
            </>
          )}

          {step === 2 && (
            <>
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className={`${portalType.sectionTitle} mb-3`}>{t("whichDay")}</h2>
                <WhenPicker value={when} onChange={setWhen} />
              </section>

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className={`${portalType.sectionTitle} mb-3`}>{t("where")}</h2>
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

              {needsCity && (
                <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <fieldset className="flex flex-col gap-2">
                    <legend className="font-heading text-h4 font-semibold text-neutral-900">{t("city.title")}</legend>
                    <span className="text-caption text-neutral-600">{t("city.hint")}</span>
                    <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(["DNCC", "DSCC", "UNSURE"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-pressed={city === c}
                          onClick={() => setCity(c)}
                          className={cn(
                            "min-h-[52px] rounded-xl border-2 px-3 text-body-sm font-semibold transition-colors",
                            city === c ? "border-primary-700 bg-primary-700 text-white" : "border-neutral-200 bg-white text-neutral-900 hover:border-primary-300",
                          )}
                        >
                          {t(`city.${c}`)}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </section>
              )}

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
                    {selected.map(({ key, label }) => `${label} (${t(`amount.${amounts[key]!}`)})`).join(", ")}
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
        <div className={cn("flex flex-col gap-5 lg:col-span-4", !showPhotos && "lg:sticky lg:top-24")}>
        <aside className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-3">
            <h2 className={portalType.sectionTitle}>
              {t("summaryPanel.title")}
            </h2>
            {selected.length > 0 && (
              <span className="rounded-full bg-primary-50 px-3 py-1 font-data text-caption font-semibold text-primary-800 border border-primary-200">
                {selected.length}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-4">
            {selected.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 px-4 py-3 text-body-sm text-neutral-600 leading-snug">
                {t("summaryPanel.empty")}
              </p>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-caption font-semibold uppercase tracking-wider text-neutral-500">
                    {t("summaryPanel.selectedItems")}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {selected.map(({ key, category, label }) => (
                      <li
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFECE5] bg-[#F6FBF8] px-3 py-2 text-body-sm"
                      >
                        <span className="flex items-center gap-2 font-semibold text-neutral-900">
                          <MaterialCategorySticker category={category} className="h-7 w-8" />
                          <span>{label}</span>
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-caption font-bold text-[#147D64] border border-[#CBEAD9]">
                          {t(`amount.${amounts[key]!}`)}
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

        {/* Photo help sits beside the categories it helps choose (step 1 only) */}
        {step === 1 && (
            <section className="rounded-3xl border border-[#DFECE5] bg-white p-4 sm:p-5 shadow-sm">
              {showPhotos ? (
                <WastePhotoUpload value={photos} onChange={setPhotos} />
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF7F0] text-[#147D64]">
                      <Camera className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-body-sm font-semibold text-neutral-900">{t("photoPrompt.title")}</p>
                      <p className="mt-0.5 text-caption leading-snug text-neutral-600">{t("summaryPanel.photosHint")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPhotos(true)}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-primary-200 bg-white px-5 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>{t("photoPrompt.button")}</span>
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
                    {aiState.status === "picked" &&
                      t("ai.picked", { item: items.filter((i) => aiState.keys?.includes(i.key)).map((i) => i.label).join(", ") })}
                    {aiState.status === "none" && t("ai.none")}
                    {aiState.status === "failed" && t("ai.failed")}
                  </span>
                </p>
              )}
              {/* Same helpline the call center answers: staff can book this pickup by phone. */}
              <p className="mt-4 flex items-center gap-2 border-t border-[#DFECE5] pt-3 text-caption leading-snug text-neutral-600">
                <PhoneCall className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                <span>
                  {t.rich("byPhone", {
                    phone: getSupportHotline(),
                    link: (chunks) => (
                      <a href={getSupportHotlineHref()} className="font-data font-semibold text-[#147D64] hover:underline">
                        {chunks}
                      </a>
                    ),
                  })}
                </span>
              </p>
            </section>
        )}
        </div>
      </div>

      {/* Mobile & Tablet Thumb-Friendly Floating Action Bar */}
      <div className="fixed inset-x-0 bottom-[88px] z-30 px-4 md:bottom-0 md:left-[212px] md:border-t md:border-neutral-200 md:bg-white/95 md:py-3 md:backdrop-blur lg:hidden">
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
