import { publicEnv } from "./env";

export const DEFAULT_SUPPORT_HOTLINE = "01234567891";
export const OPEN_SUPPORT_CHAT_EVENT = "circuvo:open-support-chat";

export function getSupportHotline(): string {
  const configured = publicEnv.NEXT_PUBLIC_SUPPORT_HOTLINE?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_SUPPORT_HOTLINE;
}

export function getSupportHotlineHref(phone: string = getSupportHotline()): string {
  const sanitized = phone.replace(/[^\d+]/g, "");
  return `tel:${sanitized || DEFAULT_SUPPORT_HOTLINE}`;
}

export function openSupportChat(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_SUPPORT_CHAT_EVENT));
  }
}
