"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, CircleCheck, Cpu, Newspaper, Package, Wine, Wrench, Milk, ChevronLeft, Camera } from "lucide-react";
import { Icon } from "@/components/Icon";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { WastePhotoUpload } from "@/components/WastePhotoUpload";
import { useAuth } from "@/lib/auth/AuthContext";
import { getMyProfile, updateMyProfile } from "@/lib/api/users";
import { createPickupRequest, getMarketPrices, type MarketPrice } from "@/lib/api/pickups";
import type { WasteCategory } from "@/lib/api/wasteAnalysis";
import { AuthApiError } from "@/lib/api/auth";
import { cn } from "@/lib/utils";
import { isValidBangladeshiPhoneNumber } from "@/lib/phoneNumber";

// Scrap a ভাঙারিওয়ালা actually buys. Food/organic waste and a separate "mixed" are left out on purpose.
const ITEMS: { category: WasteCategory; icon: typeof Newspaper }[] = [
  { category: "PAPER", icon: Newspaper },
  { category: "PLASTIC", icon: Milk },
  { category: "METAL", icon: Wrench },
  { category: "GLASS", icon: Wine },
  { category: "ELECTRONIC", icon: Cpu },
  { category: "OTHER", icon: Package },
];

type Amount = "SMALL" | "MEDIUM" | "LARGE";
// What "a little / some / a lot" means, in the units the server already estimates from.
const AMOUNT_QTY: Record<Amount, number> = { SMALL: 1, MEDIUM: 3, LARGE: 6 };
const unitFor = (c: WasteCategory) => (c === "ELECTRONIC" ? "pieces" : "bags");
// Same kg ranges the server uses (server/src/lib/weightEstimate.ts) — for the price preview only.
const kgRange = (c: WasteCategory, qty: number) => (c === "ELECTRONIC" ? [qty * 2, qty * 10] : [qty * 3, qty * 8]);

type Day = 0 | 1 | 2;
type Slot = "MORNING" | "NOON" | "AFTERNOON";
const SLOT_HOUR: Record<Slot, number> = { MORNING: 9, NOON: 13, AFTERNOON: 16 };
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** The instant for `hour`:00 Dhaka time, `day` days from today (Dhaka calendar). */
function dhakaSlot(day: Day, hour: number): Date {
  const nowDhaka = new Date(Date.now() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(nowDhaka.getUTCFullYear(), nowDhaka.getUTCMonth(), nowDhaka.getUTCDate() + day, hour) - DHAKA_OFFSET_MS);
}
const slotOpen = (day: Day, slot: Slot) => dhakaSlot(day, SLOT_HOUR[slot]).getTime() > Date.now() + 30 * 60 * 1000;

