import { DAY_MS, DHAKA_OFFSET_MS } from "./dhakaTime";

const CUID_LIKE_REGEX = /^c[a-z0-9]{20,40}$/i;
const SHORT_ORDER_CODE_REGEX = /^[a-z0-9]{6}$/i;
const PHONE_SEARCH_REGEX = /^\+?\d{4,15}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface ParsedSearchQuery {
  raw: string;
  exactId: string | null;
  shortOrderCode: string | null;
  strictOrderCodeOnly: boolean;
  phoneVariants: string[];
  textQuery: string | null;
}

/**
 * Generates normalized Bangladesh phone lookup prefixes (01..., +8801..., 8801...)
 * so queries hit the unique B-tree index on `User.phone`.
 */
export function buildPhoneSearchVariants(input: string): string[] {
  const stripped = input.replace(/[\s()-]/g, "");
  if (!PHONE_SEARCH_REGEX.test(stripped)) {
    return [];
  }

  const digits = stripped.startsWith("+") ? stripped.slice(1) : stripped;
  const variants = new Set<string>([stripped, digits]);

  if (digits.startsWith("880") && digits.length >= 5) {
    const local = `0${digits.slice(3)}`;
    variants.add(local);
    variants.add(`+${digits}`);
  } else if (digits.startsWith("01") && digits.length >= 4) {
    variants.add(`88${digits}`);
    variants.add(`+88${digits}`);
  } else if (digits.startsWith("1") && digits.length >= 4) {
    variants.add(`0${digits}`);
    variants.add(`880${digits}`);
    variants.add(`+880${digits}`);
  }

  return Array.from(variants);
}

/**
 * Classifies an admin search input into index-friendly lookup targets:
 * exact full CUID, 6-char order code (#MSF1SR), BD phone prefixes, or text.
 */
export function parseAdminSearchQuery(input: string): ParsedSearchQuery {
  const raw = input.trim();
  const hasOrderHash = raw.startsWith("#");
  const codeCandidate = hasOrderHash ? raw.slice(1).trim() : raw;

  const exactId = CUID_LIKE_REGEX.test(codeCandidate) ? codeCandidate.toLowerCase() : null;
  const shortOrderCode =
    !exactId && SHORT_ORDER_CODE_REGEX.test(codeCandidate) ? codeCandidate.toUpperCase() : null;
  const strictOrderCodeOnly = hasOrderHash && (exactId !== null || shortOrderCode !== null);

  const phoneVariants = strictOrderCodeOnly ? [] : buildPhoneSearchVariants(raw);
  const textQuery = strictOrderCodeOnly || raw.length === 0 ? null : raw;

  return {
    raw,
    exactId,
    shortOrderCode,
    strictOrderCodeOnly,
    phoneVariants,
    textQuery,
  };
}

/**
 * Converts inclusive YYYY-MM-DD strings (Dhaka calendar dates) into UTC
 * [gte, lt) bounds. Returns `invalid: true` if either date string is invalid
 * or if `dateFrom > dateTo`.
 */
export function parseDhakaDateBounds(
  dateFrom?: string,
  dateTo?: string,
): { gte?: Date; lt?: Date; invalid: boolean } {
  const parseDayStart = (value: string): Date | null => {
    const match = ISO_DATE_REGEX.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const wallUtcMs = Date.UTC(year, month - 1, day);
    const verify = new Date(wallUtcMs);
    if (
      verify.getUTCFullYear() !== year ||
      verify.getUTCMonth() !== month - 1 ||
      verify.getUTCDate() !== day
    ) {
      return null;
    }
    return new Date(wallUtcMs - DHAKA_OFFSET_MS);
  };

  let gte: Date | undefined;
  let lt: Date | undefined;

  if (dateFrom) {
    const start = parseDayStart(dateFrom);
    if (!start) return { invalid: true };
    gte = start;
  }

  if (dateTo) {
    const endDayStart = parseDayStart(dateTo);
    if (!endDayStart) return { invalid: true };
    lt = new Date(endDayStart.getTime() + DAY_MS);
  }

  if (gte && lt && gte.getTime() >= lt.getTime()) {
    return { invalid: true };
  }

  return { gte, lt, invalid: false };
}
