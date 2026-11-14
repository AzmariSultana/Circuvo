import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isValidBangladeshiPhoneNumber, isValidPin, normalizeBdPhone } from "./phoneNumber";

describe("phone and PIN input", () => {
  it("accepts Bangla digits and +880 forms", () => {
    assert.equal(normalizeBdPhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
    assert.equal(normalizeBdPhone("+8801712345678"), "01712345678");
    assert.ok(isValidBangladeshiPhoneNumber("01712345678"));
  });
  it("rejects non-mobile numbers", () => {
    assert.equal(isValidBangladeshiPhoneNumber("01212345678"), false);
    assert.equal(isValidBangladeshiPhoneNumber("12345"), false);
  });
  it("takes a 4-digit PIN, Bangla digits too", () => {
    assert.ok(isValidPin("১২৩৪"));
    assert.equal(isValidPin("12a4"), false);
  });
});
