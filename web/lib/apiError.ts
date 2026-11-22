import { AuthApiError } from "./api/auth";

export interface ErrorTranslator {
  (key: string, values?: Record<string, string | number>): string;
  has?: (key: string) => boolean;
}

export interface StructuredApiError {
  code?: string;
  message?: string;
  params?: Record<string, string | number>;
}

const KNOWN_ERROR_CODES = new Set([
  "VALIDATION_REQUIRED",
  "VALIDATION_MIN_LENGTH",
  "VALIDATION_MAX_LENGTH",
  "VALIDATION_MIN_ITEMS",
  "VALIDATION_MAX_ITEMS",
  "VALIDATION_POSITIVE",
  "VALIDATION_MIN",
  "VALIDATION_MAX",
  "VALIDATION_INVALID_TYPE",
  "VALIDATION_INVALID_VALUE",
  "VALIDATION_INVALID_EMAIL",
  "VALIDATION_INVALID_URL",
  "VALIDATION_INVALID_DATETIME",
  "VALIDATION_INVALID_ID",
  "VALIDATION_FORMAT",
  "VALIDATION_UNRECOGNIZED_KEYS",
  "VALIDATION_ERROR",
  "PICKUP_DATE_PAST",
  "PICKUP_DATE_TOO_FAR",
  "DUPLICATE_CATEGORIES",
  "DUPLICATE_COLLECTORS",
  "INVALID_PHOTO_URL",
  "TOO_MANY_OPEN_PICKUPS",
  "WASTE_SCAN_NOT_FOUND",
  "COLLECTOR_UNAVAILABLE",
  "PICKUP_NOT_OPEN",
  "PICKUP_NOT_YET_CANCELLABLE",
  "OFFER_NOT_PENDING",
  "OFFER_ALREADY_EXISTS",
  "MISSING_CATEGORY_RATE",
  "COLLECTOR_NOT_VERIFIED",
  "COLLECTOR_SERVICE_AREA_MISSING",
  "CITY_CORPORATION_REQUIRED",
  "COLLECTOR_PROFILE_NOT_FOUND",
  "COLLECTOR_PHONE_REQUIRED",
  "LOCATION_ADDRESS_REQUIRED",
  "INVALID_STATUS_TRANSITION",
  "INVALID_STATUS",
  "INVALID_STATE",
  "INVALID_WEIGHT_CATEGORIES",
  "MAX_WEIGHT_ATTEMPTS",
  "NO_COLLECTOR",
  "ALREADY_RATED",
  "ALREADY_PAID",
  "PICKUP_NOT_COMPLETED",
  "NOTHING_TO_PAY",
  "PAYMENT_INIT_FAILED",
  "NOT_AWAITING_CONFIRMATION",
  "NOT_ELIGIBLE",
  "COMPLAINT_CLOSED",
  "ALREADY_REPLIED",
  "MESSAGING_NOT_ALLOWED",
  "PUSH_NOT_CONFIGURED",
  "AMBIGUOUS_ID",
  "REPORT_OTHER_PARTY_ONLY",
  "FILE_TOO_LARGE",
  "TOO_MANY_FILES",
  "UNSUPPORTED_FILE_TYPE",
  "FILE_REQUIRED",
  "PHOTO_UPLOAD_FAILED",
  "AVATAR_UPLOAD_FAILED",
  "SESSION_EXPIRED",
  "INVALID_CODE",
  "ALREADY_VERIFIED",
  "NO_EMAIL",
  "EMAIL_REQUIRED",
  "PHONE_REQUIRED",
  "CODE_COOLDOWN",
  "INVALID_CREDENTIALS",
  "OAUTH_ONLY_ACCOUNT",
  "ACCOUNT_BANNED",
  "ACCOUNT_NOT_APPROVED",
  "FINISH_ACTIVE_JOBS_FIRST",
  "PROFILE_UPDATE_PENDING",
  "ACCOUNT_EXISTS",
  "INVALID_REFERRAL_CODE",
  "PHONE_IN_USE",
  "EMAIL_IN_USE",
  "CURRENT_PASSWORD_REQUIRED",
  "INVALID_PASSWORD",
  "PASSWORD_REQUIRED",
  "PASSWORD_CHANGE_LOCKED",
  "PIN_LOCKED",
  "NO_CITY_ASSIGNED",
  "INVALID_PIN",
  "CURRENT_PIN_REQUIRED",
  "PIN_REQUIRED",
  "PIN_NOT_SUPPORTED_FOR_ROLE",
  "HANDOVER_CODE_REQUIRED",
  "HANDOVER_LOCKED",
  "INVALID_HANDOVER_CODE",
  "SCALE_PHOTOS_REQUIRED",
  "INVALID_SCALE_PHOTO_URL",
  "GEOCODING_NOT_CONFIGURED",
  "GEOCODING_FAILED",
  "OVERVIEW_SHARING_DISABLED",
  "WASTE_ANALYSIS_DISABLED",
  "TRENDS_SHARING_DISABLED",
  "COLLECTOR_DETAILS_DISABLED",
  "HANDOVERS_DISABLED",
  "REPORTS_SHARING_DISABLED",
  "RATE_LIMITED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL_ERROR",
  "UNKNOWN_ERROR",
]);

