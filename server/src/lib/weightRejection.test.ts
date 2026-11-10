import { test } from "node:test";
import assert from "node:assert/strict";
import {
  WEIGHT_DISPUTE_ESCALATION_THRESHOLD,
  MAX_WEIGHT_REJECTIONS,
  canSubmitWeightsForRejectionCount,
  shouldEscalateWeightDispute,
  normalizeWeightRejectionReason,
  formatWeightDisputeComplaintDescription,
} from "./weightRejection";

test("weight rejection thresholds allow re-weigh once, escalate at 2, and cap at 3", () => {
  assert.equal(WEIGHT_DISPUTE_ESCALATION_THRESHOLD, 2);
  assert.equal(MAX_WEIGHT_REJECTIONS, 3);

  assert.equal(shouldEscalateWeightDispute(1), false);
  assert.equal(shouldEscalateWeightDispute(2), true);
  assert.equal(shouldEscalateWeightDispute(3), true);

  assert.equal(canSubmitWeightsForRejectionCount(0), true);
  assert.equal(canSubmitWeightsForRejectionCount(1), true);
  assert.equal(canSubmitWeightsForRejectionCount(2), true);
  assert.equal(canSubmitWeightsForRejectionCount(3), false);
});

test("normalizeWeightRejectionReason trims whitespace and limits length", () => {
  assert.equal(normalizeWeightRejectionReason(undefined), null);
  assert.equal(normalizeWeightRejectionReason("   "), null);
  assert.equal(normalizeWeightRejectionReason("  Paper was 12 kg  "), "Paper was 12 kg");
  assert.equal(normalizeWeightRejectionReason("x".repeat(400))?.length, 300);
});

test("formatWeightDisputeComplaintDescription includes count, submitted weights, and reason", () => {
  const desc = formatWeightDisputeComplaintDescription({
    rejectionCount: 2,
    reason: "Scale showed more",
    weights: [
      { category: "METAL", exactWeightKg: 3.2 },
      { category: "PAPER", exactWeightKg: 9.6 },
    ],
  });

  assert.ok(desc.includes("2 times"));
  assert.ok(desc.includes("METAL: 3.2 kg, PAPER: 9.6 kg"));
  assert.ok(desc.includes("Latest reason: Scale showed more"));
});
