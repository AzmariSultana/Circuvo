"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from 'next-intl';
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuth } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";

export function LoginForm() {
  const { login, logout } = useAuth();
  const router = useRouter();
  const t = useTranslations('auth');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  function resolveLoginErrorMessage(err: unknown): string {
    if (err instanceof AuthApiError) {
      if (err.code === "INVALID_CREDENTIALS") return t('errors.INVALID_CREDENTIALS');
      if (err.code === "OAUTH_ONLY_ACCOUNT") return t('errors.OAUTH_ONLY_ACCOUNT');
      if (err.code === "ACCOUNT_BANNED") return t('errors.ACCOUNT_BANNED');
    }
    return t('errors.UNKNOWN');
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrorMessage(null);

        const formData = new FormData(event.currentTarget);
        const identifier = String(formData.get("identifier") ?? "");
        const password = String(formData.get("password") ?? "");

        setIsSubmitting(true);
        void login({ identifier, password })
          .then(async (user) => {
            if (user.role === "ADMIN") {
              await logout();
              setErrorMessage(t('errors.INVALID_CREDENTIALS'));
              setIsSubmitting(false);
              return;
            }
            const destination = user.role === "COLLECTOR" ? "/collector" : "/dashboard";

            if (!user.isEmailVerified) {
              router.push(`/verify-email?redirect=${encodeURIComponent(destination)}`);
              return;
            }
            router.push(destination);
            router.refresh();
          })
          .catch((err: unknown) => {
            setErrorMessage(resolveLoginErrorMessage(err));
            setIsSubmitting(false);
          });
      }}
    >
      {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

      <Input
        label={t('emailOrPhone')}
        name="identifier"
        autoComplete="username"
        required
        disabled={isSubmitting}
      />
      <div className="flex flex-col gap-1">
        <Input
          label={t('password')}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={isSubmitting}
        />
        <a
          href="/forgot-password"
          className="self-end text-body-sm text-primary-600 hover:text-primary-700"
        >
          {t('forgotPassword')}
        </a>
      </div>

      <Button type="submit" fullWidth className="mt-2" disabled={isSubmitting}>
        {isSubmitting ? t('loggingIn') : t('login')}
      </Button>
    </form>
  );
}
