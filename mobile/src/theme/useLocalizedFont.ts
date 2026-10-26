import { useI18n } from "@/i18n/I18nProvider";

import { bengaliFonts } from "./tokens";

/** Maps a brand font family to its Bengali counterpart while the app is in Bangla. */
export function useLocalizedFont(): (family: string) => string {
  const { locale } = useI18n();
  return (family) => (locale === "bn" ? (bengaliFonts[family] ?? family) : family);
}
