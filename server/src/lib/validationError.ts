import type { Response } from "express";
import type { ZodError } from "zod";
import { sendError, type ErrorParams } from "./apiResponse";

export interface FormattedValidationError {
  code: string;
  message: string;
  params: ErrorParams;
}

type RawIssue = {
  code?: string;
  path?: readonly PropertyKey[];
  message?: string;
  origin?: string;
  minimum?: number;
  maximum?: number;
  inclusive?: boolean;
  format?: string;
};

function extractFieldAndCategory(path: readonly PropertyKey[] | undefined): {
  field: string;
  category?: string;
} {
  if (!path || path.length === 0) return { field: "input" };
  const parts = path.filter((p): p is string => typeof p === "string");
  if (parts.length === 0) return { field: "input" };
  if (parts[0] === "weights" && parts[1]) {
    return { field: "weight", category: parts[1] };
  }
  if (parts[0] === "bidAmountsPerKg" && parts[1]) {
    return { field: "bidPerKg", category: parts[1] };
  }
  return { field: parts[parts.length - 1] };
}

function isMissingRequiredIssue(issue: RawIssue): boolean {
  const msg = issue.message ?? "";
  return (
    msg === "Required" ||
    msg.endsWith(" is required") ||
    msg.includes("received undefined")
  );
}

/**
 * Converts the first Zod validation issue into a machine-readable `code` +
 * structured `params` so web/mobile clients can render localized native error
 * messages without parsing English validation strings.
 */
export function formatZodError(err: ZodError): FormattedValidationError {
  const issue = (err.issues[0] ?? {}) as RawIssue;
  const fallbackMessage = issue.message ?? "Invalid input";
  const { field, category } = extractFieldAndCategory(issue.path);
  const baseParams: ErrorParams = category ? { field, category } : { field };

  switch (issue.code) {
    case "too_small": {
      const min = typeof issue.minimum === "number" ? issue.minimum : 1;
      if (issue.origin === "string") {
        if (min <= 1) {
          return { code: "VALIDATION_REQUIRED", message: fallbackMessage, params: baseParams };
        }
        return {
          code: "VALIDATION_MIN_LENGTH",
          message: fallbackMessage,
          params: { ...baseParams, min },
        };
      }
      if (issue.origin === "array" || issue.origin === "set") {
        return {
          code: "VALIDATION_MIN_ITEMS",
          message: fallbackMessage,
          params: { ...baseParams, min },
        };
      }
      if (min === 0 && issue.inclusive === false) {
        return {
          code: "VALIDATION_POSITIVE",
          message: fallbackMessage,
          params: baseParams,
        };
      }
      return {
        code: "VALIDATION_MIN",
        message: fallbackMessage,
        params: { ...baseParams, min },
      };
    }

    case "too_big": {
      const max = typeof issue.maximum === "number" ? issue.maximum : 0;
      if (issue.origin === "string") {
        return {
          code: "VALIDATION_MAX_LENGTH",
          message: fallbackMessage,
          params: { ...baseParams, max },
        };
      }
      if (issue.origin === "array" || issue.origin === "set") {
        return {
          code: "VALIDATION_MAX_ITEMS",
          message: fallbackMessage,
          params: { ...baseParams, max },
        };
      }
      return {
        code: "VALIDATION_MAX",
        message: fallbackMessage,
        params: { ...baseParams, max },
      };
    }

    case "invalid_type": {
      if (isMissingRequiredIssue(issue)) {
        return { code: "VALIDATION_REQUIRED", message: fallbackMessage, params: baseParams };
      }
      return { code: "VALIDATION_INVALID_TYPE", message: fallbackMessage, params: baseParams };
    }

    case "invalid_value": {
      return { code: "VALIDATION_INVALID_VALUE", message: fallbackMessage, params: baseParams };
    }

    case "invalid_format": {
      if (issue.format === "email") {
        return { code: "VALIDATION_INVALID_EMAIL", message: fallbackMessage, params: baseParams };
      }
      if (issue.format === "url") {
        return { code: "VALIDATION_INVALID_URL", message: fallbackMessage, params: baseParams };
      }
      if (issue.format === "datetime") {
        return { code: "VALIDATION_INVALID_DATETIME", message: fallbackMessage, params: baseParams };
      }
      if (issue.format === "cuid") {
        return { code: "VALIDATION_INVALID_ID", message: fallbackMessage, params: baseParams };
      }
      return { code: "VALIDATION_FORMAT", message: fallbackMessage, params: baseParams };
    }

    case "unrecognized_keys": {
      return { code: "VALIDATION_UNRECOGNIZED_KEYS", message: fallbackMessage, params: baseParams };
    }

    case "custom": {
      if (fallbackMessage.includes("cannot be in the past")) {
        return { code: "PICKUP_DATE_PAST", message: fallbackMessage, params: { field: "pickupDate" } };
      }
      if (fallbackMessage.includes("must be within")) {
        const match = /(\d+)/.exec(fallbackMessage);
        const max = match ? Number(match[1]) : 60;
        return {
          code: "PICKUP_DATE_TOO_FAR",
          message: fallbackMessage,
          params: { field: "pickupDate", max },
        };
      }
      if (fallbackMessage.includes("Duplicate categories")) {
        return { code: "DUPLICATE_CATEGORIES", message: fallbackMessage, params: { field: "items" } };
      }
      if (fallbackMessage.includes("Duplicate collector")) {
        return {
          code: "DUPLICATE_COLLECTORS",
          message: fallbackMessage,
          params: { field: "preferredCollectorIds" },
        };
      }
      if (fallbackMessage.includes("customReason is required")) {
        return { code: "VALIDATION_REQUIRED", message: fallbackMessage, params: { field: "customReason" } };
      }
      if (fallbackMessage.includes("uploaded through Circuvo")) {
        return { code: "INVALID_PHOTO_URL", message: fallbackMessage, params: { field: "photoUrls" } };
      }
      return { code: "VALIDATION_ERROR", message: fallbackMessage, params: baseParams };
    }

    default:
      return { code: "VALIDATION_ERROR", message: fallbackMessage, params: baseParams };
  }
}

export function sendValidationError(res: Response, err: ZodError) {
  const formatted = formatZodError(err);
  return sendError(res, 400, formatted.code, formatted.message, formatted.params);
}
