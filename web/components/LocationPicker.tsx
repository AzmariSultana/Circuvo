"use client";

import * as React from "react";
import { LocateFixed } from "lucide-react";
import { useTranslations } from "next-intl";
import { Map } from "@/components/Map";
import { Icon } from "@/components/Icon";
import { DHAKA_CENTER, getDeviceLocation } from "@/lib/geo";
import { cn } from "@/lib/utils";

export interface PickedLocation {
  latitude: number;
  longitude: number;
  /** What the person typed: house, road, area, a landmark. */
  formattedAddress: string;
}

interface LocationPickerProps {
  value: PickedLocation | null;
  onChange: (value: PickedLocation | null) => void;
  /** Collector service area: shows a coverage circle around the pin. */
  radiusKm?: number;
  /** Hide the address text box (when only the position matters). */
  hideAddressText?: boolean;
  /** Someone else's address (call center taking a phone order): no "use my location", wording about the caller. */
  forCaller?: boolean;
  /** Disable interactions (e.g. while pending admin approval). */
  disabled?: boolean;
  /** Portal accent styling. */
  accent?: "user" | "collector";
  className?: string;
}

/**
 * Free location picking without a paid address API:
 *  1. "Use my location" reads the phone's GPS;
 *  2. the pin can be moved by tapping the map;
 *  3. the person writes house/road/landmark in their own words.
 * In Dhaka this is more accurate than address search, and costs nothing.
 */
export function LocationPicker({
  value,
  onChange,
  radiusKm,
  hideAddressText,
  forCaller = false,
  disabled = false,
  accent = "user",
  className,
}: LocationPickerProps) {
  const t = useTranslations("locationPicker");
  const [locating, setLocating] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);
  const [text, setText] = React.useState(value?.formattedAddress ?? "");
  const position = value ? { lat: value.latitude, lng: value.longitude } : null;

  React.useEffect(() => {
    setText(value?.formattedAddress ?? "");
  }, [value?.formattedAddress]);

  const update = (pos: { lat: number; lng: number } | null, address = text) => {
    if (disabled) return;
    if (!pos) return onChange(null);
    onChange({ latitude: pos.lat, longitude: pos.lng, formattedAddress: address.trim() });
  };

  async function locateMe() {
    if (disabled) return;
    setLocating(true);
    setGpsError(null);
    try {
      update(await getDeviceLocation());
    } catch (err) {
      setGpsError(t((err as Error).message === "DENIED" ? "gpsDenied" : "gpsUnavailable"));
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {!forCaller && (
      <button
        type="button"
        onClick={() => void locateMe()}
        disabled={disabled || locating}
        className={cn(
          "flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border bg-white px-4 text-body-sm font-semibold focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60 transition-colors",
          accent === "collector"
            ? "border-role-collector-700 text-role-collector-700 hover:bg-role-collector-50 focus-visible:ring-role-collector-500"
            : "border-primary-700 text-primary-800 hover:bg-primary-50 focus-visible:ring-primary-500",
        )}
      >
        <Icon icon={LocateFixed} size="md" aria-hidden />
        {locating ? t("locating") : position ? t("useMyLocationAgain") : t("useMyLocation")}
      </button>
      )}

      {gpsError && (
        <p role="alert" className="rounded-xl bg-warning-50 p-3 text-[15px] text-warning-700 border border-warning-500/30">
          {gpsError}
        </p>
      )}

      <div className="rounded-2xl border border-[#DFECE5] bg-[#F7FCF9] p-3">
        <p className="mb-2 text-body-sm font-medium text-neutral-700">
          {forCaller ? (position ? t("caller.pinHelpSet") : t("caller.pinHelpEmpty")) : position ? t("pinHelpSet") : t("pinHelpEmpty")}
        </p>
        <Map
          center={position ?? DHAKA_CENTER}
          marker={position ? { ...position, label: "PIN" } : undefined}
          zoom={position ? 16 : 12}
          circleRadiusMeters={radiusKm && position ? radiusKm * 1000 : undefined}
          onMapClick={disabled ? undefined : (p) => update(p)}
          className={cn("h-[260px] w-full", disabled && "opacity-75 pointer-events-none")}
        />
      </div>

      {!hideAddressText && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[16px] font-semibold text-neutral-900">{forCaller ? t("caller.addressLabel") : t("addressLabel")}</span>
          <textarea
            value={text}
            disabled={disabled}
            onChange={(e) => {
              setText(e.target.value);
              if (position) update(position, e.target.value);
            }}
            rows={2}
            maxLength={300}
            placeholder={t("addressPlaceholder")}
            className={cn(
              "w-full rounded-xl border border-neutral-300 bg-white p-3 text-[17px] text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500",
              accent === "collector"
                ? "focus:border-role-collector-500 focus:ring-role-collector-200"
                : "focus:border-primary-500 focus:ring-primary-200",
            )}
          />
          <span className="text-[14px] text-neutral-600">{forCaller ? t("caller.addressHint") : accent === "collector" ? t("addressHintCollector") : t("addressHint")}</span>
        </label>
      )}
    </div>
  );
}
