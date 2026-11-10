import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveGeneralArea,
  generateHandoverCode,
  getPickupPrivacyFlags,
  isHandoverCodeMatch,
  normalizeHandoverCode,
  validateScalePhotos,
} from "./doorSafety";

describe("doorSafety helpers", () => {
  it("generates and timing-safe compares 4-digit handover codes including Bangla digits", () => {
    const code = generateHandoverCode();
    assert.match(code, /^\d{4}$/);
    assert.equal(isHandoverCodeMatch(code, code), true);

    const banglaMap = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    const banglaCode = code
      .split("")
      .map((d) => banglaMap[Number(d)])
      .join("");
    assert.equal(normalizeHandoverCode(` ${banglaCode} `), code);
    assert.equal(isHandoverCodeMatch(code, banglaCode), true);
    assert.equal(isHandoverCodeMatch(code, "abcd"), false);
    assert.equal(isHandoverCodeMatch(null, code), false);
  });

  it("derives general neighborhood areas without exposing street prefixes", () => {
    assert.equal(deriveGeneralArea("House 12, Road 4, Mirpur 10, Dhaka", "Mirpur 10"), "Mirpur 10");
    assert.equal(deriveGeneralArea("House 12, Road 4, Mirpur 10, Dhaka"), "Mirpur 10, Dhaka");
    assert.equal(deriveGeneralArea("House 12, Dhanmondi, 1209"), "Dhanmondi");
    assert.equal(deriveGeneralArea("Uttara"), "Uttara");
    assert.equal(deriveGeneralArea(null, null), null);
  });

  it("computes privacy flags cleanly for requester, collector, and admin", () => {
    assert.deepEqual(
      getPickupPrivacyFlags({ status: "ARRIVED", viewerRole: "USER", viewerUserId: "u1", requesterId: "u1" }),
      { exposeHandoverCode: true, redactHouseholdLocationAndPhone: false },
    );
    assert.deepEqual(
      getPickupPrivacyFlags({ status: "ARRIVED", viewerRole: "COLLECTOR", viewerUserId: "c1", requesterId: "u1" }),
      { exposeHandoverCode: false, redactHouseholdLocationAndPhone: false },
    );
    assert.deepEqual(
      getPickupPrivacyFlags({ status: "PENDING", viewerRole: "COLLECTOR", viewerUserId: "c1", requesterId: "u1" }),
      { exposeHandoverCode: false, redactHouseholdLocationAndPhone: true },
    );
    assert.deepEqual(
      getPickupPrivacyFlags({ status: "COMPLETED", viewerRole: "COLLECTOR", viewerUserId: "c1", requesterId: "u1" }),
      { exposeHandoverCode: false, redactHouseholdLocationAndPhone: true },
    );
    assert.deepEqual(
      getPickupPrivacyFlags({ status: "COMPLETED", viewerRole: "ADMIN", viewerUserId: "a1", requesterId: "u1" }),
      { exposeHandoverCode: true, redactHouseholdLocationAndPhone: false },
    );
  });

  it("validates scale proof photos per expected category and origin", () => {
    const validUrl = "https://res.cloudinary.com/demo/image/upload/v1/circuvo/pickups/scale.jpg";
    const ok = validateScalePhotos({
      expectedCategories: ["PAPER", "PLASTIC"],
      scalePhotos: { PAPER: validUrl, PLASTIC: validUrl, EXTRA: validUrl },
      cloudinaryCloudName: "demo",
    });
    assert.deepEqual(ok, { ok: true, sanitized: { PAPER: validUrl, PLASTIC: validUrl } });

    const missing = validateScalePhotos({
      expectedCategories: ["PAPER", "PLASTIC"],
      scalePhotos: { PAPER: validUrl },
      cloudinaryCloudName: "demo",
    });
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.code, "SCALE_PHOTOS_REQUIRED");

    const badHost = validateScalePhotos({
      expectedCategories: ["PAPER"],
      scalePhotos: { PAPER: "https://evil.example/pixel.png" },
      cloudinaryCloudName: "demo",
    });
    assert.equal(badHost.ok, false);
    if (!badHost.ok) assert.equal(badHost.code, "INVALID_SCALE_PHOTO_URL");
  });
});
