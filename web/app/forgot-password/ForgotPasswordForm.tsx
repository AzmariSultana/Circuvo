"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { TurnstileWidget, isBotCheckEnabled } from "@/components/TurnstileWidget";
import { ErrorBanner } from "@/components/ErrorBanner";
import { forgotPassword, resetPassword, AuthApiError } from "@/lib/api/auth";
import { useTranslations } from 'next-intl';

import Link from "next/link";

const RESEND_COOLDOWN_SECONDS = 60;

function resolveErrorMessage(err: unknown, fallback: string, t: ReturnType<typeof useTranslations>): string {
  if (err instanceof AuthApiError) {
    if (err.code === "INVALID_CODE") return t('errors.INVALID_CODE');
    if (err.code === "VALIDATION_ERROR") return t('errors.VALIDATION_ERROR');
  }
  return fallback;
}

export function ForgotPasswordForm() {
  const router = useRouter();
  const t = useTranslations('forgotPassword');
  const [step, setStep] = React.useState<"email" | "reset">("email");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [botToken, setBotToken] = React.useState<string | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleRequestCode(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await forgotPassword({ email: email.trim() }, botToken);
      setInfoMessage(t('info.codeSent'));
      setStep("reset");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMessage(resolveErrorMessage(err, t('errors.sendFailed'), t));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await forgotPassword({ email: email.trim() }, botToken);
      setInfoMessage(t('info.codeResent'));
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMessage(resolveErrorMessage(err, t('errors.resendFailed'), t));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword({ email: email.trim(), code, newPassword });
      router.push("/login?passwordReset=1");
    } catch (err) {
      setErrorMessage(resolveErrorMessage(err, t('errors.resetFailed'), t));
      setIsSubmitting(false);
    }
  }

  return (
    <PageContainer as="main" className="flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="font-heading text-h4 text-neutral-900">
            Circuvo
          </Link>
        </div>

        <Card>
          {step === "email" ? (
            <>
              <h1 className="text-h3 text-neutral-900">{t('stepEmail.title')}</h1>
              <p className="mt-1 text-body-sm text-neutral-500">
                {t('stepEmail.description')}
              </p>

              <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void handleRequestCode(event)}>
                {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

                <Input
                  label={t('stepEmail.emailLabel')}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={isSubmitting}
                />

                <TurnstileWidget onToken={setBotToken} />
                <Button type="submit" fullWidth disabled={isSubmitting || (isBotCheckEnabled && !botToken)}>
                  {isSubmitting ? t('stepEmail.sending') : t('stepEmail.sendCode')}
                </Button>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-h3 text-neutral-900">{t('stepReset.title')}</h1>
              <p className="mt-1 text-body-sm text-neutral-500">
                {t.rich('stepReset.description', {
                  email,
                  highlight: (chunks) => <span className="font-medium text-neutral-700">{chunks}</span>,
                })}
              </p>

              <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void handleResetPassword(event)}>
                {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}
                {infoMessage && !errorMessage && (
                  <p className="text-body-sm text-success-700">{infoMessage}</p>
                )}

                <Input
                  label={t('stepReset.codeLabel')}
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  disabled={isSubmitting}
                  required
                />
                <Input
                  label={t('stepReset.newPasswordLabel')}
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  helperText={t('stepReset.newPasswordHelper')}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  minLength={8}
                  disabled={isSubmitting}
                  required
                />
                <Input
                  label={t('stepReset.confirmPasswordLabel')}
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  disabled={isSubmitting}
                  required
                />

                <Button type="submit" fullWidth disabled={isSubmitting || code.length !== 6}>
                  {isSubmitting ? t('stepReset.resetting') : t('stepReset.resetPassword')}
                </Button>
              </form>

              <div className="mt-4 flex items-center justify-between text-body-sm">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className="text-neutral-500 hover:text-neutral-700 underline"
                >
                  {t('stepReset.useDifferentEmail')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={isSubmitting || cooldown > 0}
                  className="text-primary-700 hover:text-primary-800 disabled:text-neutral-400 disabled:cursor-not-allowed underline"
                >
                  {cooldown > 0 ? t('stepReset.resendCodeIn', { cooldown }) : t('stepReset.resendCode')}
                </button>
              </div>
            </>
          )}

          <p className="mt-6 text-center text-body-sm text-neutral-500">
            {t('remembered.text')}{" "}
            <a href="/login" className="text-primary-600 hover:text-primary-700">
              {t('remembered.login')}
            </a>
          </p>
        </Card>
      </div>
    </PageContainer>
  );
}
