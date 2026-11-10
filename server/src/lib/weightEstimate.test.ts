import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateItemKg, estimateOfferRange, estimateOfferTotal, estimateTotalKg } from "./weightEstimate";

test("bags/boxes/pieces map to typical kg ranges; exact kg wins", () => {
  assert.deepEqual(estimateItemKg({ category: "PAPER", quantity: 2, quantityUnit: "bags" }), { min: 6, max: 16 });
  assert.deepEqual(estimateItemKg({ category: "METAL", exactWeightKg: 3 }), { min: 3, max: 3 });
  assert.deepEqual(estimateItemKg({ category: "ELECTRONIC", quantity: 1, quantityUnit: "pieces" }), { min: 2, max: 10 });
  assert.deepEqual(estimateItemKg({ category: "GLASS" }), { min: 0, max: 0 });
});

test("total adds item ranges", () => {
  assert.deepEqual(
    estimateTotalKg([{ category: "METAL", exactWeightKg: 3 }, { category: "PAPER", quantity: 2, quantityUnit: "bags" }]),
    { minKg: 9, maxKg: 19 },
  );
});

test("offer total uses each item's own estimate (not the whole job's) × its rate", () => {
  // 3 kg metal × 60 + paper midpoint 11 kg × 12 = 180 + 132
  const items = [{ category: "METAL" as const, exactWeightKg: 3 }, { category: "PAPER" as const, quantity: 2, quantityUnit: "bags" }];
  assert.equal(estimateOfferTotal(items, { METAL: 60, PAPER: 12 }), 312);
});

test("offer range: 3 kg metal fixed, paper 6–16 kg", () => {
  const items = [{ category: "METAL" as const, exactWeightKg: 3 }, { category: "PAPER" as const, quantity: 2, quantityUnit: "bags" }];
  assert.deepEqual(estimateOfferRange(items, { METAL: 60, PAPER: 12 }), { min: 252, max: 372 });
});
