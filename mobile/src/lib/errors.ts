import { z } from "zod";

import { ApiError } from "@/api/client";

/** A user-facing message for any thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError || err instanceof Error) return err.message;
  return "Something went wrong. Please try again.";
}

/** First validation message per field, for inline errors. */
export function fieldErrors<T extends z.ZodType>(schema: T, input: unknown): Partial<Record<string, string>> | null {
  const result = schema.safeParse(input);
  if (result.success) return null;
  const errors: Partial<Record<string, string>> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}
