import { randomInt, timingSafeEqual } from "node:crypto";
import type { PickupStatus, Role } from "@prisma/client";
import { normalizeDigits } from "./pinAuth";

export const MAX_HANDOVER_ATTEMPTS = 5;

const HANDOVER_CODE_REGEX = /^\d{4}$/;

const COLLECTOR_REDACTED_STATUSES: ReadonlySet<PickupStatus> = new Set([
  "PENDING",
  "COMPLETED",
  "CANCELLED",
]);

/** Generates a 4-digit numeric code (0000-9999) verified face-to-face at the door. */
export function generateHandoverCode(): string {
  return randomInt(0, 10_000).toString().padStart(4, "0");
}

export function normalizeHandoverCode(raw: string): string {
  return normalizeDigits(raw).trim();
}

export function isHandoverCodeMatch(expected: string | null | undefined, candidate: string): boolean {
  if (!expected || !HANDOVER_CODE_REGEX.test(expected)) return false;
  const normalized = normalizeHandoverCode(candidate);
  if (!HANDOVER_CODE_REGEX.test(normalized)) return false;
  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(normalized, "utf8"));
}

/**
 * Extracts a general neighborhood/city label from an address when no explicit
 * `serviceArea` was saved, stripping specific house/holding/flat prefixes so
 * collectors only see the broader neighborhood before acceptance and after
 * completion.
 */
export function deriveGeneralArea(
  formattedAddress: string | null | undefined,
  explicitServiceArea?: string | null,
): string | null {
  const cleanedExplicit = explicitServiceArea?.trim();
  if (cleanedExplicit) {
    return cleanedExplicit.slice(0, 120);
  }
  const raw = formattedAddress?.trim();
  if (!raw) return null;

  const segments = raw
    .split(/[,।\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !/^\d{4}$/.test(part));

  if (segments.length === 0) return null;
  if (segments.length === 1) {
    return segments[0].slice(0, 120);
  }

  // Drop the leading house/plot/road segment and keep at most the last 2 area segments.
  const withoutStreet = segments.slice(1);
  const tail = withoutStreet.slice(-2).join(", ");
  return (tail || segments[segments.length - 1]).slice(0, 120);
}

export interface PickupPrivacyFlags {
  /** Whether household sees the secret 4-digit handover code. */
  exposeHandoverCode: boolean;
  /** Whether street address, exact GPS, placeId, and household phone must be hidden. */
  redactHouseholdLocationAndPhone: boolean;
}

export function getPickupPrivacyFlags(params: {
  status: PickupStatus;
  viewerUserId?: string;
  viewerRole?: Role;
  requesterId?: string;
}): PickupPrivacyFlags {
  const isAdmin = params.viewerRole === "ADMIN";
  const isRequester =
    Boolean(params.viewerUserId && params.requesterId && params.viewerUserId === params.requesterId) ||
    params.viewerRole === "USER";

  const exposeHandoverCode = isRequester || isAdmin;
  const redactHouseholdLocationAndPhone =
    !isRequester && !isAdmin && COLLECTOR_REDACTED_STATUSES.has(params.status);

  return {
    exposeHandoverCode,
    redactHouseholdLocationAndPhone,
  };
}

export function validateScalePhotos(params: {
  expectedCategories: readonly string[];
  scalePhotos: Record<string, string | undefined> | undefined;
  cloudinaryCloudName: string;
}):
  | { ok: true; sanitized: Record<string, string> }
  | { ok: false; code: string; message: string } {
  const { expectedCategories, scalePhotos, cloudinaryCloudName } = params;
  const allowedPrefix = cloudinaryCloudName
    ? `https://res.cloudinary.com/${cloudinaryCloudName}/`
    : "https://res.cloudinary.com/";

  if (!scalePhotos || typeof scalePhotos !== "object") {
    return {
      ok: false,
      code: "SCALE_PHOTOS_REQUIRED",
      message: "Take a photo of the scale reading for each waste category.",
    };
  }

  const sanitized: Record<string, string> = {};
  for (const category of expectedCategories) {
    const rawUrl = scalePhotos[category];
    if (typeof rawUrl !== "string" || !rawUrl.trim()) {
      return {
        ok: false,
        code: "SCALE_PHOTOS_REQUIRED",
        message: "Take a photo of the scale reading for each waste category.",
      };
    }
    const trimmed = rawUrl.trim();
    if (trimmed.length > 500 || !trimmed.startsWith(allowedPrefix)) {
      return {
        ok: false,
        code: "INVALID_SCALE_PHOTO_URL",
        message: "Scale proof photos must be uploaded through Circuvo.",
      };
    }
    sanitized[category] = trimmed;
  }

  return { ok: true, sanitized };
}
