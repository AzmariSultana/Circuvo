/** Public homepage numbers from GET /landing/stats. Shared by the server page and the client section. */
export interface LandingStats {
  totalWasteRecycled: number;
  completedPickups: number;
  verifiedCollectors: number;
  /**
   * Sum of completed payments to households, in BDT. null when the API didn't send it
   * (an older API build or a cached older response), so the page can hide it instead of showing ৳0.
   */
  totalPaidToHouseholds: number | null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function parseLandingStats(data: unknown): LandingStats {
  const d = (data ?? {}) as Record<string, unknown>;
  const paid = d.totalPaidToHouseholds;
  return {
    totalWasteRecycled: num(d.totalWasteRecycled),
    completedPickups: num(d.completedPickups),
    verifiedCollectors: num(d.verifiedCollectors),
    totalPaidToHouseholds: typeof paid === "number" && Number.isFinite(paid) ? paid : null,
  };
}
