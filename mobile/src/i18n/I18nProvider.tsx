import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getPreference, setPreference } from "@/lib/storage";

import bn from "./bn";
import en, { type Dictionary } from "./en";
import type { Locale } from "./locale";

const DICTIONARIES: Record<Locale, Dictionary> = { en, bn };

const STORAGE_KEY = "circuvo.locale";

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Bangla when the device is set to it, otherwise English. */
function deviceLocale(): Locale {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("bn") ? "bn" : "en";
  } catch {
    return "en";
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);

  useEffect(() => {
    void getPreference(STORAGE_KEY).then((saved) => {
      if (saved === "en" || saved === "bn") setLocaleState(saved);
    });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    void setPreference(STORAGE_KEY, next);
  }, []);

  const value = useMemo(() => ({ locale, t: DICTIONARIES[locale], setLocale }), [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n() must be used inside <I18nProvider>");
  return ctx;
}

/** Shorthand for the active dictionary. */
export function useT(): Dictionary {
  return useI18n().t;
}
