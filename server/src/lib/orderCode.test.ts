import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatOrderNumber, formatShortCode } from "./orderCode";

describe("orderCode", () => {
  it("formats uppercase 6-char suffix with # prefix", () => {
    assert.equal(formatShortCode("cmf8x2k9q0001abcmsf1sr"), "MSF1SR");
    assert.equal(formatOrderNumber("cmf8x2k9q0001abcmsf1sr"), "#MSF1SR");
  });

  it("handles already-short ids and whitespace", () => {
    assert.equal(formatShortCode("  abc123 "), "ABC123");
    assert.equal(formatOrderNumber("abc123"), "#ABC123");
  });

  it("returns empty string for empty, null, or undefined ids", () => {
    assert.equal(formatShortCode(""), "");
    assert.equal(formatShortCode(null), "");
    assert.equal(formatShortCode(undefined), "");
    assert.equal(formatOrderNumber(""), "");
    assert.equal(formatOrderNumber(null), "");
    assert.equal(formatOrderNumber("   "), "");
  });
});
