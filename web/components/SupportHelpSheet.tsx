"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, Headset } from "lucide-react";
import { useTranslations } from "next-intl";
import { getSupportThread } from "@/lib/api/support";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  getTrackingSocket,
  SUPPORT_MESSAGE_EVENT,
  type SupportMessageEventPayload,
} from "@/lib/socket";
import { OPEN_SUPPORT_CHAT_EVENT } from "@/lib/support";
import { cn } from "@/lib/utils";
import { Modal } from "./Modal";
import { SupportChatPanel } from "./SupportChatPanel";

interface SupportHelpButtonProps {
  variant?: "user" | "collector";
  className?: string;
}

export function SupportHelpButton({ variant = "user", className }: SupportHelpButtonProps) {
  const t = useTranslations("support");
  const pathname = usePathname();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);

  const isCollector = variant === "collector";

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    getSupportThread({ limit: 1 })
      .then((res) => {
        if (cancelled) return;
        setUnreadCount(res.thread?.unreadByUser ?? 0);
      })
      .catch(() => {
        // Silent initial unread check failure.
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("support") === "chat") {
      const frame = requestAnimationFrame(() => setIsOpen(true));
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [pathname]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOpenEvent = () => setIsOpen(true);
    window.addEventListener(OPEN_SUPPORT_CHAT_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener(OPEN_SUPPORT_CHAT_EVENT, handleOpenEvent);
    };
  }, []);

  React.useEffect(() => {
    if (!user) return;
    const socket = getTrackingSocket();

    const handleSupportMessage = (payload: SupportMessageEventPayload) => {
      if (payload.thread && payload.thread.userId !== user.id) return;
      if (payload.message.senderRole === "ADMIN" && !isOpen) {
        setUnreadCount((prev) => prev + 1);
      }
    };

    socket.on(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
    return () => {
      socket.off(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
    };
  }, [user, isOpen]);

  const handleUnreadCleared = React.useCallback(() => {
    setUnreadCount(0);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={t("helpButtonAria")}
        className={cn(
          "relative inline-flex h-10 w-10 sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#DFECE5] bg-[#F7FCF9] sm:px-3.5 text-[13px] font-semibold text-[#152822] hover:border-[#B6E2CC] hover:bg-[#EFF9F4] transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2",
          className,
        )}
      >
        <Headset
          className={cn("h-4 w-4 shrink-0", isCollector ? "text-role-collector-700" : "text-[#147D64]")}
          aria-hidden="true"
        />
        <span className="hidden sm:inline whitespace-nowrap">{t("helpButtonLabel")}</span>
        {unreadCount > 0 && (
          <span
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white"
            aria-hidden="true"
          />
        )}
      </button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t("sheetTitle")}
        maxWidthClassName="max-w-lg"
      >
        <div className="flex flex-col gap-4">
          <SupportChatPanel
            variant={variant}
            showHotlineBanner
            onUnreadCleared={handleUnreadCleared}
          />

          <div className="flex items-center justify-between gap-3 border-t border-neutral-200 pt-3">
            <span className="text-[14px] text-neutral-600">{t("pickupIssueHint")}</span>
            <Link
              href={isCollector ? "/collector/complaints" : "/dashboard/pickups"}
              onClick={() => setIsOpen(false)}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1 text-[14px] font-semibold text-primary-700 hover:underline"
            >
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t("reportPickupIssue")}</span>
            </Link>
          </div>
        </div>
      </Modal>
    </>
  );
}
