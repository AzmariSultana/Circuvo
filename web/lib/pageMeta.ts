import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

type Words = { title: string; description?: string };

/**
 * Page title and description in the visitor's language, so the browser tab and search snippet are
 * Bangla in Bangla mode. Use as: `export const generateMetadata = localizedMetadata({ en, bn }, extra)`.
 * `extra` holds anything language-independent (e.g. robots).
 */
export function localizedMetadata(words: { en: Words; bn: Words }, extra: Metadata = {}) {
  return async function generateMetadata(): Promise<Metadata> {
    const w = (await getLocale()) === "bn" ? words.bn : words.en;
    return { ...extra, title: w.title, ...(w.description ? { description: w.description } : {}) };
  };
}
