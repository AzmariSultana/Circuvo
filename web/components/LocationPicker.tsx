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
  className?: string;
}

/**
 * Free location picking — no paid address API:
 *  1. "Use my location" reads the phone's GPS;
 *  2. the pin can be moved by tapping the map;
 *  3. the person writes house/road/landmark in their own words.
 * In Dhaka this is more accurate than address search, and costs nothing.
 */
export function LocationPicker({ value, onChange, radiusKm, hideAddressText, className }: LocationPickerProps) {
  const t = useTranslations("locationPicker");
  const [locating, setLocating] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);
  const [text, setText] = React.useState(value?.formattedAddress ?? "");
  const position = value ? { lat: value.latitude, lng: value.longitude } : null;

  const update = (pos: { lat: number; lng: number } | null, address = text) => {
    if (!pos) return onChange(null);
    onChange({ latitude: pos.lat, longitude: pos.lng, formattedAddress: address.trim() });
  };

  async function locateMe() {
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
      <button
        type="button"
        onClick={() => void locateMe()}
        disabled={locating}
        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-lg border-2 border-primary-600 bg-white px-4 text-[17px] font-semibold text-primary-800 hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-60"
      >
        <Icon icon={LocateFixed} size="md" aria-hidden />
        {locating ? t("locating") : position ? t("useMyLocationAgain") : t("useMyLocation")}
      </button>

      {gpsError && (
        <p role="alert" className="rounded-md bg-warning-50 p-3 text-[15px] text-warning-800">
          {gpsError}
        </p>
      )}

      <div>
        <p className="mb-1.5 text-[15px] text-neutral-700">{position ? t("pinHelpSet") : t("pinHelpEmpty")}</p>
        <Map
          center={position ?? DHAKA_CENTER}
          marker={position ? { ...position, label: "📍" } : undefined}
          zoom={position ? 16 : 12}
          circleRadiusMeters={radiusKm && position ? radiusKm * 1000 : undefined}
          onMapClick={(p) => update(p)}
          className="h-[240px] w-full"
        />
      </div>

      {!hideAddressText && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[16px] font-semibold text-neutral-900">{t("addressLabel")}</span>
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (position) update(position, e.target.value);
            }}
            rows={2}
            maxLength={300}
            placeholder={t("addressPlaceholder")}
            className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-[17px] text-neutral-900 placeholder:text-neutral-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
          />
          <span className="text-[14px] text-neutral-600">{t("addressHint")}</span>
        </label>
      )}
    </div>
  );
}
