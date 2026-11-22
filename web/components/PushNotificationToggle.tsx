"use client";

import * as React from "react";
import { Bell, BellOff, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { cn } from "@/lib/utils";

interface PushNotificationToggleProps {
  variant?: "user" | "collector" | "default" | "compact";
  className?: string;
}

export function PushNotificationToggle({
  variant = "default",
  className,
}: PushNotificationToggleProps) {
  const t = useTranslations("notifications.push");
  const {
    isSupported,
    needsIosInstall,
    isConfigured,
    permission,
    isSubscribed,
    isChecking,
    isBusy,
    errorCode,
    enable,
    disable,
  } = usePushNotifications();

  const isModern = variant === "user" || variant === "collector";
  const isCollector = variant === "collector";
  const isCompact = variant === "compact";

  const handleToggle = () => {
    if (isBusy || isChecking) return;
    if (isSubscribed) {
      void disable();
    } else {
      void enable();
    }
  };

  if (isCompact) {
    if (isChecking || !isSupported || !isConfigured) {
      return null;
    }

    if (needsIosInstall) {
      return (
        <div className={cn("border-b border-neutral-200 bg-primary-50 px-4 py-2 text-[14px] text-neutral-800 flex items-center gap-2", className)}>
          <Smartphone className="h-4 w-4 text-primary-700 shrink-0" aria-hidden="true" />
          <span>{t("iosInstallShort")}</span>
        </div>
      );
    }

    if (permission === "denied") {
      return (
        <div className={cn("border-b border-neutral-200 bg-warning-50 px-4 py-2 text-[14px] text-warning-700", className)}>
          {t("permissionDenied")}
        </div>
      );
    }

    return (
      <div className={cn("border-b border-neutral-200 bg-neutral-50 px-4 py-2 flex items-center justify-between gap-3", className)}>
        <div className="flex items-center gap-2 min-w-0">
          {isSubscribed ? (
            <Bell className="h-4 w-4 text-primary-700 shrink-0" aria-hidden="true" />
          ) : (
            <BellOff className="h-4 w-4 text-neutral-600 shrink-0" aria-hidden="true" />
          )}
          <span className="text-[14px] font-medium text-neutral-800 truncate">
            {isSubscribed ? t("compactOn") : t("compactOff")}
          </span>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          disabled={isBusy}
          className={cn(
            "min-h-[48px] shrink-0 rounded-md px-3 text-[14px] font-semibold transition-colors disabled:opacity-50",
            isSubscribed
              ? "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100"
              : "bg-primary-700 text-white hover:bg-primary-800",
          )}
        >
          {isBusy ? t("working") : isSubscribed ? t("disableShort") : t("enableShort")}
        </button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        className={cn(
          "flex items-center justify-between gap-4",
          isModern ? "px-5 pb-5 pt-3 sm:px-6 sm:pb-6" : "p-2 rounded-md border border-transparent hover:border-[#E2E8F0] hover:bg-[#F8FAFC]",
        )}
      >
        <div className="flex flex-col gap-1 min-w-0">
          <span className={cn("font-semibold text-neutral-900", isModern ? "text-body-sm" : "text-[14px]")}>
            {t("label")}
          </span>
          <span className={cn(isModern ? "text-caption text-neutral-500" : "text-[14px] text-neutral-600")}>
            {isChecking
              ? t("checking")
              : needsIosInstall
                ? t("iosInstallHint")
                : !isSupported
                  ? t("unsupported")
                  : !isConfigured
                    ? t("notConfigured")
                    : permission === "denied"
                      ? t("permissionDenied")
                      : isSubscribed
                        ? t("enabledHint")
                        : t("disabledHint")}
          </span>
        </div>

        {isModern && !isChecking && (!isSupported || needsIosInstall || !isConfigured || permission === "denied") ? (
          <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-caption font-semibold text-neutral-600">
            {permission === "denied" ? t("blocked") : t("unavailable")}
          </span>
        ) : (
        <button
          type="button"
          role="switch"
          aria-checked={isSubscribed}
          disabled={isChecking || isBusy || !isSupported || needsIosInstall || !isConfigured || permission === "denied"}
          onClick={handleToggle}
          className={cn(
            "shrink-0 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            isModern ? "min-h-[44px] rounded-full px-5 text-body-sm" : "min-h-[48px] rounded-md px-3 text-[14px]",
            isSubscribed
              ? "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50"
              : isCollector
                ? "bg-[#147D64] text-white hover:bg-[#0F6550]"
                : "bg-primary-700 text-white hover:bg-primary-800",
          )}
        >
          {isBusy ? t("working") : isSubscribed ? t("disable") : t("enable")}
        </button>
        )}
      </div>

      {errorCode && (
        <p
          role="alert"
          className={cn(
            "rounded-md border border-error-500 bg-error-50 text-error-700",
            isModern ? "mx-5 mb-5 p-3 text-[14px] sm:mx-6" : "p-2 text-[14px]",
          )}
        >
          {errorCode === "PERMISSION_DENIED"
            ? t("permissionDenied")
            : errorCode === "NOT_CONFIGURED"
              ? t("notConfigured")
              : errorCode === "NOT_SUPPORTED"
                ? t("unsupported")
                : t("errorGeneric")}
        </p>
      )}
    </div>
  );
}
