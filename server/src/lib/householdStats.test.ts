import { test } from "node:test";
import assert from "node:assert/strict";
import {
  categoryKgFromGroups,
  dhakaMonthKey,
  estimatedKgPerUnit,
  itemKgMidpoint,
  lastDhakaMonthKeys,
  monthlyKg,
  startOfDhakaMonthsAgo,
} from "./householdStats";

test("item kg: weighed kg wins, else the estimate midpoint", () => {
  assert.equal(itemKgMidpoint({ category: "METAL", exactWeightKg: 3, quantity: 9, quantityUnit: "bags" }), 3);
  assert.equal(itemKgMidpoint({ category: "PAPER", quantity: 2, quantityUnit: "bags" }), 11);
  assert.equal(itemKgMidpoint({ category: "GLASS" }), 0);
  assert.equal(estimatedKgPerUnit("ELECTRONIC", "pieces"), 6);
  assert.equal(estimatedKgPerUnit("PLASTIC", null), 0);
});

test("grouped totals match summing item by item", () => {
  const items = [
    { category: "PAPER" as const, exactWeightKg: 4.5 },
    { category: "PAPER" as const, quantity: 2, quantityUnit: "bags" },
    { category: "PAPER" as const, quantity: 1, quantityUnit: "bags" },
    { category: "METAL" as const, quantity: 3, quantityUnit: "pieces" },
    { category: "METAL" as const, exactWeightKg: 2 },
  ];
  const expected: Record<string, number> = {};
  for (const it of items) expected[it.category] = (expected[it.category] ?? 0) + itemKgMidpoint(it);

  const totals = categoryKgFromGroups(
    [
      { category: "PAPER", exactKg: 4.5 },
      { category: "METAL", exactKg: 2 },
    ],
    [
      { category: "PAPER", quantityUnit: "bags", quantity: 3 },
      { category: "METAL", quantityUnit: "pieces", quantity: 3 },
    ],
  );
  assert.deepEqual(totals, expected);
  assert.deepEqual(totals, { PAPER: 4.5 + 16.5, METAL: 2 + 9 });
});

test("months follow Dhaka time and run oldest first", () => {
  // 2026-03-31 20:00 UTC is already April 1st in Dhaka.
  assert.equal(dhakaMonthKey(new Date("2026-03-31T20:00:00Z")), "2026-04");
  const now = Date.parse("2026-02-10T00:00:00Z");
  assert.deepEqual(lastDhakaMonthKeys(6, now), ["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]);
  assert.equal(startOfDhakaMonthsAgo(5, now).toISOString(), "2025-08-31T18:00:00.000Z");
});

test("monthly kg buckets by pickup date and skips months outside the window", () => {
  const keys = ["2026-01", "2026-02"];
  const result = monthlyKg(
    [
      { pickupDate: new Date("2026-01-15T05:00:00Z"), items: [{ category: "PAPER", exactWeightKg: 2 }] },
      { pickupDate: new Date("2026-01-31T19:00:00Z"), items: [{ category: "PAPER", quantity: 1, quantityUnit: "bags" }] },
      { pickupDate: new Date("2025-12-01T05:00:00Z"), items: [{ category: "PAPER", exactWeightKg: 50 }] },
    ],
    keys,
  );
  assert.deepEqual(result, [
    { month: "2026-01", kg: 2 },
    { month: "2026-02", kg: 5.5 },
  ]);
});
