import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatKm, formatMinutes } from "./geo";

describe("distance/time formatting", () => {
  it("speaks Bangla with Bangla digits and units", () => {
    assert.equal(formatKm(2.25, { locale: "bn" }), "২.৩ কিমি");
    assert.equal(formatMinutes(75, { locale: "bn" }), "১ ঘণ্টা ১৫ মিনিট");
  });
  it("defaults to English", () => {
    assert.equal(formatKm(2.25), "2.3 km");
    assert.equal(formatMinutes(0.2), "1 min");
  });
});
