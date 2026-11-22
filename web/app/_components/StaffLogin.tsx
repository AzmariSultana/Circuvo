"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { resolveApiError } from "@/lib/apiError";
import { AuthPageShell } from "./AuthPageShell";

/**
 * Sign-in for admins and government officers: the same look as the main login, but only
 * that role can sign in here (the server enforces it), and those roles can't use the main one.
 */
export function StaffLogin({ portal }: { portal: "admin" | "government" }) {
  const router = useRouter();
  const { login, user } = useAuth();
  const t = useTranslations("staffLogin");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const role = portal === "admin" ? "ADMIN" : "GOVERNMENT";
  const home = `/${portal}`;

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  // Already signed in to this portal: go straight in.
  React.useEffect(() => {
    if (user?.role === role) router.replace(home);
  }, [user, role, home, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await login({ identifier: email.trim(), password });
      router.push(home);
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errorFallback")));
      setIsLoading(false);
    }
  };

  return (
    <AuthPageShell
      title={t(`${portal}.title`)}
      subtitle={t(`${portal}.subtitle`)}
      aside={{
        badge: t(`${portal}.badge`),
        headline: t.rich(`${portal}.headline`, {
          highlight: (chunks) => <span className="text-primary-300">{chunks}</span>,
        }),
        intro: t(`${portal}.intro`),
        footer: t(`${portal}.footer`),
      }}
      banner={error ? <ErrorBanner>{error}</ErrorBanner> : null}
      footerNote={t(`${portal}.note`)}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label={t("emailLabel")}
          type="email"
          name="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          comfortable
          required
          autoFocus
          disabled={isLoading}
        />
        <Input
          label={t("passwordLabel")}
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          comfortable
          required
          disabled={isLoading}
        />
        <Button type="submit" size="xl" fullWidth className="mt-2" disabled={isLoading}>
          {isLoading ? t("submitting") : t("submit")}
        </Button>
      </form>
    </AuthPageShell>
  );
}
