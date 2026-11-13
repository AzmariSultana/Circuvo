import { randomBytes } from "node:crypto";

export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 15 * 60 * 1000;
export const PIN_MAX_LOCKOUT_MS = 24 * 60 * 60 * 1000;

const BANGLA_DIGIT_OFFSET = "০".charCodeAt(0);
const ASCII_ZERO = "0".charCodeAt(0);
const BD_LOCAL_PHONE_REGEX = /^01[3-9]\d{8}$/;
const GENERAL_PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const PIN_REGEX = /^\d{4}$/;

/** Converts Unicode Bangla digits (০-৯) to ASCII digits (0-9). */
export function normalizeDigits(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code >= BANGLA_DIGIT_OFFSET && code <= BANGLA_DIGIT_OFFSET + 9) {
      out += String.fromCharCode(ASCII_ZERO + (code - BANGLA_DIGIT_OFFSET));
    } else {
      out += raw[i];
    }
  }
  return out;
}

/** Normalizes any Bangladesh mobile input (+8801..., 8801..., 1..., 01..., including Bangla digits) to `01XXXXXXXXX`. */
export function normalizeBdPhone(raw: string): string | null {
  const cleaned = normalizeDigits(raw).replace(/[\s()-]/g, "").trim();
  if (!cleaned) return null;

  let candidate = cleaned;
  if (candidate.startsWith("+880")) {
    candidate = candidate.slice(3);
  } else if (candidate.startsWith("880")) {
    candidate = candidate.slice(2);
  } else if (candidate.startsWith("+")) {
    return null;
  }

  if (/^1[3-9]\d{8}$/.test(candidate)) {
    candidate = `0${candidate}`;
  }

  return BD_LOCAL_PHONE_REGEX.test(candidate) ? candidate : null;
}

/** Returns DB lookup variants so normalized `01...` still matches legacy `+8801...` / `8801...` rows. */
export function buildPhoneLookupVariants(raw: string): string[] {
  const bdPhone = normalizeBdPhone(raw);
  if (bdPhone) {
    return [bdPhone, `+88${bdPhone}`, `88${bdPhone}`];
  }

  const cleaned = normalizeDigits(raw).replace(/[\s()-]/g, "").trim();
  if (!GENERAL_PHONE_REGEX.test(cleaned)) {
    return [];
  }

  const withoutPlus = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  return Array.from(new Set([cleaned, withoutPlus]));
}

export function normalizePin(raw: string): string {
  return normalizeDigits(raw).trim();
}

export function isValidPin(raw: string): boolean {
  return PIN_REGEX.test(normalizePin(raw));
}

export function isPinLocked(
  pinLockedUntil: Date | null | undefined,
  nowMs: number = Date.now(),
): { locked: boolean; retryAfterMinutes: number } {
  if (!pinLockedUntil || pinLockedUntil.getTime() <= nowMs) {
    return { locked: false, retryAfterMinutes: 0 };
  }
  return {
    locked: true,
    retryAfterMinutes: Math.max(1, Math.ceil((pinLockedUntil.getTime() - nowMs) / 60_000)),
  };
}

/**
 * Failures keep counting until a successful sign-in. Every MAX_PIN_ATTEMPTS-th
 * failure locks the PIN, doubling each time (15 min, 30 min, 1 h … 24 h), so a
 * 4-digit PIN can't be walked through by waiting out short locks.
 */
export function computeNextPinFailureState(
  currentFailedAttempts: number,
  nowMs: number = Date.now(),
): {
  failedPinAttempts: number;
  pinLockedUntil: Date | null;
  justLocked: boolean;
  lockMinutes: number;
  remainingAttempts: number;
} {
  const nextAttempts = Math.max(0, currentFailedAttempts) + 1;
  if (nextAttempts % MAX_PIN_ATTEMPTS === 0) {
    const round = nextAttempts / MAX_PIN_ATTEMPTS;
    const lockMs = Math.min(PIN_LOCKOUT_MS * 2 ** (round - 1), PIN_MAX_LOCKOUT_MS);
    return {
      failedPinAttempts: nextAttempts,
      pinLockedUntil: new Date(nowMs + lockMs),
      justLocked: true,
      lockMinutes: lockMs / 60_000,
      remainingAttempts: 0,
    };
  }
  return {
    failedPinAttempts: nextAttempts,
    pinLockedUntil: null,
    justLocked: false,
    lockMinutes: 0,
    remainingAttempts: MAX_PIN_ATTEMPTS - (nextAttempts % MAX_PIN_ATTEMPTS),
  };
}

/** Normalizes auth rate-limit identifiers so phone format variants share one bucket. */
export function normalizeAccountRateLimitKey(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const bdPhone = normalizeBdPhone(trimmed);
  if (bdPhone) return bdPhone;

  return normalizeDigits(trimmed).toLowerCase();
}

export function generatePinDummySecret(): string {
  return randomBytes(16).toString("hex");
}
