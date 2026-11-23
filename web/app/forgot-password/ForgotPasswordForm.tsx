"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { TurnstileWidget, isBotCheckEnabled } from "@/components/TurnstileWidget";
import { ErrorBanner } from "@/components/ErrorBanner";
import { forgotPassword, resetPassword } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { landingType } from "@/components/landingType";

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordForm() {
  const router = useRouter();
  const t = useTranslations("forgotPassword");
  const tSignup = useTranslations("signup");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [step, setStep] = React.useState<"email" | "reset">("email");
  const [resetMode, setResetMode] = React.useState<"pin" | "password">("pin");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [botToken, setBotToken] = React.useState<string | null>(null);
  const [botWidgetKey, setBotWidgetKey] = React.useState(0);
  const [newPin, setNewPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(0);
  const hotline = getSupportHotline();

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
      // A security-check token works once; a resend needs a fresh one.
      setBotToken(null);
      setInfoMessage(t("info.codeSent"));
      setStep("reset");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.sendFailed")));
      // The token was spent on the failed try; get a fresh one.
      setBotToken(null);
      setBotWidgetKey((k) => k + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await forgotPassword({ email: email.trim() }, botToken);
      setBotToken(null);
      setInfoMessage(t("info.codeResent"));
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.resendFailed")));
      setBotToken(null);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReset(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (resetMode === "pin") {
      const cleanPin = normalizePin(newPin);
      if (!isValidPin(cleanPin)) {
        setErrorMessage(tSignup("errors.INVALID_PIN_FORMAT"));
        return;
      }
      if (cleanPin !== normalizePin(confirmPin)) {
        setErrorMessage(tSignup("errors.PINS_DO_NOT_MATCH"));
        return;
      }
      setIsSubmitting(true);
      try {
        await resetPassword({ email: email.trim(), code, newPin: cleanPin });
        router.push("/login?passwordReset=1");
      } catch (err) {
        setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.resetFailed")));
        setIsSubmitting(false);
      }
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(tSignup("errors.PASSWORDS_DO_NOT_MATCH"));
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword({ email: email.trim(), code, newPassword });
      router.push("/login?passwordReset=1");
    } catch (err) {
      setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.resetFailed")));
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
              <h1 className={landingType.sectionTitle}>{t("stepEmail.title")}</h1>
              <p className={`mt-2 ${landingType.sectionSubtitle}`}>
                {t("stepEmail.description")}
              </p>

              <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void handleRequestCode(event)}>
                {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

                <Input
                  label={t("stepEmail.emailLabel")}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  comfortable
                  required
                  disabled={isSubmitting}
                />

                <TurnstileWidget key={botWidgetKey} onToken={setBotToken} />
                <Button
                  type="submit"
                  size="xl"
                  fullWidth
                  disabled={isSubmitting || (isBotCheckEnabled && !botToken)}
                >
                  {isSubmitting ? t("stepEmail.sending") : t("stepEmail.sendCode")}
                </Button>
              </form>

              <div className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-[15px] text-neutral-700">
                <p>{t("noRecoveryEmailHint")}</p>
                <a
                  href={getSupportHotlineHref(hotline)}
                  className="mt-1.5 inline-flex min-h-[48px] items-center gap-1.5 font-semibold text-primary-700 hover:underline"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden />
                  {t("callSupport", { phone: hotline })}
                </a>
              </div>
            </>
          ) : (
            <>
              <h1 className={landingType.sectionTitle}>{t("stepReset.title")}</h1>
              <p className={`mt-2 ${landingType.sectionSubtitle}`}>
                {t.rich("stepReset.description", {
                  email,
                  highlight: (chunks) => <span className="font-medium text-neutral-700">{chunks}</span>,
                })}
              </p>

              <form className="mt-6 flex flex-col gap-4" onSubmit={(event) => void handleReset(event)}>
                <div
                  role="tablist"
                  aria-label={t("stepReset.modeLabel")}
                  className="grid grid-cols-2 rounded-xl border border-neutral-200 bg-neutral-100 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resetMode === "pin"}
                    disabled={isSubmitting}
                    onClick={() => {
                      setResetMode("pin");
                      setErrorMessage(null);
                    }}
                    className={cn(
                      "min-h-[48px] rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors",
                      resetMode === "pin"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600 hover:text-neutral-900",
                    )}
                  >
                    {t("stepReset.modePin")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resetMode === "password"}
                    disabled={isSubmitting}
                    onClick={() => {
                      setResetMode("password");
                      setErrorMessage(null);
                    }}
                    className={cn(
                      "min-h-[48px] rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors",
                      resetMode === "password"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-600 hover:text-neutral-900",
                    )}
                  >
                    {t("stepReset.modePassword")}
                  </button>
                </div>

                {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}
                {infoMessage && !errorMessage && (
                  <p className="text-body-sm text-success-700">{infoMessage}</p>
                )}

                <Input
                  label={t("stepReset.codeLabel")}
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 6))}
                  comfortable
                  disabled={isSubmitting}
                  required
                />

                {resetMode === "pin" ? (
                  <React.Fragment key="pin-reset-fields">
                    <Input
                      key="newPin"
                      label={t("stepReset.newPinLabel")}
                      name="newPin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={4}
                      helperText={t("stepReset.newPinHelper")}
                      value={newPin}
                      onChange={(event) =>
                        setNewPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
                      }
                      comfortable
                      disabled={isSubmitting}
                      required
                    />
                    <Input
                      key="confirmPin"
                      label={t("stepReset.confirmPinLabel")}
                      name="confirmPin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={4}
                      value={confirmPin}
                      onChange={(event) =>
                        setConfirmPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
                      }
                      comfortable
                      disabled={isSubmitting}
                      required
                    />
                  </React.Fragment>
                ) : (
                  <React.Fragment key="password-reset-fields">
                    <Input
                      key="newPassword"
                      label={t("stepReset.newPasswordLabel")}
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      helperText={t("stepReset.newPasswordHelper")}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      minLength={8}
                      comfortable
                      disabled={isSubmitting}
                      required
                    />
                    <Input
                      key="confirmPassword"
                      label={t("stepReset.confirmPasswordLabel")}
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      minLength={8}
                      comfortable
                      disabled={isSubmitting}
                      required
                    />
                  </React.Fragment>
                )}

                <Button type="submit" size="xl" fullWidth disabled={isSubmitting || code.length !== 6}>
                  {isSubmitting
                    ? t("stepReset.resetting")
                    : resetMode === "pin"
                      ? t("stepReset.resetPin")
                      : t("stepReset.resetPassword")}
                </Button>
              </form>

              {/* Fresh security check for a resend (each token works only once). */}
              {isBotCheckEnabled && cooldown === 0 && !botToken && (
                <div className="mt-4">
                  <TurnstileWidget onToken={setBotToken} />
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-body-sm">
                <button
                  type="button"
                  onClick={() => {
                    setBotToken(null);
                    setStep("email");
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className="min-h-[48px] px-2 text-neutral-600 hover:text-neutral-900 underline"
                >
                  {t("stepReset.useDifferentEmail")}
                </button>
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={isSubmitting || cooldown > 0 || (isBotCheckEnabled && !botToken)}
                  className="min-h-[48px] px-2 text-primary-700 hover:text-primary-800 disabled:text-neutral-500 disabled:cursor-not-allowed underline"
                >
                  {cooldown > 0 ? t("stepReset.resendCodeIn", { cooldown }) : t("stepReset.resendCode")}
                </button>
              </div>
            </>
          )}

          <p className="mt-4 text-center text-body-sm text-neutral-600">
            {t("remembered.text")}{" "}
            <a href="/login" className="inline-flex min-h-[48px] items-center px-1 font-medium text-primary-700 hover:text-primary-800">
              {t("remembered.login")}
            </a>
          </p>
        </Card>
      </div>
    </PageContainer>
  );
}
