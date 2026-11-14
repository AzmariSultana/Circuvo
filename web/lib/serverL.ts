import { getLocale } from "next-intl/server";

/** Server-component twin of useL(): `L("বাংলা", "English")` for the current request's language. */
export async function getServerL() {
  const bn = (await getLocale()) === "bn";
  return (bnText: string, enText: string) => (bn ? bnText : enText);
}
