import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { expectedTaka, itemKg } from "./estimate";

describe("itemKg", () => {
  it("prefers the weighed kg", () => assert.equal(itemKg({ category: "PAPER", exactWeightKg: 9.6, quantity: 3, quantityUnit: "bags" }), 9.6));
  it("never treats bags as kg", () => assert.equal(itemKg({ category: "PAPER", quantity: 3, quantityUnit: "bags" }), 16.5));
  it("counts plain kg as kg", () => assert.equal(itemKg({ category: "METAL", quantity: 4, quantityUnit: "kg" }), 4));
  it("is zero without a unit", () => assert.equal(itemKg({ category: "METAL", quantity: 4 }), 0));
});

describe("expectedTaka", () => {
  it("multiplies the kg range by the agreed rate", () => {
    assert.deepEqual(expectedTaka([{ category: "PAPER", quantity: 2, quantityUnit: "kg" }], { PAPER: 15 }), { min: 30, max: 30 });
    assert.deepEqual(expectedTaka([{ category: "PAPER", quantity: 1, quantityUnit: "bags" }], { PAPER: 10 }), { min: 30, max: 80 });
  });
});
