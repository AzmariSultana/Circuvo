"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { resolveApiError } from "@/lib/apiError";
import { Lock, Building2 } from "lucide-react";

export default function GovernmentLogin() {
  const router = useRouter();
  const { login } = useAuth();
  const t = useTranslations("governmentLogin");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const user = await login({ identifier: email, password });
      if (user.role !== "GOVERNMENT") {
        setError(t("errors.accessDenied"));
        return;
      }
      router.push("/government");
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.invalidCredentials")));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0F172A] flex flex-col items-center justify-center px-4 pt-20 pb-8">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[25%] -left-[10%] w-[50%] h-[50%] rounded-full bg-[#166534]/20 blur-[120px]" />
        <div className="absolute top-[60%] -right-[10%] w-[40%] h-[60%] rounded-full bg-[#2563EB]/20 blur-[100px]" />
      </div>

      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <LanguageSwitcher className="text-white hover:text-white bg-white/10 hover:bg-white/20 border border-white/20" />
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="mb-8 flex flex-col items-center">
          <h1 className="font-brand text-4xl font-bold tracking-wide text-white drop-shadow-md leading-none mb-6">
            {tCommon("circuvo")}
          </h1>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#166534]/50 border border-[#166534]/50 text-[#34D399] text-sm font-medium">
            <Building2 size={16} />
            <span>{t("portalBadge")}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-8">
            <h1 className="text-2xl font-bold text-[#0F172A] mb-2">{t("heading")}</h1>
            <p className="text-[#475569] text-sm mb-8">{t("subheading")}</p>

            {error && <ErrorBanner className="mb-6">{error}</ErrorBanner>}

            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label={t("emailLabel")}
                type="email"
                placeholder={t("emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                comfortable
                required
              />
              <Input
                label={t("passwordLabel")}
                type="password"
                placeholder={t("passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                comfortable
                required
              />

              <Button
                type="submit"
                size="lg"
                className="w-full bg-[#166534] hover:bg-[#14532D] text-white mt-2 shadow-md shadow-[#166534]/20"
                disabled={isLoading}
              >
                {isLoading ? (
                  t("submitting")
                ) : (
                  <>
                    <Lock size={18} className="mr-2" />
                    {t("submitButton")}
                  </>
                )}
              </Button>
            </form>
          </div>
          <div className="bg-[#F8FAFC] px-8 py-4 border-t border-[#E2E8F0] flex items-center justify-center">
            <p className="text-body-sm text-[#475569] text-center">{t("restrictedNotice")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
