import { publicEnv } from "@/lib/env";

const UPLOAD_BASE_URL = publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "");

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral";

export function resolvePhotoUrl(path: string): string {
  return path.startsWith("http") ? path : `${UPLOAD_BASE_URL}${path}`;
}

export function getIntlLocale(locale: string): string {
  return locale === "bn" ? "bn-BD" : "en-US";
}

export function formatAdminNumber(value: number, locale: string, decimals = 0): string {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrencyBdt(value: number, locale: string, decimals = 0): string {
  return `৳${formatAdminNumber(value, locale, decimals)}`;
}

export function formatAdminDate(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export function formatAdminDateTime(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export function pickupStatusTone(status: string): StatusTone {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "CANCELLED":
      return "error";
    case "ASSIGNED":
    case "EN_ROUTE":
    case "ARRIVED":
      return "info";
    case "VERIFYING_WEIGHTS":
    case "PENDING":
      return "warning";
    default:
      return "neutral";
  }
}

export function complaintStatusTone(status: string): StatusTone {
  switch (status) {
    case "RESOLVED":
      return "success";
    case "IN_REVIEW":
      return "warning";
    case "OPEN":
      return "error";
    default:
      return "neutral";
  }
}

export function paymentStatusTone(status: string): StatusTone {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "FAILED":
      return "error";
    case "PENDING":
      return "warning";
    default:
      return "neutral";
  }
}

export function slaStatusTone(slaStatus: "OK" | "WARN" | "BREACH"): StatusTone {
  switch (slaStatus) {
    case "BREACH":
      return "error";
    case "WARN":
      return "warning";
    default:
      return "neutral";
  }
}

export function breakdownAgeMinutes(totalMinutes: number): {
  days: number;
  hours: number;
  minutes: number;
} {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const days = Math.floor(safe / (24 * 60));
  const remAfterDays = safe % (24 * 60);
  const hours = Math.floor(remAfterDays / 60);
  const minutes = remAfterDays % 60;
  return { days, hours, minutes };
}
