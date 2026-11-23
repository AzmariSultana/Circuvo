"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LocationPicker, type PickedLocation } from "@/components/LocationPicker";
import { WhenPicker, whenToDate, type When } from "@/components/household/WhenPicker";
import { Badge, Field, Panel, PrimaryButton, SecondaryButton, Select, TextArea, TextInput } from "@/components/staff/StaffUI";
import { createPhoneOrder, lookupCaller, type CallerLookup } from "@/lib/api/admin";
import { getCatalog } from "@/lib/api/launch";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import { AMOUNT_QTY, groupTiles, sellTiles, tileName, unitFor, type Amount, type SellTile } from "@/lib/sellTiles";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const AMOUNTS: Amount[] = ["SMALL", "MEDIUM", "LARGE"];

/**
 * Takes an order from a caller (often someone without the app). Same items, amounts, times and
 * rules as the household sell page; the server creates a phone-only household if the number is new.
 */
export function PhoneOrderForm({ onPlaced }: { onPlaced: (message: string) => void }) {
  const L = useL();
  const bn = useLocale() === "bn";
  const tSell = useTranslations("sell");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [phone, setPhone] = React.useState("");
  const [looked, setLooked] = React.useState<{ phone: string; caller: CallerLookup | null } | null>(null);
  const [looking, setLooking] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [tiles, setTiles] = React.useState<SellTile[] | null>(null);
  const [amounts, setAmounts] = React.useState<Partial<Record<string, Amount>>>({});
  const [place, setPlace] = React.useState<PickedLocation | null>(null);
  const [city, setCity] = React.useState<"" | "DNCC" | "DSCC">("");
  const [when, setWhen] = React.useState<When>({ day: null, slot: null });
  const [notes, setNotes] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    getCatalog()
      .then((c) => setTiles(sellTiles(c)))
      .catch((e: unknown) => {
        setTiles([]);
        setError(resolveApiError(e, tErrors, tFields, L("জিনিসের তালিকা আনা যায়নি। পেজটি আবার লোড করুন।", "Couldn't load the list of materials. Reload the page.")));
      });
  }, [L, tErrors, tFields]);

  const lookup = async () => {
    setLooking(true);
    setError(null);
    try {
      const { caller } = await lookupCaller(phone.trim());
      setLooked({ phone: phone.trim(), caller });
      if (caller) {
        setFullName(caller.fullName);
        if (caller.formattedAddress && caller.latitude != null && caller.longitude != null) {
          setPlace({ formattedAddress: caller.formattedAddress, latitude: caller.latitude, longitude: caller.longitude });
        }
        setCity(caller.cityCorporation ?? "");
      }
    } catch (e) {
      setLooked(null);
      setError(resolveApiError(e, tErrors, tFields, L("নম্বরটি খোঁজা যায়নি।", "Couldn't look up that number.")));
    } finally {
      setLooking(false);
    }
  };

  const familyLabel = (c: string) => tSell(`items.${c}`);
  const chosen = (tiles ?? []).filter((t) => amounts[t.key]);
  const lookedUpThisNumber = looked?.phone === phone.trim();
  const valid =
    lookedUpThisNumber &&
    !looked?.caller?.isBanned &&
    fullName.trim().length >= 2 &&
    chosen.length > 0 &&
    !!place &&
    place.formattedAddress.trim().length >= 5 &&
    when.day !== null &&
    when.slot !== null &&
    consent;

  const submit = async () => {
    if (!valid || !place || when.day === null || when.slot === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await createPhoneOrder({
        phone: phone.trim(),
        fullName: fullName.trim(),
        consent: true,
        order: {
          items: chosen.map((t) => ({
            category: t.category,
            ...(t.key !== t.category ? { materialKey: t.key } : {}),
            quantity: AMOUNT_QTY[amounts[t.key]!],
            quantityUnit: unitFor(t.category),
          })),
          pickupDate: whenToDate(when.day, when.slot).toISOString(),
          formattedAddress: place.formattedAddress.trim(),
          latitude: place.latitude,
          longitude: place.longitude,
          ...(looked?.caller?.placeId && looked.caller.formattedAddress === place.formattedAddress ? { placeId: looked.caller.placeId } : {}),
          ...(city ? { cityCorporation: city } : {}),
          ...(notes.trim() ? { wasteDescription: notes.trim() } : {}),
        },
      });
      onPlaced(
        L(
          `${orderNumber(res.pickupId)} অর্ডার নেওয়া হয়েছে।${res.createdAccount ? " নতুন কলারের জন্য শুধু ফোন নম্বর দিয়ে একটি অ্যাকাউন্ট খোলা হয়েছে।" : ""} কালেক্টররা দাম দিলে অর্ডারটি এই তালিকায় আসবে, তখন কলারকে ফোন করে দাম জানিয়ে দিন।`,
          `Order ${orderNumber(res.pickupId)} placed.${res.createdAccount ? " A phone-only account was created for this new caller." : ""} When collectors send offers it appears in the queue; call the caller with the prices then.`,
        ),
      );
    } catch (e) {
      setError(resolveApiError(e, tErrors, tFields, L("অর্ডারটি নেওয়া যায়নি।", "Couldn't place the order.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {error && <ErrorBanner>{error}</ErrorBanner>}

      <Panel title={L("১. কে ফোন করেছেন", "1. Who is calling")}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1">
              <Field label={L("মোবাইল নম্বর", "Mobile number")}>
                <TextInput
                  id="cc-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  maxLength={20}
                  onChange={(e) => setPhone(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && phone.trim() && void lookup()}
                />
              </Field>
            </div>
            <SecondaryButton disabled={!phone.trim() || looking} onClick={() => void lookup()}>
              {looking ? L("খোঁজা হচ্ছে…", "Looking up…") : L("খুঁজুন", "Look up")}
            </SecondaryButton>
          </div>
          {lookedUpThisNumber &&
            (looked?.caller ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-neutral-50 p-3 text-[14px]">
                <span className="font-semibold">{looked.caller.fullName}</span>
                <Badge tone={looked.caller.hasAppAccess ? "green" : "blue"}>
                  {looked.caller.hasAppAccess ? L("অ্যাপ ব্যবহার করেন", "Uses the app") : L("শুধু ফোনে", "Phone only")}
                </Badge>
                {looked.caller.openPickups > 0 && (
                  <Badge tone="amber">{L(`${looked.caller.openPickups}টি চলমান অর্ডার`, `${looked.caller.openPickups} open orders`)}</Badge>
                )}
                {looked.caller.isBanned && <Badge tone="red">{L("নিষিদ্ধ অ্যাকাউন্ট", "Banned account")}</Badge>}
              </div>
            ) : (
              <p className="rounded-xl bg-neutral-50 p-3 text-[14px] text-neutral-700">
                {L("নতুন কলার। অর্ডার দিলে এই নম্বরে শুধু ফোনের একটি অ্যাকাউন্ট খোলা হবে।", "New caller. Placing the order creates a phone-only account for this number.")}
              </p>
            ))}
          <Field label={L("নাম", "Name")}>
            <TextInput id="cc-name" value={fullName} maxLength={120} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel title={L("২. কী বিক্রি করবেন", "2. What they're selling")}>
        {!tiles ? (
          <p className="text-neutral-600">{L("আনা হচ্ছে…", "Loading…")}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {groupTiles(tiles).map(({ category, tiles: kinds }) => (
              <div key={category} className="flex flex-col gap-2">
                {kinds.length > 1 && <p className="text-[13px] font-semibold uppercase tracking-wide text-neutral-500">{tSell(`groups.${category}`)}</p>}
                {kinds.map((tile) => (
                  <div key={tile.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900">{tileName(tile, familyLabel, bn)}</p>
                      <p className="text-[13px] text-neutral-600">
                        {tSell("pricePerKg", { min: tile.pricePerKgMin, max: tile.pricePerKgMax })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1" role="group" aria-label={tileName(tile, familyLabel, bn)}>
                      <button
                        type="button"
                        aria-pressed={!amounts[tile.key]}
                        onClick={() => setAmounts((a) => ({ ...a, [tile.key]: undefined }))}
                        className={cn("min-h-[40px] rounded-lg border px-3 text-[14px]", !amounts[tile.key] ? "border-neutral-700 bg-neutral-700 text-white" : "border-neutral-300 bg-white")}
                      >
                        {L("নেই", "None")}
                      </button>
                      {AMOUNTS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          aria-pressed={amounts[tile.key] === a}
                          onClick={() => setAmounts((x) => ({ ...x, [tile.key]: a }))}
                          className={cn(
                            "min-h-[40px] rounded-lg border px-3 text-[14px]",
                            amounts[tile.key] === a ? "border-primary-700 bg-primary-700 text-white" : "border-neutral-300 bg-white",
                          )}
                        >
                          {tSell(`amount.${a}`)}
                          <span className="ml-1 opacity-80">({tSell(`amountHint.${unitFor(tile.category)}.${a}`)})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title={L("৩. কোথায় ও কখন", "3. Where and when")}>
        <div className="flex flex-col gap-4">
          <p className="text-[14px] text-neutral-600">
            {L(
              "বাড়ি, রোড, এলাকা ও কাছের পরিচিত জায়গা লিখুন, আর মানচিত্রে পিনটি সঠিক জায়গায় রাখুন।",
              "Write the house, road, area and a nearby landmark, and put the map pin in the right place.",
            )}
          </p>
          <LocationPicker value={place} onChange={setPlace} forCaller />
          <Field label={L("সিটি কর্পোরেশন", "City corporation")}>
            <Select id="cc-city" value={city} onChange={(e) => setCity(e.target.value as "" | "DNCC" | "DSCC")}>
              <option value="">{L("জানা নেই (ঠিকানা থেকে বোঝা হবে)", "Not sure (worked out from the address)")}</option>
              <option value="DNCC">{L("ঢাকা উত্তর (DNCC)", "Dhaka North (DNCC)")}</option>
              <option value="DSCC">{L("ঢাকা দক্ষিণ (DSCC)", "Dhaka South (DSCC)")}</option>
            </Select>
          </Field>
          <WhenPicker value={when} onChange={setWhen} />
          <Field label={L("নোট (ইচ্ছা হলে)", "Notes (optional)")} hint={L("যেমন: গেটে ফোন করবেন, ৩ তলা।", "For example: call at the gate, 3rd floor.")}>
            <TextArea id="cc-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-col gap-4">
          <label className="flex items-start gap-2 text-[15px]">
            <input id="cc-consent" type="checkbox" className="mt-1 h-5 w-5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              {L(
                "কলার রাজি হয়েছেন যে সার্কুভো তাঁর হয়ে এই অর্ডার দেবে এবং তাঁর নাম, নম্বর ও ঠিকানা কালেক্টরের সাথে শেয়ার করবে।",
                "The caller agreed that Circuvo places this order for them and shares their name, number and address with the collector.",
              )}
            </span>
          </label>
          {!lookedUpThisNumber && phone.trim() && (
            <p className="text-[14px] text-warning-800">{L("অর্ডার দেওয়ার আগে নম্বরটি খুঁজে দেখুন।", "Look up the number before placing the order.")}</p>
          )}
          <div>
            <PrimaryButton disabled={!valid || busy} onClick={() => void submit()}>
              {busy ? L("দেওয়া হচ্ছে…", "Placing…") : L("অর্ডার দিন", "Place order")}
            </PrimaryButton>
          </div>
        </div>
      </Panel>
    </div>
  );
}
