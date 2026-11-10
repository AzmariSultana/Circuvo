/**
 * Raw 6-character uppercase order code (without leading "#"), e.g. "MSF1SR".
 * Use `shortOrderCode` when an i18n template already embeds `#{id}`, and `orderNumber`
 * everywhere the `#` prefix is rendered directly.
 */
export function shortOrderCode(id: string | null | undefined): string {
  return id ? id.trim().slice(-6).toUpperCase() : "";
}

/**
 * The one short order number shown to everyone (household, collector, admin,
 * receipts, complaints): "#" + last 6 characters, upper-case, e.g. "#MSF1SR".
 * Support can search by it, so it must look the same on every screen.
 */
export function orderNumber(id: string | null | undefined): string {
  const code = shortOrderCode(id);
  return code ? `#${code}` : "";
}
