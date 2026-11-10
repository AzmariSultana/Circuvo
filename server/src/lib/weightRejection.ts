export const WEIGHT_DISPUTE_ESCALATION_THRESHOLD = 2;
export const MAX_WEIGHT_REJECTIONS = 3;

export function canSubmitWeightsForRejectionCount(rejectionCount: number): boolean {
  return rejectionCount < MAX_WEIGHT_REJECTIONS;
}

export function shouldEscalateWeightDispute(rejectionCount: number): boolean {
  return rejectionCount >= WEIGHT_DISPUTE_ESCALATION_THRESHOLD;
}

export function normalizeWeightRejectionReason(reason?: string | null): string | null {
  if (!reason) return null;
  const trimmed = reason.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 300) : null;
}

export function formatWeightDisputeComplaintDescription(params: {
  rejectionCount: number;
  reason?: string | null;
  weights: { category: string; exactWeightKg: number | null }[];
}): string {
  const weightsSummary = params.weights
    .filter((w) => w.exactWeightKg != null)
    .map((w) => `${w.category}: ${w.exactWeightKg} kg`)
    .join(", ");

  const parts = [`Weight dispute: the household rejected the weights ${params.rejectionCount} times.`];
  if (weightsSummary) {
    parts.push(`Submitted weights: ${weightsSummary}.`);
  }
  const normalized = normalizeWeightRejectionReason(params.reason);
  if (normalized) {
    parts.push(`Latest reason: ${normalized}`);
  }
  return parts.join(" ");
}