export default function SellPage() {
  const t = useTranslations("sell");
  const tCats = useTranslations("wasteCategories");
  const router = useRouter();
  const { user } = useAuth();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [amounts, setAmounts] = React.useState<Partial<Record<WasteCategory, Amount>>>({});
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [showPhotos, setShowPhotos] = React.useState(false);
  const [day, setDay] = React.useState<Day | null>(null);
  const [slot, setSlot] = React.useState<Slot | null>(null);
  const [savedPlace, setSavedPlace] = React.useState<PickedLocation | null>(null);
  const [changingPlace, setChangingPlace] = React.useState(false);
  const [place, setPlace] = React.useState<PickedLocation | null>(null);
  const [phone, setPhone] = React.useState("");
  const [needsPhone, setNeedsPhone] = React.useState(false);
  const [prices, setPrices] = React.useState<MarketPrice[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);

  // Saved address & phone: asked only the first time, then remembered.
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

  function goNext() {
    setError(null);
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

  async function submit() {
    if (!place || day === null || slot === null) return;
    setSubmitting(true);
    setError(null);
    try {
      // Remember phone and the address used, so next time step 2 is one tap.
      const changedPlace =
        !savedPlace || savedPlace.formattedAddress !== place.formattedAddress || savedPlace.latitude !== place.latitude;
      if (needsPhone || changedPlace) {
        await updateMyProfile({
          ...(needsPhone ? { phone: phone.replace(/[\s-]/g, "") } : {}),
          ...(changedPlace ? { formattedAddress: place.formattedAddress, latitude: place.latitude, longitude: place.longitude } : {}),
        });
      }
      await createPickupRequest({
        items: selected.map(({ category }) => ({ category, quantity: AMOUNT_QTY[amounts[category]!], quantityUnit: unitFor(category) })),
        pickupDate: dhakaSlot(day, SLOT_HOUR[slot]).toISOString(),
        formattedAddress: place.formattedAddress.trim(),
        latitude: place.latitude,
        longitude: place.longitude,
        photoUrls: photos,
      });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      const code = err instanceof AuthApiError ? err.code : "";
      setError(code === "TOO_MANY_OPEN_PICKUPS" ? t("errors.tooMany") : code === "RATE_LIMITED" ? t("errors.slowDown") : t("errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <main className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-5 px-4 py-12 text-center">
        <Icon icon={CircleCheck} size="xl" className="text-primary-600" aria-hidden />
        <h1 className="text-[26px] font-bold text-neutral-900">{t("done.title")}</h1>
        <p className="text-[18px] leading-relaxed text-neutral-700">{t("done.body")}</p>
        <Link href="/dashboard/pickups" className="flex min-h-[56px] w-full items-center justify-center rounded-lg bg-primary-700 px-6 text-[18px] font-semibold text-white hover:bg-primary-800">
          {t("done.see")}
        </Link>
        <Link href="/dashboard" className="text-[17px] font-medium text-primary-800 underline underline-offset-4">
          {t("done.home")}
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-col gap-5 px-4 pb-40 pt-6">
      <header className="flex items-center gap-3">
        {step > 1 ? (
          <button type="button" onClick={() => setStep((s) => (s - 1) as 1 | 2)} className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-neutral-100" aria-label={t("back")}>
            <Icon icon={ChevronLeft} size="md" aria-hidden />
          </button>
        ) : (
          <Link href="/dashboard" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-neutral-100" aria-label={t("back")}>
            <Icon icon={ChevronLeft} size="md" aria-hidden />
          </Link>
        )}
        <div>
          <p className="text-[15px] text-neutral-600">{t("stepOf", { step, total: 3 })}</p>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t(`title${step}`)}</h1>
        </div>
      </header>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {step === 1 && (
        <>
          <ul className="grid grid-cols-2 gap-3">
            {ITEMS.map(({ category, icon }) => {
              const on = !!amounts[category];
              const p = priceOf(category);
              return (
                <li key={category}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleItem(category)}
                    className={cn(
                      "relative flex min-h-[132px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 bg-white p-3 text-center",
                      on ? "border-primary-600 bg-primary-50" : "border-neutral-200 hover:border-primary-300",
                    )}
                  >
                    {on && <Icon icon={Check} size="sm" className="absolute right-2 top-2 text-primary-700" aria-hidden />}
                    <Icon icon={icon} size="xl" className={on ? "text-primary-700" : "text-neutral-700"} aria-hidden />
                    <span className="text-[18px] font-semibold text-neutral-900">{t(`items.${category}`)}</span>
                    {p && <span className="text-[14px] text-neutral-600">{t("pricePerKg", { min: p.pricePerKgMin, max: p.pricePerKgMax })}</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          {selected.map(({ category }) => (
            <fieldset key={category} className="rounded-xl border border-neutral-200 bg-white p-4">
              <legend className="px-1 text-[17px] font-semibold text-neutral-900">{t("howMuch", { item: t(`items.${category}`) })}</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["SMALL", "MEDIUM", "LARGE"] as Amount[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={amounts[category] === a}
                    onClick={() => setAmounts((prev) => ({ ...prev, [category]: a }))}
                    className={cn(
                      "flex min-h-[64px] flex-col items-center justify-center rounded-lg border-2 px-1 text-[16px] font-semibold",
                      amounts[category] === a ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white text-neutral-900",
                    )}
                  >
                    {t(`amount.${a}`)}
                    <span className={cn("text-[13px] font-normal", amounts[category] === a ? "text-white/90" : "text-neutral-600")}>
                      {t(`amountHint.${category === "ELECTRONIC" ? "pieces" : "bags"}.${a}`)}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}

          {selected.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              {showPhotos ? (
                <WastePhotoUpload value={photos} onChange={setPhotos} />
              ) : (
                <button type="button" onClick={() => setShowPhotos(true)} className="flex min-h-[48px] w-full items-center justify-center gap-2 text-[17px] font-semibold text-primary-800">
                  <Icon icon={Camera} size="md" aria-hidden />
                  {t("addPhotos")}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {step === 2 && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-[19px] font-semibold text-neutral-900">{t("whichDay")}</h2>
            <div className="grid grid-cols-3 gap-2">
              {([0, 1, 2] as Day[]).map((d) => {
                const anyOpen = (["MORNING", "NOON", "AFTERNOON"] as Slot[]).some((s) => slotOpen(d, s));
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={!anyOpen}
                    aria-pressed={day === d}
                    onClick={() => {
                      setDay(d);
                      if (slot && !slotOpen(d, slot)) setSlot(null);
                    }}
                    className={cn(
                      "min-h-[56px] rounded-lg border-2 text-[17px] font-semibold disabled:opacity-40",
                      day === d ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white text-neutral-900",
                    )}
                  >
                    {t(`day.${d}`)}
                  </button>
                );
              })}
            </div>
            {day !== null && (
              <div className="grid grid-cols-3 gap-2">
                {(["MORNING", "NOON", "AFTERNOON"] as Slot[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!slotOpen(day, s)}
                    aria-pressed={slot === s}
                    onClick={() => setSlot(s)}
                    className={cn(
                      "flex min-h-[64px] flex-col items-center justify-center rounded-lg border-2 text-[16px] font-semibold disabled:opacity-40",
                      slot === s ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white text-neutral-900",
                    )}
                  >
                    {t(`slot.${s}`)}
                    <span className={cn("text-[13px] font-normal", slot === s ? "text-white/90" : "text-neutral-600")}>{t(`slotHint.${s}`)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[19px] font-semibold text-neutral-900">{t("where")}</h2>
            {savedPlace && !changingPlace ? (
              <div className="flex flex-col gap-3 rounded-xl border-2 border-primary-600 bg-primary-50 p-4">
                <p className="text-[17px] leading-relaxed text-neutral-900">{savedPlace.formattedAddress}</p>
                <button type="button" onClick={() => setChangingPlace(true)} className="self-start text-[16px] font-semibold text-primary-800 underline underline-offset-4">
                  {t("otherAddress")}
                </button>
              </div>
            ) : (
              <LocationPicker value={place} onChange={setPlace} />
            )}
          </section>

          {needsPhone && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[19px] font-semibold text-neutral-900">{t("phone")}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="min-h-[56px] rounded-lg border border-neutral-300 bg-white px-4 text-[19px] tracking-wide focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              />
              <span className="text-[15px] text-neutral-600">{t("phoneHint")}</span>
            </label>
          )}
        </>
      )}

      {step === 3 && day !== null && slot !== null && place && (
        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5">
          <SummaryRow label={t("summary.items")}>
            {selected.map(({ category }) => `${t(`items.${category}`)} (${t(`amount.${amounts[category]!}`)})`).join(", ")}
          </SummaryRow>
          <SummaryRow label={t("summary.when")}>
            {t(`day.${day}`)}, {t(`slot.${slot}`)}
          </SummaryRow>
          <SummaryRow label={t("summary.where")}>{place.formattedAddress}</SummaryRow>
          {estimate.max > 0 && (
            <div className="rounded-lg bg-primary-50 p-4">
              <p className="text-[16px] text-neutral-700">{t("summary.estimate")}</p>
              <p className="text-[28px] font-bold text-primary-800">
                {taka(estimate.min)} – {taka(estimate.max)}
              </p>
              <p className="text-[14px] text-neutral-600">{t("summary.estimateNote")}</p>
            </div>
          )}
          <p className="text-[16px] leading-relaxed text-neutral-700">{t("summary.next")}</p>
        </section>
      )}

      {/* The one main action, always at the thumb, above the tab bar. */}
      <div className="fixed inset-x-0 bottom-[84px] z-30 px-4 md:static md:px-0">
        <div className="mx-auto max-w-[560px]">
          {step < 3 ? (
            <button type="button" onClick={goNext} className="min-h-[56px] w-full rounded-lg bg-primary-700 text-[19px] font-semibold text-white shadow-lg hover:bg-primary-800 md:shadow-none">
              {t("next")}
            </button>
          ) : (
            <button type="button" onClick={() => void submit()} disabled={submitting} className="min-h-[56px] w-full rounded-lg bg-primary-700 text-[19px] font-semibold text-white shadow-lg hover:bg-primary-800 disabled:opacity-60 md:shadow-none">
              {submitting ? t("sending") : t("submit")}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-neutral-100 pb-3 last:border-0">
      <span className="text-[15px] text-neutral-600">{label}</span>
      <span className="text-[18px] font-semibold leading-relaxed text-neutral-900">{children}</span>
    </div>
  );
}
