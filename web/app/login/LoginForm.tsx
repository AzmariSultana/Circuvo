"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PhoneCall } from "lucide-react";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { AuthApiError } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/AuthContext";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeBdPhone, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";
import { cn } from "@/lib/utils";

type LoginMode = "pin" | "password";

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const t = useTranslations("auth");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [loginMode, setLoginMode] = React.useState<LoginMode>("pin");
  const [pin, setPin] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isPinLocked, setIsPinLocked] = React.useState(false);
  const hotline = getSupportHotline();

  function handleModeChange(nextMode: LoginMode) {
    setLoginMode(nextMode);
    setErrorMessage(null);
    setIsPinLocked(false);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrorMessage(null);
        setIsPinLocked(false);

        const formData = new FormData(event.currentTarget);
        const rawIdentifier = String(formData.get("identifier") ?? "").trim();
        const identifier = rawIdentifier.includes("@")
          ? rawIdentifier
          : (normalizeBdPhone(rawIdentifier) ?? normalizeDigits(rawIdentifier).replace(/[\s()-]/g, ""));

        if (!identifier) {
          setErrorMessage(t("errors.VALIDATION_ERROR"));
          return;
        }

        if (loginMode === "pin") {
          const cleanPin = normalizePin(pin);
          if (!isValidPin(cleanPin)) {
            setErrorMessage(t("errors.INVALID_PIN_FORMAT"));
            return;
          }

          setIsSubmitting(true);
          void login({ identifier, pin: cleanPin })
            .then((user) => {
              const destination =
                user.role === "COLLECTOR" ? "/collector"
                : user.role === "DEALER" ? "/dealer"
                : user.role === "ADMIN" ? "/admin"
                : user.role === "GOVERNMENT" ? "/government"
                : "/dashboard";

              const needsVerification =
                user.requiresEmailVerification !== undefined
                  ? user.requiresEmailVerification
                  : !user.isEmailVerified;

              if (needsVerification) {
                router.push(`/verify-email?redirect=${encodeURIComponent(destination)}`);
                return;
              }
              router.push(destination);
              router.refresh();
            })
            .catch((err: unknown) => {
              setIsPinLocked(err instanceof AuthApiError && err.code === "PIN_LOCKED");
              setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.UNKNOWN")));
              setIsSubmitting(false);
            });
          return;
        }

        const password = String(formData.get("password") ?? "");
        setIsSubmitting(true);
        void login({ identifier, password })
          .then((user) => {
            const destination =
              user.role === "COLLECTOR" ? "/collector"
              : user.role === "DEALER" ? "/dealer"
              : user.role === "ADMIN" ? "/admin"
              : user.role === "GOVERNMENT" ? "/government"
              : "/dashboard";

            const needsVerification =
              user.requiresEmailVerification !== undefined
                ? user.requiresEmailVerification
                : !user.isEmailVerified;

            if (needsVerification) {
              router.push(`/verify-email?redirect=${encodeURIComponent(destination)}`);
              return;
            }
            router.push(destination);
            router.refresh();
          })
          .catch((err: unknown) => {
            setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.UNKNOWN")));
            setIsSubmitting(false);
          });
      }}
    >
      <div
        role="tablist"
        aria-label={t("modes.label")}
        className="grid grid-cols-2 rounded-xl border border-neutral-200 bg-neutral-100 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={loginMode === "pin"}
          disabled={isSubmitting}
          onClick={() => handleModeChange("pin")}
          className={cn(
            "min-h-[48px] rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors",
            loginMode === "pin"
              ? "bg-white text-neutral-900 shadow-sm"
              : "text-neutral-600 hover:text-neutral-900",
          )}
        >
          {t("modes.pin")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={loginMode === "password"}
          disabled={isSubmitting}
          onClick={() => handleModeChange("password")}
          className={cn(
            "min-h-[48px] rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors",
            loginMode === "password"
              ? "bg-white text-neutral-900 shadow-sm"
              : "text-neutral-600 hover:text-neutral-900",
          )}
        >
          {t("modes.password")}
        </button>
      </div>

      {errorMessage && (
        <div className="flex flex-col gap-2">
          <ErrorBanner>{errorMessage}</ErrorBanner>
          {isPinLocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-[15px] text-neutral-700">
              <span>{t("pinLockedHelp")}</span>
              <a
                href={getSupportHotlineHref(hotline)}
                className="inline-flex min-h-[48px] items-center gap-1.5 font-semibold text-primary-700 hover:underline"
              >
                <PhoneCall className="h-4 w-4" aria-hidden />
                {hotline}
              </a>
            </div>
          )}
        </div>
      )}

      {loginMode === "pin" ? (
        <React.Fragment key="pin-mode">
          <Input
            key="pin-identifier"
            label={t("mobileOrEmail")}
            name="identifier"
            autoComplete="username"
            placeholder="01XXXXXXXXX"
            comfortable
            required
            disabled={isSubmitting}
          />
          <div key="pin-secret-group" className="flex flex-col gap-1">
            <Input
              key="pin-secret"
              label={t("pin")}
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={4}
              value={pin}
              onChange={(event) => setPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))}
              helperText={t("pinHelper")}
              comfortable
              required
              disabled={isSubmitting}
            />
            <a
              href="/forgot-password"
              className="self-end inline-flex min-h-[48px] items-center px-1 text-[15px] font-medium text-primary-700 hover:text-primary-800"
            >
              {t("forgotPinOrPassword")}
            </a>
          </div>
          <Button type="submit" size="xl" fullWidth className="mt-2" disabled={isSubmitting}>
            {isSubmitting ? t("loggingIn") : t("login")}
          </Button>
        </React.Fragment>
      ) : (
        <React.Fragment key="password-mode">
          <Input
            key="password-identifier"
            label={t("emailOrPhone")}
            name="identifier"
            autoComplete="username"
            comfortable
            required
            disabled={isSubmitting}
          />
          <div key="password-secret-group" className="flex flex-col gap-1">
            <Input
              key="password-secret"
              label={t("password")}
              name="password"
              type="password"
              autoComplete="current-password"
              comfortable
              required
              disabled={isSubmitting}
            />
            <a
              href="/forgot-password"
              className="self-end inline-flex min-h-[48px] items-center px-1 text-[15px] font-medium text-primary-700 hover:text-primary-800"
            >
              {t("forgotPassword")}
            </a>
          </div>
          <Button type="submit" size="xl" fullWidth className="mt-2" disabled={isSubmitting}>
            {isSubmitting ? t("loggingIn") : t("login")}
          </Button>
        </React.Fragment>
      )}
    </form>
  );
}
