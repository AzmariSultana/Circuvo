import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeRecyclingReminder } from "./recyclingPattern";
import {
  formatLocaleNumber,
  normalizeLocale,
  renderAccountStatusEmailCopy,
  renderEmailVerificationContent,
  renderNotificationText,
  renderPasswordResetEmailContent,
  toBanglaDigits,
} from "./serverI18n";

describe("serverI18n and localization", () => {
  it("normalizes missing or unknown locales to bn", () => {
    assert.equal(normalizeLocale(undefined), "bn");
    assert.equal(normalizeLocale(null), "bn");
    assert.equal(normalizeLocale("bn"), "bn");
    assert.equal(normalizeLocale("en"), "en");
  });

  it("formats Bangla numerals reliably without em dashes", () => {
    assert.equal(toBanglaDigits("01712345678"), "০১৭১২৩৪৫৬৭৮");
    assert.equal(formatLocaleNumber(1250.5, "bn", 2), "১,২৫০.৫");
    assert.equal(formatLocaleNumber(1250.5, "en", 2), "1,250.5");
  });

  it("renders handover code arrival and security alerts in plain Bangla and English", () => {
    const arrivalBn = renderNotificationText(
      { kind: "PICKUP_STATUS_ARRIVED", orderCode: "#ABC123", handoverCode: "4829" },
      "bn",
    );
    assert.ok(arrivalBn.title.includes("#ABC১২৩"));
    assert.ok(arrivalBn.message.includes("৪৮২৯"));
    assert.equal(arrivalBn.message.includes("\u2014"), false);

    const loginBn = renderNotificationText({ kind: "SECURITY_NEW_DEVICE_LOGIN" }, "bn");
    assert.ok(loginBn.title.includes("নতুন ফোন থেকে লগইন"));
    assert.equal(loginBn.message.includes("\u2014"), false);

    const loginEn = renderNotificationText({ kind: "SECURITY_NEW_DEVICE_LOGIN" }, "en");
    assert.ok(loginEn.title.toLowerCase().includes("new device"));
  });

  it("renders bilingual transactional emails without em dashes", () => {
    const verifyBn = renderEmailVerificationContent("রহিম মিয়া", "123456", "bn");
    assert.ok(verifyBn.subject.includes("১২৩৪৫৬"));
    assert.equal(verifyBn.intro.includes("\u2014"), false);

    const resetEn = renderPasswordResetEmailContent("Rahim Mia", "654321", "en");
    assert.ok(resetEn.subject.includes("654321"));

    const statusBn = renderAccountStatusEmailCopy("করিম উদ্দিন", "BAN", "USER", "bn", "অভিযোগ");
    assert.ok(statusBn.message.includes("অভিযোগ"));
  });

  it("computes localized smart recycling reminders", () => {
    const d1 = new Date("2026-10-01T10:00:00Z");
    const d2 = new Date("2026-10-13T10:00:00Z");
    const now = new Date("2026-10-24T10:00:00Z");

    const bnReminder = computeRecyclingReminder([d1, d2], now, "bn");
    assert.equal(bnReminder.isDue, true);
    assert.ok(bnReminder.message?.includes("১২"));
    assert.ok(bnReminder.message?.includes("১১"));
    assert.equal(bnReminder.message?.includes("\u2014"), false);

    const enReminder = computeRecyclingReminder([d1, d2], now, "en");
    assert.equal(enReminder.isDue, true);
    assert.ok(enReminder.message?.includes("12"));
    assert.equal(enReminder.message?.includes("\u2014"), false);
  });
});