function extractStructuredError(err: unknown): StructuredApiError | null {
  if (!err || typeof err !== "object") return null;
  if (err instanceof AuthApiError) {
    return { code: err.code, message: err.message, params: err.params };
  }
  const obj = err as { code?: unknown; message?: unknown; params?: unknown; error?: unknown };
  if (typeof obj.code === "string") {
    return {
      code: obj.code,
      message: typeof obj.message === "string" ? obj.message : undefined,
      params:
        obj.params && typeof obj.params === "object"
          ? (obj.params as Record<string, string | number>)
          : undefined,
    };
  }
  if (obj.error && typeof obj.error === "object") {
    const nested = obj.error as { code?: unknown; message?: unknown; params?: unknown };
    if (typeof nested.code === "string") {
      return {
        code: nested.code,
        message: typeof nested.message === "string" ? nested.message : undefined,
        params:
          nested.params && typeof nested.params === "object"
            ? (nested.params as Record<string, string | number>)
            : undefined,
      };
    }
  }
  return null;
}

function hasKey(t: ErrorTranslator, key: string): boolean {
  return typeof t.has === "function" ? t.has(key) : false;
}

function resolveCategoryLabel(category: unknown, tFields: ErrorTranslator): string | undefined {
  if (typeof category !== "string" || !category) return undefined;
  const key = `categories.${category}`;
  if (hasKey(tFields, key)) {
    return tFields(key);
  }
  return category;
}

function resolveFieldLabel(
  rawField: unknown,
  categoryLabel: string | undefined,
  tFields: ErrorTranslator,
): string {
  const fieldKey = typeof rawField === "string" && rawField.length > 0 ? rawField : "input";

  if (fieldKey === "weight" && categoryLabel && hasKey(tFields, "weightWithCategory")) {
    return tFields("weightWithCategory", { category: categoryLabel });
  }
  if (fieldKey === "bidPerKg" && categoryLabel && hasKey(tFields, "bidPerKgWithCategory")) {
    return tFields("bidPerKgWithCategory", { category: categoryLabel });
  }
  if (hasKey(tFields, fieldKey)) {
    return tFields(fieldKey);
  }
  if (hasKey(tFields, "input")) {
    return tFields("input");
  }
  return "input";
}

function buildValues(
  params: Record<string, string | number> | undefined,
  tFields: ErrorTranslator,
): Record<string, string | number> {
  const category = resolveCategoryLabel(params?.category, tFields);
  const field = resolveFieldLabel(params?.field, category, tFields);
  const min = params?.min ?? 1;
  const max = params?.max ?? params?.maxMb ?? 0;
  const maxMb = params?.maxMb ?? params?.max ?? 5;
  const count = params?.count ?? 0;
  const retryAfterMinutes = params?.retryAfterMinutes ?? 15;
  const remainingAttempts = params?.remainingAttempts ?? 0;

  return {
    field,
    ...(category ? { category } : {}),
    min,
    max,
    maxMb,
    count,
    retryAfterMinutes,
    remainingAttempts,
  };
}

/**
 * Resolves a structured API error (`{ code, message, params }`) into a localized
 * message in the user's active language, falling back safely to `fallback`
 * whenever an error is unstructured or an unknown code arrives.
 */
export function resolveApiError(
  err: unknown,
  tErrors: ErrorTranslator,
  tFields: ErrorTranslator,
  fallback: string,
): string {
  const structured = extractStructuredError(err);
  if (!structured?.code) {
    return fallback;
  }

  const canTranslate =
    typeof tErrors.has === "function" ? tErrors.has(structured.code) : KNOWN_ERROR_CODES.has(structured.code);

  if (canTranslate) {
    return tErrors(structured.code, buildValues(structured.params, tFields));
  }

  return fallback;
}

/**
 * Resolves a Socket.IO `ack.error` or `pickup:error` payload using the same
 * `apiErrors` / `apiErrorFields` dictionaries.
 */
export function resolveSocketError(
  err: StructuredApiError | null | undefined,
  tErrors: ErrorTranslator,
  tFields: ErrorTranslator,
  fallback: string,
): string {
  return resolveApiError(err, tErrors, tFields, fallback);
}
