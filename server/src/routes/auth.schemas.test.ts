import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schemas";

describe("auth.schemas (Phase 5 PIN & BD phone validation)", () => {
  it("accepts household registration with Name + BD phone (Bangla digits) + 4-digit PIN and optional empty email", () => {
    const parsed = registerSchema.safeParse({
      acceptTerms: true,
      fullName: "রহিম উদ্দিন",
      phone: "+৮৮০১৭১১-২২৩৩৪৪",
      pin: "১২৩৪",
      email: "",
      role: "USER",
      accountType: "HOUSEHOLD",
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.email, undefined);
      assert.equal(parsed.data.preferredLocale, "bn");
      assert.equal(parsed.data.pin, "১২৩৪");
    }
  });

  it("still accepts legacy household registration with email + password", () => {
    const parsed = registerSchema.safeParse({
      acceptTerms: true,
      fullName: "Legacy User",
      email: "User@Example.COM",
      password: "strongpassword123",
      role: "USER",
      accountType: "HOUSEHOLD",
      preferredLocale: "en",
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.email, "user@example.com");
      assert.equal(parsed.data.preferredLocale, "en");
    }
  });

  it("rejects collector registration using PIN", () => {
    const parsed = registerSchema.safeParse({
      acceptTerms: true,
      fullName: "Collector A",
      email: "col@example.com",
      phone: "01711223344",
      pin: "1234",
      role: "COLLECTOR",
    });
    assert.equal(parsed.success, false);
  });

  it("validates login with either 4-digit PIN or password, never both or neither", () => {
    assert.equal(
      loginSchema.safeParse({ identifier: "01711223344", pin: "৪৫৬৭" }).success,
      true,
    );
    assert.equal(
      loginSchema.safeParse({ identifier: "a@b.com", password: "secret" }).success,
      true,
    );
    assert.equal(
      loginSchema.safeParse({ identifier: "01711223344", pin: "123" }).success,
      false,
    );
    assert.equal(
      loginSchema.safeParse({ identifier: "01711223344" }).success,
      false,
    );
    assert.equal(
      loginSchema.safeParse({ identifier: "01711223344", pin: "1234", password: "pw" }).success,
      false,
    );
  });

  it("normalizes Bangla digits in OTP verification and reset codes", () => {
    const verified = verifyEmailSchema.safeParse({ code: "১২৩৪৫৬" });
    assert.equal(verified.success, true);
    if (verified.success) {
      assert.equal(verified.data.code, "123456");
    }

    const resetPin = resetPasswordSchema.safeParse({
      email: "house@example.com",
      code: "৬৫৪৩২১",
      newPin: "৯০১২",
    });
    assert.equal(resetPin.success, true);
    if (resetPin.success) {
      assert.equal(resetPin.data.code, "654321");
      assert.equal(resetPin.data.newPin, "9012");
    }
  });
});
