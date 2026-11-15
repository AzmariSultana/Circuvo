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
      translate="no"
      onClick={toggleLanguage}
      className={cn(
        "notranslate inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#DFECE5] bg-[#F7FCF9] font-semibold text-[#152822] transition-colors hover:border-[#B6E2CC] hover:bg-[#EFF9F4]",
        comfortable ? "h-11 px-4 text-[15px]" : "h-10 px-3.5 text-[13px]",
        className,
      )}
      title={tCommon("switchLanguage")}
      aria-label={tCommon("switchLanguage")}
    >
      <Globe size={comfortable ? 17 : 15} className="shrink-0 text-[#147D64]" />
      {/* Shows the language you'd switch TO (not the current one), so a Bangla
          reader on the English page spots "বাংলা" at a glance, and vice versa. */}
      <span translate="no" lang={currentLocale === "bn" ? "en" : "bn"} className="notranslate whitespace-nowrap">
        {currentLocale === "bn" ? "EN" : "বাংলা"}
      </span>
    </button>
  );
}
