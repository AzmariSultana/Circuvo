import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeVerifiedPickupPayableAmount } from "./pickupCompletion.service";

describe("computeVerifiedPickupPayableAmount", () => {
  it("sums exact weights * bid per kg and rounds to paisa", () => {
    const total = computeVerifiedPickupPayableAmount(
      [
        { category: "PAPER", exactWeightKg: 4.1 },
        { category: "PLASTIC", exactWeightKg: 2.05 },
      ],
      { PAPER: 15, PLASTIC: 30.33 },
    );
    // 4.1 * 15 = 61.5, 2.05 * 30.33 = 62.1765 -> 123.6765 -> 123.68
    assert.equal(total, 123.68);
  });

  it("returns 0 when bidAmountsPerKg is missing or items lack exact weights", () => {
    assert.equal(
      computeVerifiedPickupPayableAmount([{ category: "PAPER", exactWeightKg: null }], { PAPER: 12 }),
      0,
    );
    assert.equal(
      computeVerifiedPickupPayableAmount([{ category: "PAPER", exactWeightKg: 3 }], null),
      0,
    );
  });
});
