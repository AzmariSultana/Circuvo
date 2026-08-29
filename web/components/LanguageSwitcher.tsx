"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const router = useRouter();
  
  // We'll read the initial value from document.cookie on the client if needed,
  // or just default to en and update. For a simpler UI, we'll just toggle the cookie.
  const [currentLocale, setCurrentLocale] = React.useState("en");

  React.useEffect(() => {
    // Read the locale from the cookie on mount
    const match = document.cookie.match(/(?:^|; )NEXT_LOCALE=([^;]*)/);
    if (match) {
      setCurrentLocale(match[1]);
    }
  }, []);

  const toggleLanguage = () => {
    const nextLocale = currentLocale === "en" ? "bn" : "en";
    
    // Set the cookie (valid for 1 year, across all paths)
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    
    setCurrentLocale(nextLocale);
    
    // Refresh the router to trigger Server Components to re-render with the new cookie
    router.refresh();
  };

  return (
    <button
      onClick={toggleLanguage}
      className={cn("flex items-center gap-1.5 rounded-full px-2 sm:px-3 py-1.5 text-sm font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/10", className || "text-neutral-600 hover:text-neutral-900")}
      title="Switch Language"
      aria-label="Switch Language"
    >
      <Globe size={16} />
      <span className="hidden sm:inline">{currentLocale === "bn" ? "বাংলা" : "EN"}</span>
    </button>
  );
}

