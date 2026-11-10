/**
 * The one short order number shown to everyone (household, collector, admin,
 * receipts, complaints): "#" + last 6 characters, upper-case, e.g. "#MSF1SR".
 * Support can search by it, so it must look the same on every screen.
 */
export function orderNumber(id: string | null | undefined): string {
  return id ? `#${id.slice(-6).toUpperCase()}` : "";
}
