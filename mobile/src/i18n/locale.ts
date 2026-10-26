export type Locale = "en" | "bn";

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "bn", label: "বাংলা" },
];

/** BCP 47 tag for Intl date and number formatting. */
export function intlLocale(locale: Locale): string {
  // Bengali month and weekday names, Latin digits — figures stay legible in the mono ledger font.
  return locale === "bn" ? "bn-BD-u-nu-latn" : "en-GB";
}
