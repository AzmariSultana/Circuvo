import { ErrorBanner } from "@/components/ErrorBanner";
import { AuthPageShell } from "../_components/AuthPageShell";
import { OAuthButtons } from "../_components/OAuthButtons";
import { OrDivider } from "../_components/OrDivider";
import { LoginForm } from "./LoginForm";
import { getLocale, getTranslations } from "next-intl/server";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Log in" },
    bn: { title: "লগইন" },
  },
  { robots: { index: false } },
);

interface LoginTranslator {
  (key: string): string;
  has?: (key: string) => boolean;
}

function resolveOAuthErrorMessage(
  errorParam: string | string[] | undefined,
  t: LoginTranslator,
): string | null {
  const code = Array.isArray(errorParam) ? errorParam[0] : errorParam;
  if (!code) return null;
  const key = `oauthErrors.${code}`;
  if (typeof t.has === "function" && t.has(key)) {
    return t(key);
  }
  return t("errors.UNKNOWN");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; passwordReset?: string | string[] }>;
}) {
  const [t, locale, searchParamsValue] = await Promise.all([
    getTranslations("auth"),
    getLocale(),
    searchParams,
  ]);
  const errorMessage = resolveOAuthErrorMessage(searchParamsValue.error, t);
  const passwordWasReset = Boolean(searchParamsValue.passwordReset);

  return (
    <AuthPageShell
      title={t("login")}
      subtitle={t("subtitle")}
      banner={
        errorMessage ? (
          <ErrorBanner className="mt-4">{errorMessage}</ErrorBanner>
        ) : passwordWasReset ? (
          <p className="mt-4 rounded-md border border-success-500 bg-success-50 p-3 text-body-sm text-success-700">
            {t("resetSuccess")}
          </p>
        ) : null
      }
      footerNote={
        <>
          {t("footerNote")}{" "}
          <a href="/signup" className="text-primary-600 hover:text-primary-700">
            {t("footerAction")}
          </a>
        </>
      }
    >
      <div className="mb-6">
        <OAuthButtons locale={locale} />
        {/* Google can create a new account here, so state the agreement next to it. */}
        <p className="mt-2 text-center text-[13px] text-neutral-600">
          {locale === "bn" ? "Google দিয়ে চালিয়ে গেলে আপনি " : "By continuing with Google you agree to the "}
          <a href="/terms" className="underline">{locale === "bn" ? "সেবার শর্তাবলি" : "Terms"}</a>
          {locale === "bn" ? " ও " : " and "}
          <a href="/privacy" className="underline">{locale === "bn" ? "গোপনীয়তা নীতি" : "Privacy Policy"}</a>
          {locale === "bn" ? " মেনে নিচ্ছেন।" : "."}
        </p>
      </div>
      <OrDivider />
      <LoginForm />
    </AuthPageShell>
  );
}
