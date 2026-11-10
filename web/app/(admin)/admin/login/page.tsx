"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, user } = useAuth();
  const t = useTranslations("adminLogin");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    let rafId: number;
    if (user && user.role === "ADMIN") {
      rafId = requestAnimationFrame(() => router.replace("/admin"));
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login({ identifier: email, password });
      router.push("/admin");
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errorFallback")));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 pt-20 pb-8">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <div className="flex items-center p-1 bg-white border border-neutral-200 rounded-full shadow-sm">
          <LanguageSwitcher className="text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 transition-colors" />
        </div>
      </div>

      <Card className="w-full max-w-md p-8">
        <h1 className="text-h2 mb-2 text-neutral-900">{t("title")}</h1>
        <p className="text-body text-neutral-500 mb-6">{t("subtitle")}</p>

        {error && <ErrorBanner title={t("errorTitle")} className="mb-6">{error}</ErrorBanner>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label={t("emailLabel")}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          <Input
            label={t("passwordLabel")}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" fullWidth disabled={isLoading} className="mt-4">
            {isLoading ? t("loggingIn") : t("logIn")}
          </Button>
        </form>
      </Card>
    </div>
  );
}