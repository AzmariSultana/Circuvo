"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type Day = 0 | 1 | 2;
export type Slot = "MORNING" | "NOON" | "AFTERNOON";
export interface When {
  day: Day | null;
  slot: Slot | null;
}

const SLOTS: Slot[] = ["MORNING", "NOON", "AFTERNOON"];
const SLOT_HOUR: Record<Slot, number> = { MORNING: 9, NOON: 13, AFTERNOON: 16 };
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** The instant for a day (0 = today, Dhaka calendar) and time-of-day slot. */
export function whenToDate(day: Day, slot: Slot): Date {
  const nowDhaka = new Date(Date.now() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(nowDhaka.getUTCFullYear(), nowDhaka.getUTCMonth(), nowDhaka.getUTCDate() + day, SLOT_HOUR[slot]) - DHAKA_OFFSET_MS);
}

/** A slot can be booked until 30 minutes before it starts. */
const slotOpen = (day: Day, slot: Slot) => whenToDate(day, slot).getTime() > Date.now() + 30 * 60 * 1000;

/** Day (আজ / কাল / পরশু) then time-of-day chips — no calendar, no typing. */
export function WhenPicker({ value, onChange }: { value: When; onChange: (v: When) => void }) {
  const t = useTranslations("sell");
  const { day, slot } = value;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {([0, 1, 2] as Day[]).map((d) => (
          <button
            key={d}
            type="button"
            disabled={!SLOTS.some((s) => slotOpen(d, s))}
            aria-pressed={day === d}
            onClick={() => onChange({ day: d, slot: slot && slotOpen(d, slot) ? slot : null })}
            className={cn(
              "min-h-[56px] rounded-lg border-2 text-[17px] font-semibold disabled:opacity-40",
              day === d ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white text-neutral-900",
            )}
          >
            {t(`day.${d}`)}
          </button>
        ))}
      </div>
      {day !== null && (
        <div className="grid grid-cols-3 gap-2">
          {SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={!slotOpen(day, s)}
              aria-pressed={slot === s}
              onClick={() => onChange({ day, slot: s })}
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
    </div>
  );
}

/** "কাল, সকাল"-style label for a stored pickup time (Dhaka). */
export function describeWhen(iso: string, t: (key: string) => string, locale: string): string {
  const at = new Date(iso);
  const dhaka = new Date(at.getTime() + DHAKA_OFFSET_MS);
  const today = new Date(Date.now() + DHAKA_OFFSET_MS);
  const dayDiff = Math.round(
    (Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), dhaka.getUTCDate()) - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / 86400000,
  );
  const dayText =
    dayDiff >= 0 && dayDiff <= 2
      ? t(`day.${dayDiff}`)
      : new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { day: "numeric", month: "long", timeZone: "Asia/Dhaka" }).format(at);
  const h = dhaka.getUTCHours();
  const slot: Slot = h < 12 ? "MORNING" : h < 15 ? "NOON" : "AFTERNOON";
  return `${dayText}, ${t(`slot.${slot}`)}`;
}
