"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/AuthContext";
import { updateMyProfile } from "@/lib/api/users";

export function LanguageSwitcher({ className, comfortable = false }: { className?: string; comfortable?: boolean }) {
  const router = useRouter();
  const locale = useLocale();
  const tCommon = useTranslations("common");
  const { user } = useAuth();
  const [localeOverride, setLocaleOverride] = React.useState<{
    fromLocale: string;
    toLocale: "bn" | "en";
  } | null>(null);
  const currentLocale =
    localeOverride && localeOverride.fromLocale === locale ? localeOverride.toLocale : locale;

  const toggleLanguage = () => {
    const nextLocale: "bn" | "en" = currentLocale === "en" ? "bn" : "en";

    // Set the cookie (valid for 1 year, across all paths)
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;

    setLocaleOverride({ fromLocale: locale, toLocale: nextLocale });

    const needsVerification =
      user?.requiresEmailVerification !== undefined
        ? user.requiresEmailVerification
        : user
          ? !user.isEmailVerified
          : false;
    if (user && !needsVerification && !user.mustChangePassword) {
      void updateMyProfile({ preferredLocale: nextLocale }).catch(() => undefined);
    }

    // Refresh the router to trigger Server Components to re-render with the new cookie
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={cn(
        "flex items-center gap-2 rounded-full font-medium transition-colors",
        comfortable ? "min-h-[48px] px-4 text-[16px]" : "min-h-[48px] px-3 py-2 text-[14px]",
        className || "text-neutral-700 hover:text-neutral-900 hover:bg-black/5 dark:hover:bg-white/10"
      )}
      title={tCommon("switchLanguage")}
      aria-label={tCommon("switchLanguage")}
    >
      <Globe size={comfortable ? 18 : 16} />
      <span>{currentLocale === "bn" ? "বাংলা" : "EN"}</span>
    </button>
  );
}
