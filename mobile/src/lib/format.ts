import type { Dictionary } from "@/i18n/en";
import { intlLocale, type Locale } from "@/i18n/locale";

/**
 * Display formatters. Dates render in Dhaka time, matching the server's scheduling.
 * Locale-dependent ones take the locale explicitly; components get them pre-bound
 * from `useFormat()` so a language switch re-renders them.
 */

export const TIME_ZONE = "Asia/Dhaka";

export function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
}

export function formatShortDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { weekday: "short", day: "numeric", month: "short", timeZone: TIME_ZONE });
}

export function formatTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });
}

/** One date part (day, month or weekday) in Dhaka time, e.g. for the ledger date blocks. */
export function formatDatePart(date: Date, part: "day" | "month" | "weekday", locale: Locale): string {
  const options: Intl.DateTimeFormatOptions =
    part === "day" ? { day: "2-digit" } : part === "month" ? { month: "short" } : { weekday: "short" };
  return new Intl.DateTimeFormat(intlLocale(locale), { ...options, timeZone: TIME_ZONE }).format(date);
}

export function formatRelative(iso: string, locale: Locale, t: Dictionary): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t.time.justNow;
  if (minutes < 60) return t.time.minutesAgo(minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t.time.hoursAgo(hours);
  const days = Math.round(hours / 24);
  if (days < 7) return t.time.daysAgo(days);
  return formatDate(iso, locale);
}

export function formatKg(kg: number, t: Dictionary): string {
  return t.common.kg(kg.toLocaleString("en-US", { maximumFractionDigits: 1 }));
}

export function formatBdt(amount: number): string {
  // Whole taka stay whole; anything with paisa shows both digits (৳148.80, not ৳148.8).
  const digits = Number.isInteger(Math.round(amount * 100) / 100) ? 0 : 2;
  return `৳${amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function formatPoints(points: number): string {
  return points.toLocaleString("en-US");
}
