const BD_PHONE_REGEX = /^(?:\+?880|0)1[3-9]\d{8}$/;

export function normalizeDigits(value: string): string {
  return value.replace(/[\u09E6-\u09EF\u0660-\u0669]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x09e6 && code <= 0x09ef) return String(code - 0x09e6);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    return ch;
  });
}

export function normalizeBdPhone(value: string): string | null {
  const cleaned = normalizeDigits(value).replace(/[\s()-]/g, "").trim();
  if (!BD_PHONE_REGEX.test(cleaned)) return null;
  if (cleaned.startsWith("+880")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("880")) return `0${cleaned.slice(3)}`;
  return cleaned;
}

export function normalizePin(value: string): string {
  return normalizeDigits(value).replace(/\s+/g, "").trim();
}

export function isValidPin(value: string): boolean {
  return /^\d{4}$/.test(normalizePin(value));
}

export function toDisplayDigits(value: string, locale: string): string {
  if (locale !== "bn") return value;
  return value.replace(/[0-9]/g, (d) => String.fromCharCode(0x09e6 + Number(d)));
}

export function isValidBangladeshiPhoneNumber(value: string): boolean {
  return normalizeBdPhone(value) !== null;
}
