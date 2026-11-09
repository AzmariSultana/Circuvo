import { ErrorBanner } from "@/components/ErrorBanner";
import { AuthPageShell } from "../_components/AuthPageShell";
import { OAuthButtons } from "../_components/OAuthButtons";
import { OrDivider } from "../_components/OrDivider";
import { LoginForm } from "./LoginForm";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };



const oauthErrorMessages: Record<string, string> = {
  oauth_state_mismatch: "Your sign-in attempt expired or looked suspicious. Please try again.",
  oauth_email_required:
    "That account doesn't have a verified email address on file, so we can't create a Circuvo account from it. Please sign up with email instead.",
  oauth_failed: "Something went wrong signing you in. Please try again.",
  oauth_account_not_found: "No account found with this email. Please sign up instead.",
};

function resolveOAuthErrorMessage(errorParam: string | string[] | undefined, t: any): string | null {
  const code = Array.isArray(errorParam) ? errorParam[0] : errorParam;
  if (!code) return null;
  return t(`oauthErrors.${code}`) ?? t(`errors.UNKNOWN`);
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; passwordReset?: string | string[] }>;
}) {
  const t = await getTranslations("auth");
  const searchParamsValue = await searchParams;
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
        <OAuthButtons />
      </div>
      <OrDivider />
      <LoginForm />
    </AuthPageShell>
  );
}
