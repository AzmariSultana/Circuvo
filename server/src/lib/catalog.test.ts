import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { feeFor } from "./catalog";

describe("feeFor", () => {
  it("computes commission in BDT rounded to paisa", () => {
    assert.equal(feeFor(1000, 2.5), 25);
    assert.equal(feeFor(307.2, 3), 9.22);
  });
  it("is zero for zero/negative inputs", () => {
    assert.equal(feeFor(0, 5), 0);
    assert.equal(feeFor(500, 0), 0);
    assert.equal(feeFor(-10, 5), 0);
  });
});
