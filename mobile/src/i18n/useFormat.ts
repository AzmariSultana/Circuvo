import { useMemo } from "react";

import {
  formatDate,
  formatDatePart,
  formatKg,
  formatRelative,
  formatShortDate,
  formatTime,
} from "@/lib/format";

import { useI18n } from "./I18nProvider";

/** Locale-bound formatters; the object changes with the language, so dependents re-render. */
export function useFormat() {
  const { locale, t } = useI18n();
  return useMemo(
    () => ({
      date: (iso: string) => formatDate(iso, locale),
      shortDate: (iso: string) => formatShortDate(iso, locale),
      time: (iso: string) => formatTime(iso, locale),
      datePart: (date: Date, part: "day" | "month" | "weekday") => formatDatePart(date, part, locale),
      relative: (iso: string) => formatRelative(iso, locale, t),
      kg: (value: number) => formatKg(value, t),
    }),
    [locale, t],
  );
}
