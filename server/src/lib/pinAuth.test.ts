import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_PIN_ATTEMPTS,
  PIN_LOCKOUT_MS,
  buildPhoneLookupVariants,
  computeNextPinFailureState,
  isPinLocked,
  isValidPin,
  normalizeAccountRateLimitKey,
  normalizeBdPhone,
  normalizeDigits,
  normalizePin,
} from "./pinAuth";

describe("pinAuth helpers", () => {
  it("normalizes Bangla digits to ASCII across phones and PINs", () => {
    assert.equal(normalizeDigits("০১৭১২-৩৪৫৬৭৮"), "01712-345678");
    assert.equal(normalizePin(" ১২৩৪ "), "1234");
    assert.equal(isValidPin("১২৩৪"), true);
    assert.equal(isValidPin("12345"), false);
    assert.equal(isValidPin("12a4"), false);
  });

  it("normalizes Bangladesh phone formats consistently", () => {
    assert.equal(normalizeBdPhone("01712345678"), "01712345678");
    assert.equal(normalizeBdPhone("+880 1712-345678"), "01712345678");
    assert.equal(normalizeBdPhone("8801912345678"), "01912345678");
    assert.equal(normalizeBdPhone("1812345678"), "01812345678");
    assert.equal(normalizeBdPhone("০১৮১২৩৪৫৬৭৮"), "01812345678");
    assert.equal(normalizeBdPhone("01234567890"), null);
    assert.equal(normalizeBdPhone("+14155552671"), null);
  });

  it("builds backward-compatible phone lookup variants", () => {
    assert.deepEqual(buildPhoneLookupVariants("+8801712345678"), [
      "01712345678",
      "+8801712345678",
      "8801712345678",
    ]);
    assert.deepEqual(buildPhoneLookupVariants("+14155552671"), [
      "+14155552671",
      "14155552671",
    ]);
    assert.deepEqual(buildPhoneLookupVariants("not-a-phone"), []);
  });

  it("computes Postgres PIN lockout transitions after MAX_PIN_ATTEMPTS failures", () => {
    const now = 1_700_000_000_000;
    let attempts = 0;
    for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
      const next = computeNextPinFailureState(attempts, now);
      assert.equal(next.failedPinAttempts, i);
      assert.equal(next.pinLockedUntil, null);
      assert.equal(next.justLocked, false);
      attempts = next.failedPinAttempts;
    }

    const locked = computeNextPinFailureState(attempts, now);
    assert.equal(locked.failedPinAttempts, MAX_PIN_ATTEMPTS);
    assert.equal(locked.justLocked, true);
    assert.equal(locked.pinLockedUntil?.getTime(), now + PIN_LOCKOUT_MS);

    assert.deepEqual(isPinLocked(locked.pinLockedUntil, now + 60_000), {
      locked: true,
      retryAfterMinutes: 14,
    });
    assert.deepEqual(isPinLocked(locked.pinLockedUntil, now + PIN_LOCKOUT_MS + 1), {
      locked: false,
      retryAfterMinutes: 0,
    });
  });

  it("escalates PIN lockouts and keeps counting until a successful sign-in", () => {
    const now = 1_700_000_000_000;
    const minutes: number[] = [];
    let attempts = 0;
    for (let i = 0; i < MAX_PIN_ATTEMPTS * 9; i++) {
      const next = computeNextPinFailureState(attempts, now);
      attempts = next.failedPinAttempts;
      if (next.justLocked) minutes.push(next.lockMinutes);
      else assert.equal(next.remainingAttempts, MAX_PIN_ATTEMPTS - (attempts % MAX_PIN_ATTEMPTS));
    }
    // 15 min doubling, capped at 24 h.
    assert.deepEqual(minutes, [15, 30, 60, 120, 240, 480, 960, 1440, 1440]);
    assert.equal(attempts, MAX_PIN_ATTEMPTS * 9);
  });

  it("normalizes rate-limiter account keys across formats", () => {
    assert.equal(normalizeAccountRateLimitKey("+8801712345678"), "01712345678");
    assert.equal(normalizeAccountRateLimitKey("০১৭১২৩৪৫৬৭৮"), "01712345678");
    assert.equal(normalizeAccountRateLimitKey(" User@Example.com "), "user@example.com");
  });
});
