"use client";

import * as React from "react";
import { useLocale } from "next-intl";

/**
 * Inline two-language text for staff portals: `L("বাংলা", "English")`.
 * Stable per language, so it is safe in effect/callback dependency lists.
 * shortcut: copy lives in the component, not messages/*.json; move to next-intl keys if a third language is added.
 */
export function useL() {
  const bn = useLocale() === "bn";
  return React.useCallback((bnText: string, enText: string) => (bn ? bnText : enText), [bn]);
}
