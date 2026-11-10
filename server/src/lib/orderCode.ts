/**
 * Canonical short human order / reference code (`#XXXXXX`) matching
 * Postgres functional index `PickupRequest_orderCode_idx` (`UPPER(RIGHT("id", 6))`)
 * and frontend `orderNumber(id)`.
 */
export function formatShortCode(id: string | null | undefined): string {
  if (!id) return "";
  const trimmed = id.trim();
  if (!trimmed) return "";
  return trimmed.slice(-6).toUpperCase();
}

export function formatOrderNumber(id: string | null | undefined): string {
  const short = formatShortCode(id);
  return short ? `#${short}` : "";
}
