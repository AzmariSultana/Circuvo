"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuth } from "@/lib/auth/AuthContext";
import { verifyEmail, resendVerificationEmail } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { normalizeDigits } from "@/lib/phoneNumber";
import { useTranslations } from "next-intl";

import Link from "next/link";
import { landingType } from "@/components/landingType";

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailForm() {
  const t = useTranslations("verifyEmail");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const { user, isLoading, refetchUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only same-site paths: a crafted ?redirect=https://… or //host must not send the user off-site.
  const rawRedirect = searchParams.get("redirect") ?? "";
  const redirectTarget =
    rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") && !rawRedirect.startsWith("/\\") ? rawRedirect : "/";

  const [code, setCode] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [resendMessage, setResendMessage] = React.useState<string | null>(null);
  const [isResending, setIsResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  // When a user explicitly navigates to /verify-email (including PIN users who
  // added an email in Profile Settings), let them verify any unverified email.
  const needsVerification = Boolean(user?.email && !user.isEmailVerified);

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading) {
      if (!user) {
        rafId = requestAnimationFrame(() => router.replace("/login"));
      } else if (!needsVerification || !user.email) {
        rafId = requestAnimationFrame(() => router.replace(redirectTarget));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isLoading, user, needsVerification, redirectTarget, router]);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await verifyEmail(code);
      await refetchUser();
      router.push(redirectTarget);
    } catch (err) {
      setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.verifyFailed")));
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setResendMessage(null);
    setErrorMessage(null);
    setIsResending(true);
    try {
      await resendVerificationEmail();
      setResendMessage(t("resendMessage"));
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.resendFailed")));
    } finally {
      setIsResending(false);
    }
  }

  if (isLoading || !user || !needsVerification || !user.email) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-600">{t("loading")}</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer as="main" className="flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="font-heading text-h4 text-neutral-900">
            {tCommon("circuvo")}
          </Link>
        </div>

        <Card>
          <h1 className={landingType.sectionTitle}>{t("title")}</h1>
          <p className={`mt-2 ${landingType.sectionSubtitle}`}>
            {t.rich("description", {
              email: user.email,
              highlight: (chunks) => <span className="font-medium text-neutral-800">{chunks}</span>,
            })}
          </p>

          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
            {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}
            {resendMessage && !errorMessage && (
              <p className="text-body-sm text-success-700">{resendMessage}</p>
            )}

            <Input
              label={t("codeLabel")}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder=""
              value={code}
              onChange={(event) => setCode(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 6))}
              comfortable
              disabled={isSubmitting}
              required
            />

            <Button type="submit" size="xl" fullWidth disabled={isSubmitting || code.length !== 6}>
              {isSubmitting ? t("verifying") : t("verifyButton")}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={isResending || cooldown > 0}
              className="min-h-[48px] px-4 text-body-sm text-primary-700 hover:text-primary-800 disabled:text-neutral-500 disabled:cursor-not-allowed underline"
            >
              {cooldown > 0 ? t("resendCodeIn", { cooldown }) : isResending ? t("sending") : t("resendCode")}
            </button>
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
