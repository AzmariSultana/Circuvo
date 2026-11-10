"use client";

import * as React from "react";
import { Send, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { getChatHistory, markConversationRead, type Message } from "@/lib/api/messages";
import { resolveSocketError, type StructuredApiError } from "@/lib/apiError";
import { getTrackingSocket, CHAT_SEND_MESSAGE_EVENT, CHAT_RECEIVE_MESSAGE_EVENT } from "@/lib/socket";
import { Button } from "./Button";
import { Card } from "./Card";
import { ErrorBanner } from "./ErrorBanner";
import { Icon } from "./Icon";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

interface ChatWidgetProps {
  targetUserId: string;
  targetUserName: string;
  isActive: boolean;
  className?: string;
  showHeader?: boolean;
}

interface ChatSendAck {
  ok?: boolean;
  success?: boolean;
  message?: Message;
  error?: StructuredApiError | string;
}

export function ChatWidget({
  targetUserId,
  targetUserName,
  isActive,
  className,
  showHeader = true,
}: ChatWidgetProps) {
  const t = useTranslations("chatWidget");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const timeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      }),
    [locale],
  );
  const { user } = useAuth();
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [inputText, setInputText] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const appendUnique = React.useCallback((incoming: Message) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) return prev;
      return [...prev, incoming];
    });
  }, []);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    getChatHistory(targetUserId)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    markConversationRead(targetUserId).catch(() => {});

    const socket = getTrackingSocket();

    const onReceiveMessage = (msg: Message) => {
      if (msg.senderId === targetUserId || msg.receiverId === targetUserId) {
        appendUnique(msg);
        if (msg.senderId === targetUserId) {
          markConversationRead(targetUserId).catch(() => {});
        }
      }
    };

    socket.on(CHAT_RECEIVE_MESSAGE_EVENT, onReceiveMessage);

    return () => {
      cancelled = true;
      socket.off(CHAT_RECEIVE_MESSAGE_EVENT, onReceiveMessage);
    };
  }, [user, targetUserId, appendUnique]);

  React.useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !user || !isActive || sending) return;

    setSending(true);
    setSendError(null);
    const socket = getTrackingSocket();
    socket.emit(
      CHAT_SEND_MESSAGE_EVENT,
      { receiverId: targetUserId, content: trimmed },
      (response?: ChatSendAck) => {
        setSending(false);
        if (response?.error) {
          const structured: StructuredApiError | null =
            typeof response.error === "string"
              ? { code: "MESSAGING_NOT_ALLOWED", message: response.error }
              : response.error;
          setSendError(resolveSocketError(structured, tErrors, tFields, t("sendFailed")));
          return;
        }
        if ((response?.ok || response?.success) && response.message) {
          appendUnique(response.message);
          setInputText("");
        } else {
          setSendError(t("sendFailed"));
        }
      },
    );
  };

  if (!user) return null;

  return (
    <Card className={cn("flex flex-col overflow-hidden h-[400px] border border-neutral-200 shadow-none", className)}>
      {showHeader && (
        <div className="bg-neutral-50 px-4 py-3 border-b border-neutral-200">
          <h3 className="text-[16px] font-semibold text-neutral-900">
            {t("chatWith", { name: targetUserName })}
          </h3>
        </div>
      )}

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
        {loading ? (
          <div className="flex h-full items-center justify-center text-[16px] text-neutral-600">
            {t("loadingMessages")}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[16px] text-neutral-600">
            {t("noMessages")}
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === user.id;
            return (
              <div key={msg.id} className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[80%] px-4 py-2 rounded-2xl text-[16px] leading-snug break-words",
                    isMe
                      ? "bg-primary-700 text-white rounded-br-sm"
                      : "bg-neutral-100 text-neutral-900 rounded-bl-sm",
                  )}
                >
                  {msg.content}
                </div>
                <div className="text-[14px] text-neutral-600 mt-1 px-1">
                  {timeFmt.format(new Date(msg.createdAt))}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 bg-neutral-50 border-t border-neutral-200">
        {sendError && <ErrorBanner className="mb-3">{sendError}</ErrorBanner>}
        {!isActive ? (
          <div className="flex items-center gap-2 text-[16px] text-neutral-600 justify-center py-2">
            <Icon icon={AlertCircle} size="sm" />
            <span>{t("messagingDisabled")}</span>
          </div>
        ) : (
          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              type="text"
              className="min-h-[48px] flex-1 rounded-full border border-neutral-300 bg-white px-4 text-[16px] text-neutral-900 focus:border-primary-700 focus:outline-none"
              placeholder={t("typeMessage")}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={sending}
            />
            <Button
              type="submit"
              disabled={!inputText.trim() || sending}
              className="min-h-[48px] min-w-[48px] rounded-full px-4 shrink-0"
              aria-label={t("send")}
            >
              <Icon icon={Send} size="sm" />
            </Button>
          </form>
        )}
      </div>
    </Card>
  );
}
