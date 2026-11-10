"use client";

import * as React from "react";
import { Send, AlertCircle, MessageSquare } from "lucide-react";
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

  const sendMessageContent = (content: string) => {
    const trimmed = content.trim();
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageContent(inputText);
  };

  if (!user) return null;

  const quickReplies =
    user.role === "COLLECTOR"
      ? locale === "bn"
        ? ["আমি পথে আছি", "৫ মিনিটে পৌঁছাচ্ছি", "গেটের সামনে আছি"]
        : ["On my way", "Arriving in 5 mins", "At the gate"]
      : locale === "bn"
        ? ["স্ক্র্যাপ প্রস্তুত আছে", "পৌঁছে কল দিন", "ধন্যবাদ"]
        : ["Scrap is ready", "Call when you arrive", "Thank you"];

  return (
    <Card className={cn("flex flex-col overflow-hidden h-[400px] rounded-2xl border border-[#CBEAD9] shadow-sm", className)}>
      {showHeader && (
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#EFF9F4] via-[#F6FCF9] to-[#FFFFFF] px-4 py-3 border-b border-[#DFECE5]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#147D64] border border-[#CBEAD9]">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="truncate text-body-sm font-bold text-neutral-900">
              {t("chatWith", { name: targetUserName })}
            </h3>
          </div>
          {isActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] border border-[#CBEAD9]">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              <span>Live</span>
            </span>
          )}
        </div>
      )}

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#FFFFFF] to-[#F9FCFA]">
        {loading ? (
          <div className="flex h-full items-center justify-center text-body-sm font-medium text-neutral-500">
            {t("loadingMessages")}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center px-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF8F2] text-[#147D64] border border-[#CBEAD9]">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-body-sm font-medium text-neutral-600">{t("noMessages")}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === user.id;
            return (
              <div key={msg.id} className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[82%] px-4 py-2.5 rounded-2xl text-[15px] leading-snug break-words shadow-xs",
                    isMe
                      ? "bg-[#147D64] text-white rounded-br-xs"
                      : "bg-white border border-[#DFECE5] text-neutral-900 rounded-bl-xs",
                  )}
                >
                  {msg.content}
                </div>
                <div className="text-[12px] font-medium text-neutral-500 mt-1 px-1">
                  {timeFmt.format(new Date(msg.createdAt))}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 bg-[#F4FAF7] border-t border-[#DFECE5]">
        {sendError && <ErrorBanner className="mb-3">{sendError}</ErrorBanner>}
        {!isActive ? (
          <div className="flex items-center gap-2 text-body-sm text-neutral-600 justify-center py-2">
            <Icon icon={AlertCircle} size="sm" />
            <span>{t("messagingDisabled")}</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
              {quickReplies.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessageContent(chip)}
                  className="shrink-0 rounded-full border border-[#CBEAD9] bg-white px-3 py-1 text-caption font-semibold text-[#147D64] hover:bg-[#EAF8F2] transition-colors disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                className="min-h-[46px] flex-1 rounded-full border border-[#C6E7D7] bg-white px-4 text-[15px] text-neutral-900 placeholder:text-neutral-500 focus:border-[#147D64] focus:outline-none"
                placeholder={t("typeMessage")}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={sending}
              />
              <Button
                type="submit"
                disabled={!inputText.trim() || sending}
                className="min-h-[46px] min-w-[46px] rounded-full px-4 shrink-0 bg-[#147D64] hover:bg-[#0F6E52]"
                aria-label={t("send")}
              >
                <Icon icon={Send} size="sm" />
              </Button>
            </form>
          </div>
        )}
      </div>
    </Card>
  );
}
